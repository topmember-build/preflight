import { NextRequest, NextResponse } from "next/server";
import { getTokenBundle, normalizePools, normalizeToken, searchTokens } from "@/lib/coingecko";

const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 1 || q.length > 80) {
    return NextResponse.json({ results: [] });
  }

  try {
    const results = await searchTokens(q);

    if (results.length === 0 && MINT_RE.test(q)) {
      const bundle = await getTokenBundle(q);
      const token = normalizeToken(bundle.tokenData, bundle.info);
      const pools = normalizePools(bundle.tokenData, bundle.pools);
      const top = pools[0];
      return NextResponse.json({
        results: [
          {
            address: token.address,
            name: token.name,
            symbol: token.symbol,
            imageUrl: token.imageUrl,
            priceUsd: token.priceUsd,
            reserveUsd: token.totalReserveUsd,
            volume24hUsd: token.volume24hUsd,
            dex: top?.dex ?? "DEX",
            poolAddress: top?.address ?? "",
          },
        ],
      });
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Search error:", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Search failed. Try again." }, { status: 502 });
  }
}
