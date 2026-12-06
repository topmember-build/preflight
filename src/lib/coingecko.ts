import type { Pool, SearchResult, TokenMeta } from "./types";

const CG_BASE = process.env.COINGECKO_API_BASE ?? "https://pro-api.coingecko.com/api/v3";
const CG_KEY = process.env.COINGECKO_API_KEY;

function isDemoHost(base: string): boolean {
  try {
    return new URL(base).hostname === "api.coingecko.com";
  } catch {
    return false;
  }
}

const CG_KEY_HEADER = isDemoHost(CG_BASE) ? "x-cg-demo-api-key" : "x-cg-pro-api-key";

export class CoingeckoError extends Error {
  status: number;
  path: string;
  retryAfter: string | null;

  constructor(message: string, status: number, path: string, retryAfter: string | null = null) {
    super(message);
    this.name = "CoingeckoError";
    this.status = status;
    this.path = path;
    this.retryAfter = retryAfter;
  }
}

export class MissingCoingeckoKeyError extends Error {
  constructor() {
    super("COINGECKO_API_KEY is not set");
    this.name = "MissingCoingeckoKeyError";
  }
}

export function hasCoingeckoKey(): boolean {
  return typeof CG_KEY === "string" && CG_KEY.trim().length > 0;
}

type QueryValue = string | number | boolean | undefined | null;

/**
 * Small in-process TTL cache. Next's fetch cache is not used because Cache
 * Components changes its semantics; a bounded map keeps the same short
 * revalidation windows without depending on that layer. On Vercel this is
 * per-instance, which is exactly the freshness the UI claims.
 */
const cgCache = new Map<string, { at: number; data: unknown }>();
const CG_CACHE_MAX = 250;

async function cg<T>(
  path: string,
  params: Record<string, QueryValue> = {},
  revalidate = 30,
): Promise<T> {
  if (!hasCoingeckoKey()) throw new MissingCoingeckoKeyError();

  const url = new URL(`${CG_BASE}${path}`);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }

  const cacheKey = url.toString();
  const hit = cgCache.get(cacheKey);
  if (hit && Date.now() - hit.at < revalidate * 1000) return hit.data as T;

  const response = await fetch(url, {
    headers: {
      accept: "application/json",
      [CG_KEY_HEADER]: CG_KEY as string,
    },
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new CoingeckoError(
      `CoinGecko ${response.status} on ${path}${body ? `: ${body.slice(0, 180)}` : ""}`,
      response.status,
      path,
      response.headers.get("retry-after"),
    );
  }

  const data = (await response.json()) as T;
  if (cgCache.size >= CG_CACHE_MAX) cgCache.clear();
  cgCache.set(cacheKey, { at: Date.now(), data });
  return data;
}

/* ------------------------------------------------------------------ */
/* Raw JSON:API shapes (only the fields we consume)                    */
/* ------------------------------------------------------------------ */

type CgRelationship = { data?: { id?: string; type?: string } | null };

type CgIncluded = {
  id: string;
  type: string;
  attributes?: {
    address?: string;
    name?: string;
    symbol?: string;
    decimals?: number;
    image_url?: string | null;
    coingecko_coin_id?: string | null;
    coingecko_asset_platform_id?: string | null;
  };
};

type CgPoolAttributes = {
  address?: string;
  name?: string;
  pool_name?: string;
  base_token_price_usd?: string | null;
  quote_token_price_usd?: string | null;
  reserve_in_usd?: string | null;
  volume_usd?: Record<string, string> | null;
  transactions?: Record<string, { buys?: number; sells?: number }> | null;
  pool_fee_percentage?: string | null;
  pool_created_at?: string | null;
  locked_liquidity_percentage?: string | null;
  last_trade_timestamp?: string | null;
  base_token_balance?: string | null;
  quote_token_balance?: string | null;
  base_token_liquidity_usd?: string | null;
  quote_token_liquidity_usd?: string | null;
};

type CgPool = {
  id: string;
  type: string;
  attributes: CgPoolAttributes;
  relationships?: {
    base_token?: CgRelationship;
    quote_token?: CgRelationship;
    dex?: CgRelationship;
  };
};

export type CgTokenData = {
  data: {
    id: string;
    type: string;
    attributes: {
      address: string;
      name: string;
      symbol: string;
      decimals: number;
      image_url?: string | null;
      coingecko_coin_id?: string | null;
      total_supply?: string | null;
      normalized_total_supply?: string | null;
      price_usd?: string | null;
      total_reserve_in_usd?: string | null;
      volume_usd?: { h24?: string } | null;
      last_trade_timestamp?: string | null;
    };
    relationships?: { top_pools?: { data?: { id: string }[] } };
  };
  included?: CgIncluded[];
};

export type CgPoolsResponse = {
  data: CgPool[];
  included?: CgIncluded[];
};

export type CgTokenInfo = {
  data: {
    attributes: {
      address?: string;
      name?: string;
      symbol?: string;
      image_url?: string | null;
      coingecko_coin_id?: string | null;
      gt_score?: number | null;
      gt_verified?: boolean;
      holders?: {
        count?: number | null;
        distribution_percentage?: Record<string, string> | null;
        last_updated?: string | null;
      } | null;
      mint_authority?: string | null;
      freeze_authority?: string | null;
      is_honeypot?: boolean | string | null;
      developer_holding_percentage?: string | null;
    };
  };
};

type CgSearchResponse = CgPoolsResponse;

type CgSimplePrice = {
  data: {
    attributes: {
      token_prices?: Record<string, string>;
      h24_volume_usd?: Record<string, string>;
      total_reserve_in_usd?: Record<string, string>;
      last_trade_timestamp?: Record<string, string>;
    };
  };
};

type CgLiquidityEvent = {
  attributes: {
    kind?: "add" | "remove";
    volume_in_usd?: string;
    block_timestamp?: string;
  };
};

type CgLiquidityEventsResponse = {
  data: CgLiquidityEvent[];
  meta?: { next_cursor?: string | null };
};

type CgOhlcvResponse = {
  data: { attributes: { ohlcv_list?: number[][] } };
};

/* ------------------------------------------------------------------ */
/* Normalizers                                                         */
/* ------------------------------------------------------------------ */

function num(value: string | number | null | undefined, fallback = 0): number {
  if (value == null) return fallback;
  const n = typeof value === "number" ? value : Number.parseFloat(value);
  return Number.isFinite(n) ? n : fallback;
}

function nullableNum(value: string | number | null | undefined): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number.parseFloat(value);
  return Number.isFinite(n) ? n : null;
}

function unixToIso(value: string | number | null | undefined): string | null {
  const n = nullableNum(value);
  if (n == null || n <= 0) return null;
  return new Date(n * 1000).toISOString();
}

function buildIncludedMaps(included: CgIncluded[] | undefined) {
  const tokens = new Map<string, CgIncluded>();
  const dexes = new Map<string, CgIncluded>();
  for (const item of included ?? []) {
    if (item.type === "token") tokens.set(item.id, item);
    if (item.type === "dex") dexes.set(item.id, item);
  }
  return { tokens, dexes };
}

/**
 * The USD liquidity on the side you sell into. If you hold the base token, that
 * is the quote side. CoinGecko reports each side separately, which matters:
 * using whole-pool TVL would understate impact by roughly half.
 */
function depthForSide(
  attrs: CgPoolAttributes,
  baseAddress: string | undefined,
  quoteAddress: string | undefined,
  ourMint: string,
): number {
  const baseLiq = num(attrs.base_token_liquidity_usd);
  const quoteLiq = num(attrs.quote_token_liquidity_usd);
  if (ourMint && baseAddress === ourMint && quoteLiq > 0) return quoteLiq;
  if (ourMint && quoteAddress === ourMint && baseLiq > 0) return baseLiq;
  const reserve = num(attrs.reserve_in_usd);
  return reserve / 2;
}

export function normalizeToken(
  tokenData: CgTokenData,
  info: CgTokenInfo | null = null,
): TokenMeta {
  const attrs = tokenData.data.attributes;
  const inf = info?.data.attributes;
  const distribution = inf?.holders?.distribution_percentage ?? null;
  const top10Raw = distribution?.top_10;

  return {
    address: attrs.address,
    name: attrs.name,
    symbol: attrs.symbol,
    decimals: attrs.decimals,
    imageUrl: inf?.image_url ?? attrs.image_url ?? null,
    priceUsd: num(attrs.price_usd),
    totalReserveUsd: num(attrs.total_reserve_in_usd),
    volume24hUsd: num(attrs.volume_usd?.h24),
    coingeckoCoinId: inf?.coingecko_coin_id ?? attrs.coingecko_coin_id ?? null,
    gtScore: nullableNum(inf?.gt_score),
    gtVerified: Boolean(inf?.gt_verified),
    holderCount: inf?.holders?.count ?? null,
    top10Pct: top10Raw == null ? null : nullableNum(top10Raw),
    holderDistribution: distribution,
    mintAuthority: authorityToString(inf?.mint_authority),
    freezeAuthority: authorityToString(inf?.freeze_authority),
    honeypot: honeypotValue(inf?.is_honeypot),
    developerHoldingPct: nullableNum(inf?.developer_holding_percentage),
    lastTradeAt: unixToIso(attrs.last_trade_timestamp),
  };
}

function authorityToString(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value === "boolean") return value ? "active" : "revoked";
  return String(value);
}

function honeypotValue(value: unknown): boolean | "unknown" | null {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  if (value === "unknown") return "unknown";
  return null;
}

export function normalizePools(
  tokenData: CgTokenData,
  poolsResponse: CgPoolsResponse | null = null,
): Pool[] {
  const included = [...(tokenData.included ?? []), ...(poolsResponse?.included ?? [])];
  const { tokens, dexes } = buildIncludedMaps(included);
  const ourMint = tokenData.data.attributes.address;

  const rawPools: CgPool[] = [
    ...(tokenData.included ?? [])
      .filter((item) => item.type === "pool")
      .map((item) => item as unknown as CgPool),
    ...(poolsResponse?.data ?? []),
  ];

  const byAddress = new Map<string, Pool>();

  for (const raw of rawPools) {
    const attrs = raw.attributes;
    const address = attrs.address ?? raw.id.replace(/^solana_/, "");
    if (!address) continue;

    const baseId = raw.relationships?.base_token?.data?.id ?? "";
    const quoteId = raw.relationships?.quote_token?.data?.id ?? "";
    const dexId = raw.relationships?.dex?.data?.id ?? "";
    const base = tokens.get(baseId);
    const quote = tokens.get(quoteId);
    const dex = dexes.get(dexId);

    const pool: Pool = {
      address,
      dex: dex?.attributes?.name ?? dexId ?? "DEX",
      name: attrs.pool_name ?? attrs.name ?? "Pool",
      baseTokenAddress: base?.attributes?.address ?? "",
      quoteTokenAddress: quote?.attributes?.address ?? "",
      baseTokenSymbol: base?.attributes?.symbol ?? "?",
      quoteTokenSymbol: quote?.attributes?.symbol ?? "?",
      baseTokenPriceUsd: num(attrs.base_token_price_usd),
      quoteTokenPriceUsd: num(attrs.quote_token_price_usd),
      reserveUsd: num(attrs.reserve_in_usd),
      depthUsd: depthForSide(attrs, base?.attributes?.address, quote?.attributes?.address, ourMint),
      volume24hUsd: num(attrs.volume_usd?.h24),
      volume1hUsd: num(attrs.volume_usd?.h1),
      volume6hUsd: num(attrs.volume_usd?.h6),
      feePct: nullableNum(attrs.pool_fee_percentage),
      lockedLiquidityPct: nullableNum(attrs.locked_liquidity_percentage),
      createdAt: attrs.pool_created_at ?? null,
    };

    const existing = byAddress.get(address);
    if (!existing || pool.reserveUsd > existing.reserveUsd) {
      byAddress.set(address, pool);
    }
  }

  return [...byAddress.values()].sort((a, b) => b.reserveUsd - a.reserveUsd);
}

/* ------------------------------------------------------------------ */
/* Public fetchers                                                     */
/* ------------------------------------------------------------------ */

export async function getTokenBundle(mint: string): Promise<{
  tokenData: CgTokenData;
  info: CgTokenInfo | null;
  pools: CgPoolsResponse | null;
}> {
  const [tokenData, info, pools] = await Promise.all([
    cg<CgTokenData>(
      `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}`,
      { include: "top_pools", include_composition: true },
      30,
    ),
    cg<CgTokenInfo>(
      `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/info`,
      {},
      120,
    ).catch(() => null),
    cg<CgPoolsResponse>(
      `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/pools`,
      { include: "base_token,quote_token,dex", include_inactive_source: true, page: 1 },
      30,
    ).catch(() => null),
  ]);

  return { tokenData, info, pools };
}

export async function getTokenData(mint: string): Promise<CgTokenData> {
  return cg<CgTokenData>(
    `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}`,
    { include: "top_pools", include_composition: true },
    30,
  );
}

export async function getTokenInfo(mint: string): Promise<CgTokenInfo | null> {
  return cg<CgTokenInfo>(
    `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/info`,
    {},
    120,
  ).catch(() => null);
}

export async function getTopPools(mint: string): Promise<CgPoolsResponse | null> {
  return cg<CgPoolsResponse>(
    `/onchain/networks/solana/tokens/${encodeURIComponent(mint)}/pools`,
    { include: "base_token,quote_token,dex", include_inactive_source: true, page: 1 },
    30,
  ).catch(() => null);
}

export async function getTokenPrices(mints: string[]): Promise<Record<string, number>> {
  // The onchain price endpoint accepts a comma-separated list. A busy wallet can
  // hold thousands of mints, so price the first 400 in batches of 100. Order is
  // controlled by the caller, which puts the likely-real tokens first.
  const unique = [...new Set(mints.filter(Boolean))].slice(0, 400);
  if (unique.length === 0) return {};

  const out: Record<string, number> = {};
  for (let i = 0; i < unique.length; i += 100) {
    const batch = unique.slice(i, i + 100);
    try {
      const response = await cg<CgSimplePrice>(
        `/onchain/simple/networks/solana/token_price/${batch.map(encodeURIComponent).join(",")}`,
        {
          include_24hr_vol: true,
          include_total_reserve_in_usd: true,
          include_inactive_source: true,
        },
        20,
      );
      const raw = response.data.attributes.token_prices ?? {};
      for (const [mint, value] of Object.entries(raw)) {
        const n = Number.parseFloat(value);
        if (Number.isFinite(n)) out[mint] = n;
      }
    } catch {
      // Keep the batches that succeeded. A partial price set beats a 500.
    }
  }
  return out;
}

export function volumeTrendFromOhlcv(list: number[][]): {
  last24hUsd: number;
  prior6dAvgUsd: number;
  changePct: number;
} | null {
  const sorted = [...list].sort((a, b) => num(a[0]) - num(b[0]));
  if (sorted.length < 48) return null;

  const volumes = sorted.map((row) => num(row[5]));
  const last24 = volumes.slice(-24).reduce((a, b) => a + b, 0);
  const prior = volumes.slice(0, -24);
  if (prior.length === 0) return null;
  const priorAvg = prior.reduce((a, b) => a + b, 0) / prior.length;
  if (priorAvg <= 0) return null;

  // priorAvg is hourly; last24 is a 24-hour sum. Compare like with like.
  const last24Avg = last24 / 24;

  return {
    last24hUsd: last24,
    prior6dAvgUsd: priorAvg,
    changePct: ((last24Avg - priorAvg) / priorAvg) * 100,
  };
}

export async function getPoolVolumeTrend(
  poolAddress: string,
): Promise<{ last24hUsd: number; prior6dAvgUsd: number; changePct: number } | null> {
  try {
    const response = await cg<CgOhlcvResponse>(
      `/onchain/networks/solana/pools/${encodeURIComponent(poolAddress)}/ohlcv/hour`,
      { aggregate: 1, limit: 168, currency: "usd" },
      300,
    );
    return volumeTrendFromOhlcv(response.data.attributes.ohlcv_list ?? []);
  } catch {
    return null;
  }
}

export async function getLiquidityEvents(poolAddress: string): Promise<
  { kind: "add" | "remove"; volumeUsd: number; timestamp: string }[]
> {
  try {
    const response = await cg<CgLiquidityEventsResponse>(
      `/onchain/networks/solana/pools/${encodeURIComponent(poolAddress)}/liquidity_events`,
      { per_page: 50 },
      120,
    );
    return (response.data ?? [])
      .map((event) => ({
        kind: event.attributes.kind === "add" ? ("add" as const) : ("remove" as const),
        volumeUsd: num(event.attributes.volume_in_usd),
        timestamp: event.attributes.block_timestamp ?? "",
      }))
      .filter((event) => event.volumeUsd > 0);
  } catch {
    // Only PumpSwap and Meteora DAMM v2 are supported today.
    return [];
  }
}

type RankedSearchResult = {
  result: SearchResult;
  exact: boolean;
  /** Best 24h volume across the token's matching pools. */
  volumeScore: number;
};

/**
 * Search ranking. An exact symbol match wins first, then the token with real
 * trading volume, then the deepest pool. This keeps a high-reserve impersonator
 * with no trading below the canonical token when both share a symbol.
 */
export function rankSearchResults(entries: RankedSearchResult[]): SearchResult[] {
  return [...entries]
    .sort((a, b) => {
      if (a.exact !== b.exact) return a.exact ? -1 : 1;
      if (b.volumeScore !== a.volumeScore) return b.volumeScore - a.volumeScore;
      return b.result.reserveUsd - a.result.reserveUsd;
    })
    .slice(0, 8)
    .map((entry) => entry.result);
}

export async function searchTokens(query: string): Promise<SearchResult[]> {
  const q = query.trim();
  if (!q) return [];

  const response = await cg<CgSearchResponse>(
    "/onchain/search/pools",
    { query: q, network: "solana", include: "base_token,quote_token,dex", page: 1 },
    60,
  );

  const { tokens, dexes } = buildIncludedMaps(response.included);
  const lower = q.toLowerCase();
  const results = new Map<string, RankedSearchResult>();

  for (const pool of response.data ?? []) {
    const baseId = pool.relationships?.base_token?.data?.id ?? "";
    const quoteId = pool.relationships?.quote_token?.data?.id ?? "";
    const base = tokens.get(baseId);
    const quote = tokens.get(quoteId);
    const dex = dexes.get(pool.relationships?.dex?.data?.id ?? "");

    const candidates = [base, quote].filter(Boolean) as CgIncluded[];
    const matches = candidates.filter((token) => {
      const attrs = token.attributes;
      if (!attrs?.address) return false;
      return (
        attrs.address.toLowerCase() === lower ||
        attrs.symbol?.toLowerCase().includes(lower) ||
        attrs.name?.toLowerCase().includes(lower)
      );
    });

    const chosen = matches.length > 0 ? matches : base ? [base] : [];
    for (const token of chosen) {
      const attrs = token.attributes;
      if (!attrs?.address) continue;
      const key = attrs.address;
      const poolVolume = num(pool.attributes.volume_usd?.h24);
      const candidate: SearchResult = {
        address: key,
        name: attrs.name ?? "Unknown",
        symbol: attrs.symbol ?? "?",
        imageUrl: attrs.image_url ?? null,
        priceUsd:
          attrs.address === base?.attributes?.address
            ? num(pool.attributes.base_token_price_usd)
            : num(pool.attributes.quote_token_price_usd),
        reserveUsd: num(pool.attributes.reserve_in_usd),
        volume24hUsd: poolVolume,
        dex: dex?.attributes?.name ?? "DEX",
        poolAddress: pool.attributes.address ?? "",
      };

      const existing = results.get(key);
      const exact = attrs.symbol?.toLowerCase() === lower;
      if (existing) {
        existing.volumeScore = Math.max(existing.volumeScore, poolVolume);
        if (candidate.reserveUsd > existing.result.reserveUsd) {
          existing.result = candidate;
        }
      } else {
        results.set(key, { result: candidate, exact, volumeScore: poolVolume });
      }
    }
  }

  return rankSearchResults([...results.values()]);
}
