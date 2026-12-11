import { NextRequest, NextResponse } from "next/server";
import { runPortfolio } from "@/lib/preflight";
import { SolanaError } from "@/lib/solana";

const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const address = (searchParams.get("address") ?? "").trim();
  const demo = searchParams.get("demo") === "1";

  if (!demo && !ADDRESS_RE.test(address)) {
    return NextResponse.json({ error: "Enter a valid Solana wallet address." }, { status: 400 });
  }

  try {
    const result = await runPortfolio({
      address: demo ? "DemoWallet" : address,
      demo,
    });
    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
      },
    });
  } catch (error) {
    if (error instanceof SolanaError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    // RPC errors can include the endpoint URL, and that URL carries the Helius
    // key. Log the detail, return a fixed message.
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Portfolio error:", message);
    return NextResponse.json({ error: "Could not read that wallet. Try again." }, { status: 500 });
  }
}
