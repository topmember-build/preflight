import { NextResponse } from "next/server";
import { hasCoingeckoKey } from "@/lib/coingecko";
import { hasHeliusRpc } from "@/lib/solana";
import { hasJupiterKey } from "@/lib/jupiter";

export async function GET() {
  return NextResponse.json({
    coingecko: hasCoingeckoKey(),
    helius: hasHeliusRpc(),
    jupiter: hasJupiterKey(),
    timestamp: new Date().toISOString(),
  });
}
