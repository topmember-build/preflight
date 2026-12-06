import type {
  Pool,
  PortfolioPosition,
  PortfolioResult,
  PreflightResult,
} from "./types";
import {
  getLiquidityEvents,
  getPoolVolumeTrend,
  getTokenBundle,
  getTokenPrices,
  hasCoingeckoKey,
  normalizePools as normalizeCgPools,
  normalizeToken,
} from "./coingecko";
import { computeExit, computeMaxSafeSize, computeStress } from "./model/exit";
import { computeVerdict } from "./model/verdict";
import { buildRiskFlags, confidenceFor, validationAdjustedConfidence } from "./risk";
import { validateModelAgainstJupiter, reconcilePrice } from "./jupiter";
import { getWalletTokens, hasHeliusRpc, SOL_MINT, USDC_MINT, USDT_MINT } from "./solana";
import { demoPortfolio, demoPreflight } from "./fixtures";

export async function runPreflight({
  mint,
  sizeUsd,
  participation = 0.05,
  demo,
}: {
  mint: string;
  sizeUsd: number;
  participation?: number;
  demo?: string | null;
}): Promise<PreflightResult> {
  if (demo) return demoPreflight(demo, sizeUsd, participation);
  if (!hasCoingeckoKey()) {
    throw new Error(
      "COINGECKO_API_KEY is not set. Add it to .env.local, or open a frozen snapshot.",
    );
  }

  const debug = process.env.PREFLIGHT_DEBUG === "1";
  const startedAt = Date.now();
  const mark = (stage: string) => {
    if (debug) console.log(`[preflight] ${stage} +${Date.now() - startedAt}ms`);
  };

  const bundle = await getTokenBundle(mint);
  mark("bundle");
  const token = normalizeToken(bundle.tokenData, bundle.info);
  const allPools = normalizeCgPools(bundle.tokenData, bundle.pools);
  const pools = allPools.filter((pool) => routesToMajor(pool, mint));
  const excludedPools = allPools.length - pools.length;

  if (token.priceUsd <= 0 && (pools[0] ?? allPools[0])) {
    const top = pools[0] ?? allPools[0];
    if (top.baseTokenAddress === mint) token.priceUsd = top.baseTokenPriceUsd;
    else if (top.quoteTokenAddress === mint) token.priceUsd = top.quoteTokenPriceUsd;
  }
  if (token.totalReserveUsd <= 0) {
    token.totalReserveUsd = allPools.reduce((sum, p) => sum + p.reserveUsd, 0);
  }
  if (token.volume24hUsd <= 0) {
    token.volume24hUsd = allPools.reduce((sum, p) => sum + p.volume24hUsd, 0);
  }

  const topPool = pools[0];
  const [volumeTrend, liquidityEvents] = await Promise.all([
    topPool ? getPoolVolumeTrend(topPool.address) : Promise.resolve(null),
    topPool ? getLiquidityEvents(topPool.address) : Promise.resolve([]),
  ]);

  const exit = computeExit(pools, sizeUsd, participation);
  const maxSafeSizeUsd = computeMaxSafeSize(pools, { participation });
  const stress = computeStress(pools, sizeUsd, participation);

  const validationBase = maxSafeSizeUsd > 0 ? maxSafeSizeUsd : Math.max(100, sizeUsd);
  const validationSizes = [0.05, 0.1, 0.25, 0.5].map((f) =>
    Math.max(10, Math.round(validationBase * f)),
  );

  const [validation, reconciliation] = await Promise.all([
    token.priceUsd > 0
      ? validateModelAgainstJupiter({
          mint,
          decimals: token.decimals,
          priceUsd: token.priceUsd,
          sizesUsd: validationSizes,
          modelCostFor: (s) => computeExit(pools, s, participation).cost,
        })
      : Promise.resolve(null),
    token.priceUsd > 0
      ? reconcilePrice({ mint, priceUsd: token.priceUsd, decimals: token.decimals })
      : Promise.resolve(null),
  ]);

  const riskFlags = buildRiskFlags({
    token,
    pools,
    liquidityEvents,
    volumeTrend,
    validation,
  });
  const confidence = validationAdjustedConfidence(confidenceFor(token, pools), validation);
  const verdict = computeVerdict({ exit, maxSafeSizeUsd, riskFlags, confidence });

  const warnings = [
    "Exit estimates assume you sell into current DEX liquidity at 5% of hourly volume.",
    "CEX liquidity is not included. Concentrated-liquidity pools can deviate from the constant-product curve.",
    "This is a risk estimate, not investment advice.",
  ];
  if (confidence === "low") {
    warnings.push("Thin data: fewer than two pools or low volume. Treat the number as directional.");
  }
  if (allPools.length === 0) {
    warnings.push("No DEX pool was found for this mint. The position may not be sellable onchain.");
  }
  if (excludedPools > 0) {
    warnings.push(
      `${excludedPools} token-token pool${excludedPools === 1 ? "" : "s"} excluded: they do not route directly to SOL, USDC or USDT.`,
    );
  }
  if (allPools.length > 0 && pools.length === 0) {
    warnings.push("No pool routes directly to SOL, USDC or USDT. There is no direct cash exit to size.");
  }
  if (!validation) {
    warnings.push("Live Jupiter validation was unavailable; the model is the only estimate.");
  } else if (validation.sampleSize >= 2 && validation.medianErrorPp > 5) {
    warnings.push(
      `Model check: Jupiter routes differ by a median of ${validation.medianErrorPp.toFixed(1)} percentage points. Treat the exit cost as directional.`,
    );
  }

  return {
    token,
    pools,
    sizeUsd,
    participation,
    exit,
    maxSafeSizeUsd,
    stress,
    verdict: verdict.verdict,
    verdictLabel: verdict.label,
    reasons: verdict.reasons,
    riskFlags,
    confidence,
    warnings,
    validation,
    reconciliation,
    dataAsOf: new Date().toISOString(),
    source: "live",
  };
}

const EXIT_MAJORS = new Set([SOL_MINT, USDC_MINT, USDT_MINT]);
const MAJOR_META: Record<string, { name: string; symbol: string }> = {
  [USDC_MINT]: { name: "USD Coin", symbol: "USDC" },
  [USDT_MINT]: { name: "Tether USD", symbol: "USDT" },
};

/**
 * A cash exit needs the other side of the pool to be a major asset. A
 * FARTCOIN/BUTTCOIN pool is not a route to USD, even when its depth is real.
 */
function routesToMajor(pool: Pool, mint: string): boolean {
  if (pool.baseTokenAddress === mint) return EXIT_MAJORS.has(pool.quoteTokenAddress);
  if (pool.quoteTokenAddress === mint) return EXIT_MAJORS.has(pool.baseTokenAddress);
  return false;
}

function syntheticLiquidPosition({
  mint,
  name,
  symbol,
  amount,
  priceUsd,
}: {
  mint: string;
  name: string;
  symbol: string;
  amount: number;
  priceUsd: number;
}): PortfolioPosition {
  const paper = amount * priceUsd;
  const cost = 0.001;
  return {
    mint,
    name,
    symbol,
    imageUrl: null,
    decimals: mint === SOL_MINT ? 9 : 6,
    amount,
    priceUsd,
    paperValueUsd: paper,
    exitValueUsd: paper * (1 - cost),
    exitCost: cost,
    timeMinutes: 1,
    maxSafeSizeUsd: paper * 10,
    verdict: "go",
    poolCount: 1,
    reason: "Deep, liquid market",
  };
}

export async function runPortfolio({
  address,
  demo,
}: {
  address: string;
  demo?: boolean;
}): Promise<PortfolioResult> {
  if (demo) return demoPortfolio(address);
  if (!hasHeliusRpc()) {
    throw new Error("HELIUS_RPC_URL is not set. Add it to .env.local, or open the demo portfolio.");
  }

  const { tokens, sol } = await getWalletTokens(address);
  const mints = [SOL_MINT, ...tokens.map((t) => t.mint)];
  const prices = await getTokenPrices(mints);

  const raw = [
    {
      mint: SOL_MINT,
      name: "Solana",
      symbol: "SOL",
      amount: sol,
      decimals: 9,
      priceUsd: prices[SOL_MINT] ?? 0,
    },
    ...tokens
      .filter((t) => t.mint !== SOL_MINT)
      .map((t) => ({
        mint: t.mint,
        name: MAJOR_META[t.mint]?.name ?? t.mint,
        symbol: MAJOR_META[t.mint]?.symbol ?? "TOKEN",
        amount: t.amount,
        decimals: t.decimals,
        priceUsd: prices[t.mint] ?? 0,
      })),
  ].filter((p) => p.amount > 0 && p.priceUsd > 0);

  const pricedMints = new Set(raw.filter((p) => p.mint !== SOL_MINT).map((p) => p.mint));
  const skipped = tokens.filter((t) => t.mint !== SOL_MINT && !pricedMints.has(t.mint)).length;

  raw.sort((a, b) => b.amount * b.priceUsd - a.amount * a.priceUsd);
  const top = raw.slice(0, 8);
  const notPriced = Math.max(0, raw.length - top.length);

  const positions = await Promise.all(
    top.map(async (item): Promise<PortfolioPosition> => {
      if (item.mint === SOL_MINT) {
        return syntheticLiquidPosition(item);
      }
      if (item.mint === USDC_MINT || item.mint === USDT_MINT) {
        return syntheticLiquidPosition(item);
      }

      const paperValueUsd = item.amount * item.priceUsd;
      try {
        const bundle = await getTokenBundle(item.mint);
        const token = normalizeToken(bundle.tokenData, bundle.info);
        const pools = normalizeCgPools(bundle.tokenData, bundle.pools).filter((pool) =>
          routesToMajor(pool, item.mint),
        );

        if (pools.length === 0) {
          return {
            mint: item.mint,
            name: token.name || item.name,
            symbol: token.symbol || item.symbol,
            imageUrl: token.imageUrl,
            decimals: token.decimals,
            amount: item.amount,
            priceUsd: item.priceUsd,
            paperValueUsd,
            exitValueUsd: 0,
            exitCost: 1,
            timeMinutes: Number.POSITIVE_INFINITY,
            maxSafeSizeUsd: 0,
            verdict: "no-go",
            poolCount: 0,
            reason: "No DEX pool found. The paper value is not sellable here.",
          };
        }

        const exit = computeExit(pools, paperValueUsd);
        const maxSafeSizeUsd = computeMaxSafeSize(pools);
        const confidence = confidenceFor(token, pools);
        const riskFlags = buildRiskFlags({
          token,
          pools,
          liquidityEvents: [],
          volumeTrend: null,
        });
        const verdict = computeVerdict({ exit, maxSafeSizeUsd, riskFlags, confidence });

        return {
          mint: item.mint,
          name: token.name || item.name,
          symbol: token.symbol || item.symbol,
          imageUrl: token.imageUrl,
          decimals: token.decimals,
          amount: item.amount,
          priceUsd: item.priceUsd,
          paperValueUsd,
          exitValueUsd: exit.proceedsUsd,
          exitCost: exit.cost,
          timeMinutes: exit.timeMinutes,
          maxSafeSizeUsd,
          verdict: verdict.verdict,
          poolCount: pools.length,
          reason: verdict.reasons[0] ?? "Exit is inside the limits",
        };
      } catch {
        return {
          mint: item.mint,
          name: item.name,
          symbol: item.symbol,
          imageUrl: null,
          decimals: item.decimals,
          amount: item.amount,
          priceUsd: item.priceUsd,
          paperValueUsd,
          exitValueUsd: 0,
          exitCost: 1,
          timeMinutes: Number.POSITIVE_INFINITY,
          maxSafeSizeUsd: 0,
          verdict: "no-go",
          poolCount: 0,
          reason: "Market data was unavailable for this token.",
        };
      }
    }),
  );

  const totalPaperUsd = positions.reduce((sum, p) => sum + p.paperValueUsd, 0);
  const totalExitUsd = positions.reduce((sum, p) => sum + p.exitValueUsd, 0);

  const warnings = [
    "Exit values use current DEX liquidity and a 5% participation rate.",
    "CEX liquidity is not included.",
  ];
  if (notPriced > 0) {
    warnings.push(
      `${notPriced} smaller position${notPriced === 1 ? "" : "s"} not priced. Totals cover the top 8 by value.`,
    );
  }
  if (skipped > 0) {
    warnings.push(`${skipped} token${skipped === 1 ? "" : "s"} had no price and were skipped.`);
  }

  return {
    address,
    totalPaperUsd,
    totalExitUsd,
    positions,
    dataAsOf: new Date().toISOString(),
    source: "live",
    warnings,
  };
}
