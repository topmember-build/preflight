import { describe, expect, it } from "vitest";
import type { CgPoolsResponse, CgTokenData, CgTokenInfo } from "./coingecko";
import { normalizePools, normalizeToken, rankSearchResults, volumeTrendFromOhlcv } from "./coingecko";
import type { SearchResult } from "./types";

const MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const SOL = "So11111111111111111111111111111111111111112";

const tokenData = {
  data: {
    id: `solana_${MINT}`,
    type: "token",
    attributes: {
      address: MINT,
      name: "Test Token",
      symbol: "TST",
      decimals: 6,
      image_url: null,
      coingecko_coin_id: "test-token",
      price_usd: "0.5",
      total_reserve_in_usd: "5000000",
      volume_usd: { h24: "1000000" },
      last_trade_timestamp: "1700000000",
    },
    relationships: { top_pools: { data: [{ id: "solana_pool1" }] } },
  },
  included: [
    {
      id: "solana_pool1",
      type: "pool",
      attributes: {
        address: "pool1",
        name: "TST / SOL",
        base_token_price_usd: "0.5",
        quote_token_price_usd: "200",
        reserve_in_usd: "5000000",
        base_token_liquidity_usd: "2500000",
        quote_token_liquidity_usd: "2500000",
        volume_usd: { h24: "1000000", h1: "40000", h6: "250000" },
        pool_fee_percentage: "0.25",
        pool_created_at: "2025-01-01T00:00:00Z",
        locked_liquidity_percentage: "80",
      },
      relationships: {
        base_token: { data: { id: `solana_${MINT}`, type: "token" } },
        quote_token: { data: { id: `solana_${SOL}`, type: "token" } },
        dex: { data: { id: "solana_raydium", type: "dex" } },
      },
    },
    {
      id: `solana_${MINT}`,
      type: "token",
      attributes: { address: MINT, name: "Test Token", symbol: "TST", decimals: 6 },
    },
    {
      id: `solana_${SOL}`,
      type: "token",
      attributes: { address: SOL, name: "Wrapped SOL", symbol: "SOL", decimals: 9 },
    },
    { id: "solana_raydium", type: "dex", attributes: { name: "Raydium" } },
  ],
} as unknown as CgTokenData;

const info = {
  data: {
    attributes: {
      gt_score: "72",
      gt_verified: true,
      mint_authority: false,
      freeze_authority: true,
      is_honeypot: "unknown",
      developer_holding_percentage: "3.2",
      holders: {
        count: 1234,
        distribution_percentage: { top_10: "42.5", "11_20": "8.0" },
      },
    },
  },
} as unknown as CgTokenInfo;

describe("normalizeToken", () => {
  it("coerces numeric strings and authority booleans", () => {
    const token = normalizeToken(tokenData, info);
    expect(token.gtScore).toBe(72);
    expect(token.mintAuthority).toBe("revoked");
    expect(token.freezeAuthority).toBe("active");
    expect(token.honeypot).toBe("unknown");
    expect(token.top10Pct).toBe(42.5);
    expect(token.developerHoldingPct).toBe(3.2);
    expect(token.holderCount).toBe(1234);
  });

  it("keeps spot price and volume from the token endpoint", () => {
    const token = normalizeToken(tokenData, null);
    expect(token.priceUsd).toBe(0.5);
    expect(token.volume24hUsd).toBe(1_000_000);
    expect(token.totalReserveUsd).toBe(5_000_000);
  });
});

describe("volumeTrendFromOhlcv", () => {
  it("compares the last 24h average hourly volume with the prior average", () => {
    const rows: number[][] = [];
    for (let i = 0; i < 168; i += 1) {
      const volume = i < 144 ? 100 : 200;
      rows.push([1_700_000_000 + i * 3600, 0, 0, 0, 0, volume]);
    }

    const trend = volumeTrendFromOhlcv(rows);
    expect(trend).not.toBeNull();
    expect(trend?.last24hUsd).toBe(4_800);
    expect(trend?.prior6dAvgUsd).toBe(100);
    expect(trend?.changePct).toBeCloseTo(100, 6);
  });

  it("returns null when there is less than two days of history", () => {
    const rows = Array.from({ length: 20 }, (_, i) => [1_700_000_000 + i * 3600, 0, 0, 0, 0, 100]);
    expect(volumeTrendFromOhlcv(rows)).toBeNull();
  });
});

describe("normalizePools", () => {
  it("uses the quote-side liquidity as depth when the token is base", () => {
    const pools = normalizePools(tokenData, null);
    expect(pools).toHaveLength(1);
    expect(pools[0].depthUsd).toBe(2_500_000);
    expect(pools[0].reserveUsd).toBe(5_000_000);
    expect(pools[0].feePct).toBe(0.25);
    expect(pools[0].volume1hUsd).toBe(40_000);
    expect(pools[0].dex).toBe("Raydium");
    expect(pools[0].baseTokenSymbol).toBe("TST");
    expect(pools[0].quoteTokenSymbol).toBe("SOL");
  });

  it("merges duplicate pools and keeps the deeper record", () => {
    const poolsResponse = {
      data: [
        {
          id: "solana_pool1",
          type: "pool",
          attributes: { address: "pool1", reserve_in_usd: "4000000" },
        },
      ],
    } as unknown as CgPoolsResponse;

    const pools = normalizePools(tokenData, poolsResponse);
    expect(pools).toHaveLength(1);
    expect(pools[0].reserveUsd).toBe(5_000_000);
  });

  it("falls back to half the pool when per-side liquidity is missing", () => {
    const withoutSide = {
      ...tokenData,
      included: [
        {
          ...(tokenData.included ?? [])[0],
          attributes: {
            address: "pool1",
            reserve_in_usd: "800000",
          },
        },
      ],
    } as unknown as CgTokenData;

    const pools = normalizePools(withoutSide, null);
    expect(pools[0].depthUsd).toBe(400_000);
  });
});

function searchResult(
  symbol: string,
  address: string,
  reserveUsd: number,
  volume24hUsd: number,
): SearchResult {
  return {
    address,
    name: symbol,
    symbol,
    imageUrl: null,
    priceUsd: 1,
    reserveUsd,
    volume24hUsd,
    dex: "Raydium",
    poolAddress: `pool-${address}`,
  };
}

describe("rankSearchResults", () => {
  it("puts an exact symbol match ahead of a partial name match", () => {
    const ranked = rankSearchResults([
      {
        result: searchResult("BONKAI", "partial", 2_000_000, 500_000),
        exact: false,
        volumeScore: 500_000,
      },
      {
        result: searchResult("BONK", "exact", 100_000, 10_000),
        exact: true,
        volumeScore: 10_000,
      },
    ]);

    expect(ranked.map((result) => result.symbol)).toEqual(["BONK", "BONKAI"]);
  });

  it("ranks a traded token above a high-reserve impersonator with no volume", () => {
    const ranked = rankSearchResults([
      {
        result: searchResult("Bonk", "impersonator", 1_740_643, 0.63),
        exact: true,
        volumeScore: 0.63,
      },
      {
        result: searchResult("Bonk", "canonical", 176_632, 276_752),
        exact: true,
        volumeScore: 276_752,
      },
    ]);

    expect(ranked[0].address).toBe("canonical");
  });
});
