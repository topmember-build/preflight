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
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    name: "Bonk",
    symbol: "BONK",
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
  volumeTrend: { last24hUsd: number; prior6dAvgUsd: number; changePct: number };
};

const now = () => new Date().toISOString();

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

const BONK: Fixture = {
  token: token({
    address: DEMO_TOKENS.deep.mint,
    name: "Bonk",
    symbol: "BONK",
    decimals: 5,
    priceUsd: 0.000032,
    totalReserveUsd: 12_000_000,
    volume24hUsd: 80_000_000,
    gtScore: 78,
    gtVerified: true,
    holderCount: 742_000,
    top10Pct: 28,
    holderDistribution: { top_10: "28.0", "11_20": "8.0", "21_40": "9.0", rest: "55.0" },
    mintAuthority: "no",
    freezeAuthority: "no",
    honeypot: false,
    developerHoldingPct: 1.2,
  }),
  pools: [
    pool({
      address: "bonk-raydium",
      dex: "Raydium",
      name: "BONK / SOL",
      baseTokenAddress: DEMO_TOKENS.deep.mint,
      quoteTokenAddress: "So11111111111111111111111111111111111111112",
      baseTokenSymbol: "BONK",
      quoteTokenSymbol: "SOL",
      baseTokenPriceUsd: 0.000032,
      quoteTokenPriceUsd: 200,
      reserveUsd: 6_000_000,
      volume24hUsd: 50_000_000,
      volume1hUsd: 2_083_333,
      volume6hUsd: 12_500_000,
      feePct: 0.25,
      lockedLiquidityPct: 80,
      createdAt: "2024-01-01T00:00:00Z",
    }),
    pool({
      address: "bonk-orca",
      dex: "Orca",
      name: "BONK / USDC",
      baseTokenAddress: DEMO_TOKENS.deep.mint,
      quoteTokenAddress: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
      baseTokenSymbol: "BONK",
      quoteTokenSymbol: "USDC",
      baseTokenPriceUsd: 0.000032,
      quoteTokenPriceUsd: 1,
      reserveUsd: 4_000_000,
      volume24hUsd: 20_000_000,
      volume1hUsd: 833_333,
      volume6hUsd: 5_000_000,
      feePct: 0.3,
      lockedLiquidityPct: 70,
      createdAt: "2024-03-01T00:00:00Z",
    }),
    pool({
      address: "bonk-meteora",
      dex: "Meteora",
      name: "BONK / SOL",
      baseTokenAddress: DEMO_TOKENS.deep.mint,
      quoteTokenAddress: "So11111111111111111111111111111111111111112",
      baseTokenSymbol: "BONK",
      quoteTokenSymbol: "SOL",
      baseTokenPriceUsd: 0.000032,
      quoteTokenPriceUsd: 200,
      reserveUsd: 2_000_000,
      volume24hUsd: 10_000_000,
      volume1hUsd: 416_667,
      volume6hUsd: 2_500_000,
      feePct: 0.25,
      lockedLiquidityPct: 60,
      createdAt: "2024-06-01T00:00:00Z",
    }),
  ],
  events: [
    { kind: "add", volumeUsd: 500_000, timestamp: now() },
    { kind: "remove", volumeUsd: 200_000, timestamp: now() },
  ],
  volumeTrend: { last24hUsd: 80_000_000, prior6dAvgUsd: 74_000_000, changePct: 8.1 },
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
  return kind === "deep" ? BONK : WOJAK;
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
      "Demo fixture — this is not live market data.",
      "Exit estimates assume you sell into current DEX liquidity at 5% of hourly volume.",
      "CEX liquidity is not included. Concentrated-liquidity pools can deviate from the constant-product curve.",
      "This is a risk estimate, not investment advice.",
    ],
    validation: null,
    reconciliation: null,
    dataAsOf: now(),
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
  const bonk = demoPreflight("deep", 12_400);
  const wojak = demoPreflight("thin", 20_000);

  const bonkPosition: PortfolioPosition = {
    mint: DEMO_TOKENS.deep.mint,
    name: "Bonk",
    symbol: "BONK",
    imageUrl: null,
    decimals: 5,
    amount: 387_500_000,
    priceUsd: 0.000032,
    paperValueUsd: 12_400,
    exitValueUsd: bonk.exit.proceedsUsd,
    exitCost: bonk.exit.cost,
    timeMinutes: bonk.exit.timeMinutes,
    maxSafeSizeUsd: bonk.maxSafeSizeUsd,
    verdict: bonk.verdict,
    poolCount: bonk.pools.length,
    reason: bonk.reasons[0] ?? "Exit is inside the limits",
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

  const positions = [bonkPosition, wojakPosition, dead, usdc, sol];
  const totalPaperUsd = positions.reduce((sum, p) => sum + p.paperValueUsd, 0);
  const totalExitUsd = positions.reduce((sum, p) => sum + p.exitValueUsd, 0);

  return {
    address,
    totalPaperUsd,
    totalExitUsd,
    positions,
    dataAsOf: now(),
    source: "demo",
    warnings: ["Demo wallet — not live onchain data."],
  };
}
