import { describe, expect, it } from "vitest";
import type { Pool, RiskFlag } from "../types";
import {
  buildExitCurve,
  computeExit,
  computeMaxSafeSize,
  computeStress,
  normalizePools,
} from "./exit";
import { computeVerdict } from "./verdict";

function pool(overrides: Partial<Pool> = {}): Pool {
  return {
    address: "pool-1",
    dex: "raydium",
    name: "TEST / SOL",
    baseTokenAddress: "mint",
    quoteTokenAddress: "So11111111111111111111111111111111111111112",
    baseTokenSymbol: "TEST",
    quoteTokenSymbol: "SOL",
    baseTokenPriceUsd: 1,
    quoteTokenPriceUsd: 200,
    reserveUsd: 200_000,
    depthUsd: 100_000,
    volume24hUsd: 240_000,
    volume1hUsd: 10_000,
    volume6hUsd: 60_000,
    feePct: 0.3,
    lockedLiquidityPct: null,
    createdAt: null,
    ...overrides,
  };
}

describe("computeExit", () => {
  it("computes constant-product impact plus fees", () => {
    const result = computeExit([pool()], 20_000);
    const impact = 20_000 / 120_000;
    const cost = 1 - (1 - impact) * (1 - 0.003);
    expect(result.impact).toBeCloseTo(impact, 5);
    expect(result.fee).toBeCloseTo(0.003, 5);
    expect(result.cost).toBeCloseTo(cost, 5);
    expect(result.proceedsUsd).toBeCloseTo(20_000 * (1 - cost), 2);
  });

  it("computes time to exit at 5% of hourly volume", () => {
    const result = computeExit([pool()], 20_000);
    expect(result.timeMinutes).toBeCloseTo((20_000 / (0.05 * 10_000)) * 60, 5);
  });

  it("splits size across pools proportionally to depth", () => {
    const result = computeExit(
      [
        pool({ address: "a", reserveUsd: 200_000, depthUsd: 100_000 }),
        pool({ address: "b", reserveUsd: 600_000, depthUsd: 300_000 }),
      ],
      40_000,
    );
    expect(result.pools).toHaveLength(2);
    const a = result.pools.find((p) => p.address === "a")!;
    const b = result.pools.find((p) => p.address === "b")!;
    expect(a.sizeUsd).toBeCloseTo(10_000, 2);
    expect(b.sizeUsd).toBeCloseTo(30_000, 2);
    expect(result.pools.reduce((s, p) => s + p.sizeUsd, 0)).toBeCloseTo(40_000, 2);
  });

  it("returns a total loss when there are no pools", () => {
    const result = computeExit([], 20_000);
    expect(result.cost).toBe(1);
    expect(result.proceedsUsd).toBe(0);
    expect(result.timeMinutes).toBe(Number.POSITIVE_INFINITY);
  });

  it("returns zero cost for a zero-size exit", () => {
    const result = computeExit([pool()], 0);
    expect(result.cost).toBe(0);
    expect(result.timeMinutes).toBe(0);
  });

  it("drops pools with no depth", () => {
    const pools = normalizePools([
      pool({ reserveUsd: 0, depthUsd: 0 }),
      pool({ address: "b", reserveUsd: 100_000, depthUsd: 50_000 }),
    ]);
    expect(pools).toHaveLength(1);
    expect(pools[0].address).toBe("b");
  });

  it("falls back to half the pool when depth is missing", () => {
    const [normalized] = normalizePools([pool({ reserveUsd: 80_000, depthUsd: 0 })]);
    expect(normalized.depthUsd).toBe(40_000);
  });
});

describe("computeMaxSafeSize", () => {
  it("is bounded by the tighter of cost and time", () => {
    // Cost allows ~$1,735; time at 5% of $10k/hour over 24h allows $12,000.
    expect(computeMaxSafeSize([pool()])).toBe(1700);
  });

  it("returns zero when no size clears the limits", () => {
    expect(
      computeMaxSafeSize([
        pool({ reserveUsd: 500, depthUsd: 250, volume1hUsd: 0.01, volume24hUsd: 0.24 }),
      ]),
    ).toBe(0);
  });

  it("increases with more depth", () => {
    const shallow = computeMaxSafeSize([
      pool({ reserveUsd: 50_000, depthUsd: 25_000, volume1hUsd: 5_000 }),
    ]);
    const deep = computeMaxSafeSize([
      pool({ reserveUsd: 500_000, depthUsd: 250_000, volume1hUsd: 5_000 }),
    ]);
    expect(deep).toBeGreaterThan(shallow);
  });
});

describe("computeStress", () => {
  it("shows worse cost when depth is halved", () => {
    const stress = computeStress([pool()], 20_000);
    const current = stress.find((s) => s.label === "Current");
    const depth = stress.find((s) => s.label === "Depth -50%");
    expect(current).toBeDefined();
    expect(depth).toBeDefined();
    expect(depth!.cost).toBeGreaterThan(current!.cost);
  });
});

describe("buildExitCurve", () => {
  it("starts at zero and stays bounded", () => {
    const curve = buildExitCurve([pool()], 100_000, 10);
    expect(curve[0]).toEqual({ sizeUsd: 0, cost: 0 });
    expect(curve.at(-1)!.cost).toBeLessThanOrEqual(1);
    expect(curve.at(-1)!.cost).toBeGreaterThan(0);
  });
});

describe("computeVerdict", () => {
  const cleanFlags: RiskFlag[] = [
    { key: "mint", label: "Mint authority", value: "Revoked", severity: "good" },
  ];

  it("clears a size inside both limits", () => {
    const exit = computeExit([pool()], 500);
    const maxSafe = computeMaxSafeSize([pool()]);
    const result = computeVerdict({
      exit,
      maxSafeSizeUsd: maxSafe,
      riskFlags: cleanFlags,
      confidence: "high",
    });
    expect(result.verdict).toBe("go");
    expect(result.label).toBe("CLEARED");
  });

  it("blocks a size above the max safe size", () => {
    const exit = computeExit([pool()], 20_000);
    const maxSafe = computeMaxSafeSize([pool()]);
    const result = computeVerdict({
      exit,
      maxSafeSizeUsd: maxSafe,
      riskFlags: cleanFlags,
      confidence: "high",
    });
    expect(result.verdict).toBe("no-go");
  });

  it("downgrades a clean size when a risk flag is bad", () => {
    const exit = computeExit([pool()], 500);
    const maxSafe = computeMaxSafeSize([pool()]);
    const result = computeVerdict({
      exit,
      maxSafeSizeUsd: maxSafe,
      riskFlags: [{ key: "mint", label: "Mint authority", value: "Active", severity: "bad" }],
      confidence: "high",
    });
    expect(result.verdict).toBe("no-go");
  });
});
