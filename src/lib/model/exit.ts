import type { ExitResult, Pool, PoolAllocation, StressResult } from "../types";

export const DEFAULT_PARTICIPATION = 0.05;
export const DEFAULT_FEE_PCT = 0.3;
export const MAX_SAFE_COST = 0.02;
export const MAX_SAFE_MINUTES = 24 * 60;
export const MAX_POOLS = 8;

function finite(n: unknown, fallback = 0): number {
  const v = typeof n === "number" ? n : Number(n);
  return Number.isFinite(v) ? v : fallback;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

/**
 * Clean and rank pools. Depth is the only input to price impact; volume is used
 * for time-to-exit. Pools with no depth are dropped because they cannot absorb a
 * sell at any price.
 */
export function normalizePools(pools: Pool[]): Pool[] {
  return (pools ?? [])
    .filter((p) => p && typeof p.address === "string" && p.address.length > 0)
    .map((p) => {
      const reserveUsd = Math.max(0, finite(p.reserveUsd));
      const rawDepth = finite(p.depthUsd);
      // Fall back to half the pool, which is the quote side of a balanced pool.
      const depthUsd = rawDepth > 0 ? rawDepth : reserveUsd / 2;
      return {
        ...p,
        reserveUsd,
        depthUsd,
        volume24hUsd: Math.max(0, finite(p.volume24hUsd)),
        volume1hUsd: Math.max(0, finite(p.volume1hUsd)),
        volume6hUsd: Math.max(0, finite(p.volume6hUsd)),
        baseTokenPriceUsd: Math.max(0, finite(p.baseTokenPriceUsd)),
        quoteTokenPriceUsd: Math.max(0, finite(p.quoteTokenPriceUsd)),
        feePct: p.feePct == null ? DEFAULT_FEE_PCT : Math.max(0, finite(p.feePct)),
      };
    })
    .filter((p) => p.depthUsd > 0)
    .sort((a, b) => b.depthUsd - a.depthUsd)
    .slice(0, MAX_POOLS);
}

function hourlyVolumeFor(pool: Pool): number {
  if (pool.volume1hUsd > 0) return pool.volume1hUsd;
  if (pool.volume6hUsd > 0) return pool.volume6hUsd / 6;
  return pool.volume24hUsd / 24;
}

/**
 * Exit model for a sell into the current pool set.
 *
 * For a constant-product pool with sell-side depth D and sell size S, the
 * average price impact is S / (D + S). Allocating S proportional to D across
 * pools equalises impact, so it is the cost-minimising split before fees.
 *
 * This is an estimate. Concentrated-liquidity pools can be better or worse than
 * the constant-product curve; the UI shows live Jupiter quotes next to it.
 */
export function computeExit(
  pools: Pool[],
  sizeUsd: number,
  participation = DEFAULT_PARTICIPATION,
): ExitResult {
  const size = Math.max(0, finite(sizeUsd));
  const usable = normalizePools(pools);

  if (size <= 0) {
    return {
      sizeUsd: 0,
      proceedsUsd: 0,
      cost: 0,
      impact: 0,
      fee: 0,
      timeMinutes: 0,
      hourlyVolumeUsd: 0,
      pools: [],
    };
  }

  if (usable.length === 0) {
    return {
      sizeUsd: size,
      proceedsUsd: 0,
      cost: 1,
      impact: 1,
      fee: 0,
      timeMinutes: Number.POSITIVE_INFINITY,
      hourlyVolumeUsd: 0,
      pools: [],
    };
  }

  const totalDepth = usable.reduce((sum, p) => sum + p.depthUsd, 0);
  const totalHourlyVolume = usable.reduce((sum, p) => sum + hourlyVolumeFor(p), 0);

  let proceeds = 0;
  let impactWeighted = 0;
  let feeWeighted = 0;
  const allocations: PoolAllocation[] = [];

  for (const pool of usable) {
    const amount = totalDepth > 0 ? size * (pool.depthUsd / totalDepth) : 0;
    if (amount <= 0) continue;

    const impact = clamp01(amount / (pool.depthUsd + amount));
    const fee = clamp01((pool.feePct ?? DEFAULT_FEE_PCT) / 100);
    const cost = clamp01(1 - (1 - impact) * (1 - fee));
    const out = amount * (1 - cost);

    proceeds += out;
    impactWeighted += impact * amount;
    feeWeighted += fee * amount;

    allocations.push({
      address: pool.address,
      dex: pool.dex,
      name: pool.name,
      sizeUsd: amount,
      reserveUsd: pool.reserveUsd,
      volume1hUsd: pool.volume1hUsd,
      impact,
      fee,
      cost,
    });
  }

  const cost = size > 0 ? clamp01(1 - proceeds / size) : 0;
  const timeMinutes =
    totalHourlyVolume > 0 && participation > 0
      ? (size / (participation * totalHourlyVolume)) * 60
      : Number.POSITIVE_INFINITY;

  return {
    sizeUsd: size,
    proceedsUsd: proceeds,
    cost,
    impact: clamp01(impactWeighted / size),
    fee: clamp01(feeWeighted / size),
    timeMinutes,
    hourlyVolumeUsd: totalHourlyVolume,
    pools: allocations,
  };
}

/**
 * Largest size that can exit at <= maxCost and <= maxMinutes, at the chosen
 * participation rate. Returns 0 when even $1 fails.
 */
export function computeMaxSafeSize(
  pools: Pool[],
  opts: {
    maxCost?: number;
    maxMinutes?: number;
    participation?: number;
    hardCapUsd?: number;
  } = {},
): number {
  const {
    maxCost = MAX_SAFE_COST,
    maxMinutes = MAX_SAFE_MINUTES,
    participation = DEFAULT_PARTICIPATION,
    hardCapUsd = 50_000_000,
  } = opts;

  const usable = normalizePools(pools);
  if (usable.length === 0) return 0;

  const totalDepth = usable.reduce((sum, p) => sum + p.depthUsd, 0);
  let lo = 0;
  let hi = Math.min(hardCapUsd, Math.max(1, totalDepth * 8));

  const feasible = (s: number) => {
    const result = computeExit(usable, s, participation);
    return result.cost <= maxCost && result.timeMinutes <= maxMinutes;
  };

  if (!feasible(1)) return 0;

  for (let i = 0; i < 48; i += 1) {
    const mid = (lo + hi) / 2;
    if (feasible(mid)) lo = mid;
    else hi = mid;
  }

  if (lo < 50) return Math.floor(lo);
  return Math.floor(lo / 50) * 50;
}

/** Scenario analysis, not a forecast. */
export function computeStress(
  pools: Pool[],
  sizeUsd: number,
  participation = DEFAULT_PARTICIPATION,
): StressResult[] {
  const base = normalizePools(pools);
  const scenarios: { label: string; pools: Pool[] }[] = [
    { label: "Current", pools: base },
    {
      label: "Volume −50%",
      pools: base.map((p) => ({
        ...p,
        volume1hUsd: p.volume1hUsd * 0.5,
        volume6hUsd: p.volume6hUsd * 0.5,
        volume24hUsd: p.volume24hUsd * 0.5,
      })),
    },
    {
      label: "Depth −50%",
      pools: base.map((p) => ({
        ...p,
        depthUsd: p.depthUsd * 0.5,
        reserveUsd: p.reserveUsd * 0.5,
      })),
    },
    {
      label: "Both −50%",
      pools: base.map((p) => ({
        ...p,
        depthUsd: p.depthUsd * 0.5,
        reserveUsd: p.reserveUsd * 0.5,
        volume1hUsd: p.volume1hUsd * 0.5,
        volume6hUsd: p.volume6hUsd * 0.5,
        volume24hUsd: p.volume24hUsd * 0.5,
      })),
    },
  ];

  return scenarios.map((s) => {
    const result = computeExit(s.pools, sizeUsd, participation);
    return { label: s.label, cost: result.cost, timeMinutes: result.timeMinutes };
  });
}

export type CurvePoint = { sizeUsd: number; cost: number };

/** Points for the exit-cost curve. Linear in size; cost is capped at 100%. */
export function buildExitCurve(
  pools: Pool[],
  maxSizeUsd: number,
  steps = 32,
): CurvePoint[] {
  const upper = Math.max(1, maxSizeUsd);
  const points: CurvePoint[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const size = (upper * i) / steps;
    const result = computeExit(pools, size);
    points.push({ sizeUsd: size, cost: clamp01(result.cost) });
  }
  return points;
}
