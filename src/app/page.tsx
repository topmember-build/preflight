import { PreflightApp } from "@/components/preflight-app";
import { hasCoingeckoKey } from "@/lib/coingecko";

export default function Home() {
  return <PreflightApp live={hasCoingeckoKey()} />;
}
