import { NextRequest, NextResponse } from "next/server";
import { runPreflight } from "@/lib/preflight";
import { CoingeckoError, MissingCoingeckoKeyError } from "@/lib/coingecko";

const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const mint = (searchParams.get("mint") ?? "").trim();
  const sizeRaw = searchParams.get("size") ?? "20000";
  const participationRaw = searchParams.get("participation") ?? "0.05";
  const demo = searchParams.get("demo");

  const sizeUsd = Number.parseFloat(sizeRaw);
  const participation = Number.parseFloat(participationRaw);

  if (!demo && !MINT_RE.test(mint)) {
    return NextResponse.json({ error: "Enter a valid Solana token mint." }, { status: 400 });
  }
  if (!Number.isFinite(sizeUsd) || sizeUsd < 1 || sizeUsd > 50_000_000) {
    return NextResponse.json(
      { error: "Size must be between $1 and $50,000,000." },
      { status: 400 },
    );
  }
  if (!Number.isFinite(participation) || participation < 0.01 || participation > 0.5) {
    return NextResponse.json(
      { error: "Participation must be between 1% and 50%." },
      { status: 400 },
    );
  }

  try {
    const result = await runPreflight({
      mint,
      sizeUsd,
      participation,
      demo: demo === "deep" || demo === "thin" ? demo : null,
    });

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
      },
    });
  } catch (error) {
    if (error instanceof CoingeckoError) {
      if (error.status === 404) {
        return NextResponse.json(
          { error: "CoinGecko has no market data for that mint." },
          { status: 404 },
        );
      }
      if (error.status === 429) {
        return NextResponse.json(
          { error: "CoinGecko rate limit hit. Try again in a moment." },
          { status: 429 },
        );
      }
      console.error("CoinGecko error:", error.message);
      return NextResponse.json(
        { error: "CoinGecko returned an error. Try again." },
        { status: 502 },
      );
    }

    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Preflight error:", message);
    if (error instanceof MissingCoingeckoKeyError) {
      return NextResponse.json({ error: "COINGECKO_API_KEY is not set" }, { status: 503 });
    }
    // Unknown upstream errors can embed request URLs, and those URLs can carry
    // API keys. Log the detail, return a fixed message.
    return NextResponse.json({ error: "Preflight failed. Try again." }, { status: 500 });
  }
}
