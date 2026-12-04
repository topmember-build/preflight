import type {
  Pool,
  PortfolioPosition,
  PortfolioResult,
  PreflightResult,
  TokenMeta,
} from "./types";
import { computeExit, computeMaxSafeSize, computeStress } from "./model/exit";
import { computeVerdict } from "./model/verdict";
import { buildRiskFlags, confidenceFor } from "./risk";

export const DEMO_TOKENS = {
  deep: {
    mint: "9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump",
    name: "Fartcoin",
    symbol: "FARTCOIN",
    label: "Deep pool",
  },
  thin: {
    mint: "8J69rbLTzWWgUJziFY8jeu5tDwEPBwUz4pKBMr5rpump",
    name: "Wojak",
    symbol: "WOJAK",
    label: "Thin pool",
  },
} as const;

type Fixture = {
  token: TokenMeta;
  pools: Pool[];
  events: { kind: "add" | "remove"; volumeUsd: number; timestamp: string }[];
  volumeTrend: { last24hUsd: number; prior6dAvgUsd: number; changePct: number } | null;
};

const now = () => new Date().toISOString();
const DEMO_SNAPSHOT = "2026-12-04T21:00:00.000Z";

function token(overrides: Partial<TokenMeta> & Pick<TokenMeta, "address" | "name" | "symbol" | "decimals" | "priceUsd">): TokenMeta {
  return {
    imageUrl: null,
    totalReserveUsd: 0,
    volume24hUsd: 0,
    coingeckoCoinId: null,
    gtScore: null,
    gtVerified: false,
    holderCount: null,
    top10Pct: null,
    holderDistribution: null,
    mintAuthority: "no",
    freezeAuthority: "no",
    honeypot: false,
    developerHoldingPct: null,
    lastTradeAt: now(),
    ...overrides,
  };
}

function pool(overrides: Partial<Pool> & Pick<Pool, "address" | "dex" | "name" | "reserveUsd" | "volume24hUsd" | "volume1hUsd">): Pool {
  return {
    baseTokenAddress: "",
    quoteTokenAddress: "",
    baseTokenSymbol: "?",
    quoteTokenSymbol: "?",
    baseTokenPriceUsd: 0,
    quoteTokenPriceUsd: 0,
    depthUsd: overrides.reserveUsd / 2,
    volume6hUsd: overrides.volume24hUsd / 4,
    feePct: 0.25,
    lockedLiquidityPct: null,
    createdAt: "2025-01-01T00:00:00Z",
    ...overrides,
  };
}

/**
 * Snapshot of Fartcoin's largest pools, taken 2026-12-04 from the CoinGecko
 * Onchain API. Numbers are frozen so the demo is reproducible; the live mint
 * in the header is real and can be run through the live path at any time.
 */
const FARTCOIN: Fixture = {
  token: token({
    address: DEMO_TOKENS.deep.mint,
    name: "Fartcoin",
    symbol: "Fartcoin",
    decimals: 6,
    priceUsd: 0.06880481457,
    totalReserveUsd: 4_530_694,
    volume24hUsd: 979_104,
    gtScore: 79.6,
    gtVerified: true,
    holderCount: 188_107,
    top10Pct: 33.86,
    holderDistribution: {
      top_10: "33.8613",
      "11_20": "13.4552",
      "21_40": "16.0234",
      rest: "36.6601",
    },
    mintAuthority: "no",
    freezeAuthority: "no",
    honeypot: "unknown",
    developerHoldingPct: 0,
  }),
  pools: [
    pool({
      address: "Bzc9NZfMqkXR6fz1DBph7BDf9BroyEf6pnzESP7v5iiw",
      dex: "Raydium",
      name: "Fartcoin / SOL",
      baseTokenAddress: DEMO_TOKENS.deep.mint,
      quoteTokenAddress: "So11111111111111111111111111111111111111112",
      baseTokenSymbol: "Fartcoin",
      quoteTokenSymbol: "SOL",
      baseTokenPriceUsd: 0.06880481457,
      quoteTokenPriceUsd: 60.926164,
      reserveUsd: 3_988_098,
      depthUsd: 1_995_226,
      volume24hUsd: 626_508,
      volume1hUsd: 37_407,
      volume6hUsd: 254_945,
      feePct: 0.25,
      lockedLiquidityPct: null,
      createdAt: "2024-10-18T06:09:47Z",
    }),
    pool({
      address: "Tuy6gMupGQN7wCZ8rVP1EuLRYB132VSo9Smy4AJvQgn",
      dex: "Orca",
      name: "Fartcoin / SOL",
      baseTokenAddress: DEMO_TOKENS.deep.mint,
      quoteTokenAddress: "So11111111111111111111111111111111111111112",
      baseTokenSymbol: "Fartcoin",
      quoteTokenSymbol: "SOL",
      baseTokenPriceUsd: 0.06908716467,
      quoteTokenPriceUsd: 61.165514,
      reserveUsd: 488_932,
      depthUsd: 35_841,
      volume24hUsd: 262_427,
      volume1hUsd: 17_920,
      volume6hUsd: 111_763,
      feePct: 0.3,
      lockedLiquidityPct: null,
      createdAt: "2025-06-03T19:41:28Z",
    }),
    pool({
      address: "6wJ7W3oHj7ex6MVFp2o26NSof3aey7U8Brs8E371WCXA",
      dex: "Meteora",
      name: "Fartcoin / SOL",
      baseTokenAddress: DEMO_TOKENS.deep.mint,
      quoteTokenAddress: "So11111111111111111111111111111111111111112",
      baseTokenSymbol: "Fartcoin",
      quoteTokenSymbol: "SOL",
      baseTokenPriceUsd: 0.0687606469,
      quoteTokenPriceUsd: 60.872562,
      reserveUsd: 59_062,
      depthUsd: 29_531,
      volume24hUsd: 3_801,
      volume1hUsd: 290,
      volume6hUsd: 1_659,
      feePct: 0.3,
      lockedLiquidityPct: null,
      createdAt: "2024-10-28T17:17:21Z",
    }),
    pool({
      address: "C9U2Ksk6KKWvLEeo5yUQ7Xu46X7NzeBJtd9PBfuXaUSM",
      dex: "Orca",
      name: "Fartcoin / SOL",
      baseTokenAddress: DEMO_TOKENS.deep.mint,
      quoteTokenAddress: "So11111111111111111111111111111111111111112",
      baseTokenSymbol: "Fartcoin",
      quoteTokenSymbol: "SOL",
      baseTokenPriceUsd: 0.06898280362,
      quoteTokenPriceUsd: 60.926164,
      reserveUsd: 114_098,
      depthUsd: 10_427,
      volume24hUsd: 8_910,
      volume1hUsd: 675,
      volume6hUsd: 3_806,
      feePct: 0.3,
      lockedLiquidityPct: null,
      createdAt: "2026-05-01T00:01:49Z",
    }),
  ],
  events: [],
  volumeTrend: null,
};

const WOJAK: Fixture = {
  token: token({
    address: DEMO_TOKENS.thin.mint,
    name: "Wojak",
    symbol: "WOJAK",
    decimals: 6,
    priceUsd: 0.0021,
    totalReserveUsd: 378_000,
    volume24hUsd: 196_000,
    gtScore: 58,
    gtVerified: false,
    holderCount: 19_901,
    top10Pct: 42,
    holderDistribution: { top_10: "42.0", "11_20": "7.1", "21_40": "9.5", rest: "41.4" },
    mintAuthority: "no",
    freezeAuthority: "no",
    honeypot: "unknown",
    developerHoldingPct: 10.7,
  }),
  pools: [
    pool({
      address: "wojak-pumpswap",
      dex: "PumpSwap",
      name: "WOJAK / SOL",
      baseTokenAddress: DEMO_TOKENS.thin.mint,
      quoteTokenAddress: "So11111111111111111111111111111111111111112",
      baseTokenSymbol: "WOJAK",
      quoteTokenSymbol: "SOL",
      baseTokenPriceUsd: 0.0021,
      quoteTokenPriceUsd: 200,
      reserveUsd: 378_000,
      volume24hUsd: 196_000,
      volume1hUsd: 8_166,
      volume6hUsd: 49_000,
      feePct: 0.25,
      lockedLiquidityPct: null,
      createdAt: "2025-11-03T00:11:28Z",
    }),
  ],
  events: [
    { kind: "add", volumeUsd: 20_000, timestamp: now() },
    { kind: "remove", volumeUsd: 60_000, timestamp: now() },
  ],
  volumeTrend: { last24hUsd: 196_000, prior6dAvgUsd: 301_000, changePct: -34.9 },
};

function fixtureFor(kind: string): Fixture {
  return kind === "deep" ? FARTCOIN : WOJAK;
}

export function demoPreflight(
  kind: "deep" | "thin" | string,
  sizeUsd: number,
  participation = 0.05,
): PreflightResult {
  const fixture = fixtureFor(kind);
  const { token: meta, pools, events, volumeTrend } = fixture;

  const exit = computeExit(pools, sizeUsd, participation);
  const maxSafeSizeUsd = computeMaxSafeSize(pools, { participation });
  const stress = computeStress(pools, sizeUsd, participation);
  const riskFlags = buildRiskFlags({
    token: meta,
    pools,
    liquidityEvents: events,
    volumeTrend,
  });
  const confidence = confidenceFor(meta, pools);
  const verdict = computeVerdict({
    exit,
    maxSafeSizeUsd,
    riskFlags,
    confidence,
  });

  return {
    token: meta,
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
    warnings: [
      "Frozen snapshot — this is not live market data.",
      "Exit estimates assume you sell into current DEX liquidity at 5% of hourly volume.",
      "CEX liquidity is not included. Concentrated-liquidity pools can deviate from the constant-product curve.",
      "This is a risk estimate, not investment advice.",
    ],
    validation: null,
    reconciliation: null,
    dataAsOf: DEMO_SNAPSHOT,
    source: "demo",
  };
}

function syntheticPosition({
  mint,
  name,
  symbol,
  amount,
  priceUsd,
  cost,
  timeMinutes,
}: {
  mint: string;
  name: string;
  symbol: string;
  amount: number;
  priceUsd: number;
  cost: number;
  timeMinutes: number;
}): PortfolioPosition {
  const paper = amount * priceUsd;
  return {
    mint,
    name,
    symbol,
    imageUrl: null,
    decimals: 6,
    amount,
    priceUsd,
    paperValueUsd: paper,
    exitValueUsd: paper * (1 - cost),
    exitCost: cost,
    timeMinutes,
    maxSafeSizeUsd: paper * 10,
    verdict: cost <= 0.02 ? "go" : cost <= 0.05 ? "caution" : "no-go",
    poolCount: 1,
    reason: cost <= 0.02 ? "Liquid" : "Exit cost is elevated",
  };
}

export function demoPortfolio(address = "DemoWallet"): PortfolioResult {
  const deep = demoPreflight("deep", 12_400);
  const wojak = demoPreflight("thin", 20_000);

  const deepPosition: PortfolioPosition = {
    mint: DEMO_TOKENS.deep.mint,
    name: "Fartcoin",
    symbol: "FARTCOIN",
    imageUrl: null,
    decimals: 6,
    amount: 180_220,
    priceUsd: 0.06880481457,
    paperValueUsd: 12_400,
    exitValueUsd: deep.exit.proceedsUsd,
    exitCost: deep.exit.cost,
    timeMinutes: deep.exit.timeMinutes,
    maxSafeSizeUsd: deep.maxSafeSizeUsd,
    verdict: deep.verdict,
    poolCount: deep.pools.length,
    reason: deep.reasons[0] ?? "Exit is inside the limits",
  };

  const wojakPosition: PortfolioPosition = {
    mint: DEMO_TOKENS.thin.mint,
    name: "Wojak",
    symbol: "WOJAK",
    imageUrl: null,
    decimals: 6,
    amount: 9_523_810,
    priceUsd: 0.0021,
    paperValueUsd: 20_000,
    exitValueUsd: wojak.exit.proceedsUsd,
    exitCost: wojak.exit.cost,
    timeMinutes: wojak.exit.timeMinutes,
    maxSafeSizeUsd: wojak.maxSafeSizeUsd,
    verdict: wojak.verdict,
    poolCount: wojak.pools.length,
    reason: wojak.reasons[0] ?? "Exit cost is elevated",
  };

  const dead: PortfolioPosition = {
    mint: "DEAD111111111111111111111111111111111111111",
    name: "Dead Token",
    symbol: "DEAD",
    imageUrl: null,
    decimals: 6,
    amount: 50_000_000,
    priceUsd: 0.0001,
    paperValueUsd: 5_000,
    exitValueUsd: 0,
    exitCost: 1,
    timeMinutes: Number.POSITIVE_INFINITY,
    maxSafeSizeUsd: 0,
    verdict: "no-go",
    poolCount: 0,
    reason: "No DEX pool found. The paper value is not sellable here.",
  };

  const usdc = syntheticPosition({
    mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    name: "USD Coin",
    symbol: "USDC",
    amount: 4_000,
    priceUsd: 1,
    cost: 0.001,
    timeMinutes: 1,
  });

  const sol = syntheticPosition({
    mint: "So11111111111111111111111111111111111111112",
    name: "Solana",
    symbol: "SOL",
    amount: 7.5,
    priceUsd: 200,
    cost: 0.001,
    timeMinutes: 1,
  });

  const positions = [deepPosition, wojakPosition, dead, usdc, sol];
  const totalPaperUsd = positions.reduce((sum, p) => sum + p.paperValueUsd, 0);
  const totalExitUsd = positions.reduce((sum, p) => sum + p.exitValueUsd, 0);

  return {
    address,
    totalPaperUsd,
    totalExitUsd,
    positions,
    dataAsOf: DEMO_SNAPSHOT,
    source: "demo",
    warnings: ["Demo wallet - not live onchain data."],
  };
}
