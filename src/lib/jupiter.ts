import type { ReconciliationResult, ValidationPoint, ValidationResult } from "./types";

const JUP_BASE = process.env.JUPITER_API_BASE ?? "https://api.jup.ag/swap/v1";
const JUP_KEY = process.env.JUPITER_API_KEY;
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

export function hasJupiterKey(): boolean {
  return typeof JUP_KEY === "string" && JUP_KEY.trim().length > 0;
}

export type JupiterQuote = {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  priceImpactPct: string;
  slippageBps: number;
  routePlan?: unknown[];
};

export type SellQuote = {
  quote: JupiterQuote;
  outUsd: number;
  /** Fraction of sizeUsd lost to impact + fees. */
  actualCost: number;
  /** USD per token implied by this quote. */
  impliedPrice: number;
};

export async function getSellQuote({
  inputMint,
  amountRaw,
  slippageBps = 100,
}: {
  inputMint: string;
  amountRaw: string;
  slippageBps?: number;
}): Promise<JupiterQuote | null> {
  const url = new URL(`${JUP_BASE}/quote`);
  url.searchParams.set("inputMint", inputMint);
  url.searchParams.set("outputMint", USDC_MINT);
  url.searchParams.set("amount", amountRaw);
  url.searchParams.set("slippageBps", String(slippageBps));
  url.searchParams.set("restrictIntermediateTokens", "true");

  try {
    const response = await fetch(url, {
      headers: {
        accept: "application/json",
        ...(hasJupiterKey() ? { "x-api-key": JUP_KEY as string } : {}),
      },
      next: { revalidate: 10 },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    return (await response.json()) as JupiterQuote;
  } catch {
    return null;
  }
}

function rawAmountFor(sizeUsd: number, priceUsd: number, decimals: number): string {
  if (!Number.isFinite(sizeUsd) || sizeUsd <= 0) return "0";
  if (!Number.isFinite(priceUsd) || priceUsd <= 0) return "0";
  const tokens = sizeUsd / priceUsd;
  const scaled = tokens * 10 ** decimals;
  if (!Number.isFinite(scaled) || scaled < 1) return "1";
  return BigInt(Math.floor(scaled)).toString();
}

export async function getSellCost({
  mint,
  sizeUsd,
  priceUsd,
  decimals,
  slippageBps = 100,
}: {
  mint: string;
  sizeUsd: number;
  priceUsd: number;
  decimals: number;
  slippageBps?: number;
}): Promise<SellQuote | null> {
  const amountRaw = rawAmountFor(sizeUsd, priceUsd, decimals);
  if (amountRaw === "0") return null;

  const quote = await getSellQuote({ inputMint: mint, amountRaw, slippageBps });
  if (!quote) return null;

  const outUsd = Number(quote.outAmount) / 1e6;
  const inTokens = Number(quote.inAmount) / 10 ** decimals;
  if (!Number.isFinite(outUsd) || outUsd <= 0 || inTokens <= 0) return null;

  return {
    quote,
    outUsd,
    actualCost: Math.max(0, Math.min(1, 1 - outUsd / sizeUsd)),
    impliedPrice: outUsd / inTokens,
  };
}

export async function validateModelAgainstJupiter({
  mint,
  decimals,
  priceUsd,
  sizesUsd,
  modelCostFor,
}: {
  mint: string;
  decimals: number;
  priceUsd: number;
  sizesUsd: number[];
  modelCostFor: (sizeUsd: number) => number;
}): Promise<ValidationResult | null> {
  const sizes = [...new Set(sizesUsd.filter((s) => s > 0).map((s) => Math.round(s)))]
    .sort((a, b) => a - b)
    .slice(0, 5);

  const points: ValidationPoint[] = [];
  for (const sizeUsd of sizes) {
    const quote = await getSellCost({ mint, sizeUsd, priceUsd, decimals });
    if (!quote) continue;
    points.push({
      sizeUsd,
      modelCost: modelCostFor(sizeUsd),
      actualCost: quote.actualCost,
      source: "jupiter",
    });
  }

  if (points.length < 2) return null;

  const errors = points
    .map((p) => Math.abs(p.modelCost - p.actualCost) * 100)
    .sort((a, b) => a - b);
  const median = errors[Math.floor(errors.length / 2)] ?? 0;
  const max = errors[errors.length - 1] ?? 0;

  return {
    source: "jupiter",
    sampleSize: points.length,
    medianErrorPp: median,
    maxErrorPp: max,
    points,
    checkedAt: new Date().toISOString(),
  };
}

export async function reconcilePrice({
  mint,
  priceUsd,
  decimals,
}: {
  mint: string;
  priceUsd: number;
  decimals: number;
}): Promise<ReconciliationResult | null> {
  const probeSize = Math.max(10, Math.min(100, priceUsd * 10));
  const quote = await getSellCost({ mint, sizeUsd: probeSize, priceUsd, decimals });
  if (!quote) return null;

  const deviationBps = ((quote.impliedPrice - priceUsd) / priceUsd) * 10_000;
  return {
    cgPriceUsd: priceUsd,
    jupiterPriceUsd: quote.impliedPrice,
    deviationBps,
    checkedAt: new Date().toISOString(),
    note:
      Math.abs(deviationBps) > 100
        ? "CoinGecko spot and the live Jupiter route disagree by more than 1%. Treat the price as stale."
        : "CoinGecko spot and the live Jupiter route agree within 1%.",
  };
}
