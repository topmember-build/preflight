/**
 * Shared domain types for Preflight.
 *
 * Model ratios are fractions, not percentages: 0.018 means 1.8%.
 * API-supplied percentages (e.g. holder distribution) stay as percentages.
 */

export type Verdict = "go" | "caution" | "no-go";
export type Confidence = "high" | "medium" | "low";

export type TokenMeta = {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  imageUrl: string | null;
  priceUsd: number;
  totalReserveUsd: number;
  volume24hUsd: number;
  coingeckoCoinId: string | null;
  gtScore: number | null;
  gtVerified: boolean;
  holderCount: number | null;
  top10Pct: number | null;
  holderDistribution: Record<string, string> | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  honeypot: boolean | "unknown" | null;
  developerHoldingPct: number | null;
  lastTradeAt: string | null;
};

export type Pool = {
  address: string;
  dex: string;
  name: string;
  baseTokenAddress: string;
  quoteTokenAddress: string;
  baseTokenSymbol: string;
  quoteTokenSymbol: string;
  baseTokenPriceUsd: number;
  quoteTokenPriceUsd: number;
  /** Total pool TVL, both sides. */
  reserveUsd: number;
  /**
   * USD liquidity on the side you sell into. For a base-token sale this is the
   * quote side, not the whole pool. Impact is computed against this number.
   */
  depthUsd: number;
  volume24hUsd: number;
  volume1hUsd: number;
  volume6hUsd: number;
  /** Percent, e.g. 0.25 for 0.25%. Null when the API does not expose it. */
  feePct: number | null;
  lockedLiquidityPct: number | null;
  createdAt: string | null;
};

export type PoolAllocation = {
  address: string;
  dex: string;
  name: string;
  sizeUsd: number;
  reserveUsd: number;
  volume1hUsd: number;
  /** Fractions of the allocated size. */
  impact: number;
  fee: number;
  cost: number;
};

export type ExitResult = {
  sizeUsd: number;
  proceedsUsd: number;
  /** Fractions of the requested size. */
  cost: number;
  impact: number;
  fee: number;
  timeMinutes: number;
  hourlyVolumeUsd: number;
  pools: PoolAllocation[];
};

export type StressResult = {
  label: string;
  cost: number;
  timeMinutes: number;
};

export type RiskSeverity = "good" | "warn" | "bad" | "unknown";

export type RiskFlag = {
  key: string;
  label: string;
  value: string;
  severity: RiskSeverity;
  detail?: string;
};

export type ValidationPoint = {
  sizeUsd: number;
  modelCost: number;
  actualCost: number;
  source: "jupiter";
};

export type ValidationResult = {
  source: "jupiter";
  sampleSize: number;
  /** Percentage points. */
  medianErrorPp: number;
  maxErrorPp: number;
  points: ValidationPoint[];
  checkedAt: string;
};

export type ReconciliationResult = {
  cgPriceUsd: number;
  jupiterPriceUsd: number | null;
  /** Basis points. */
  deviationBps: number | null;
  checkedAt: string;
  note: string;
};

export type PreflightResult = {
  token: TokenMeta;
  pools: Pool[];
  sizeUsd: number;
  participation: number;
  exit: ExitResult;
  maxSafeSizeUsd: number;
  stress: StressResult[];
  verdict: Verdict;
  verdictLabel: string;
  reasons: string[];
  riskFlags: RiskFlag[];
  confidence: Confidence;
  warnings: string[];
  validation: ValidationResult | null;
  reconciliation: ReconciliationResult | null;
  dataAsOf: string;
  source: "live" | "demo";
};

export type SearchResult = {
  address: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  priceUsd: number;
  reserveUsd: number;
  volume24hUsd: number;
  dex: string;
  poolAddress: string;
};

export type PortfolioPosition = {
  mint: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  decimals: number;
  amount: number;
  priceUsd: number;
  paperValueUsd: number;
  exitValueUsd: number;
  exitCost: number;
  timeMinutes: number;
  maxSafeSizeUsd: number;
  verdict: Verdict;
  poolCount: number;
  reason: string;
};

export type PortfolioResult = {
  address: string;
  totalPaperUsd: number;
  totalExitUsd: number;
  positions: PortfolioPosition[];
  dataAsOf: string;
  source: "live" | "demo";
  warnings: string[];
};
