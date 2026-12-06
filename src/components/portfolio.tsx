"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Loader2, Wallet } from "lucide-react";
import type { PortfolioResult } from "@/lib/types";
import type { WalletState } from "./use-wallet";
import { formatDuration, formatPct, formatPctPoints, formatUsd, shortAddress } from "@/lib/format";
import { cn } from "@/lib/utils";

const VERDICT_TEXT = {
  go: "text-go",
  caution: "text-caution",
  "no-go": "text-nogo",
} as const;

const VERDICT_LABEL = {
  go: "CLEARED",
  caution: "CAUTION",
  "no-go": "NO-GO",
} as const;

export function PortfolioView({
  wallet,
  onInspect,
  autoDemo = false,
  initialAddress = null,
}: {
  wallet: WalletState;
  onInspect: (mint: string) => void;
  autoDemo?: boolean;
  initialAddress?: string | null;
}) {
  const walletAddress = wallet.address;
  const [input, setInput] = useState(initialAddress ?? "");
  const [target, setTarget] = useState<{ kind: "address"; value: string } | { kind: "demo" } | null>(
    initialAddress ? { kind: "address", value: initialAddress } : null,
  );
  const [result, setResult] = useState<PortfolioResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastWallet = useRef<string | null>(null);
  const autoRan = useRef(false);

  useEffect(() => {
    if (autoDemo && !autoRan.current) {
      autoRan.current = true;
      setTarget({ kind: "demo" });
    }
  }, [autoDemo]);

  useEffect(() => {
    if (!initialAddress) return;
    setInput(initialAddress);
    setTarget((prev) =>
      prev?.kind === "address" && prev.value === initialAddress
        ? prev
        : { kind: "address", value: initialAddress },
    );
  }, [initialAddress]);

  useEffect(() => {
    if (walletAddress && walletAddress !== lastWallet.current) {
      lastWallet.current = walletAddress;
      setInput(walletAddress);
      setTarget({ kind: "address", value: walletAddress });
    }
  }, [walletAddress]);

  const load = useCallback(async (next: { kind: "address"; value: string } | { kind: "demo" }) => {
    setLoading(true);
    setError(null);
    try {
      const params =
        next.kind === "demo"
          ? "demo=1"
          : `address=${encodeURIComponent(next.value.trim())}`;
      const response = await fetch(`/api/portfolio?${params}`, { cache: "no-store" });
      const body = (await response.json()) as PortfolioResult | { error?: string };
      if (!response.ok) {
        throw new Error(("error" in body && body.error) || "Could not load this wallet.");
      }
      setResult(body as PortfolioResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this wallet.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!target) return;
    void load(target);
  }, [target, load]);

  const locked = result ? Math.max(0, result.totalPaperUsd - result.totalExitUsd) : 0;
  const positions = result
    ? [...result.positions].sort(
        (a, b) =>
          b.paperValueUsd - b.exitValueUsd - (a.paperValueUsd - a.exitValueUsd) ||
          b.paperValueUsd - a.paperValueUsd,
      )
    : [];

  return (
    <div className="space-y-3">
      <section className="rounded-xl border border-line bg-panel p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted">
              Portfolio exit view
            </span>
            <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-muted">
              Read every SPL and Token-2022 balance, then price the largest 8 positions against
              their own sell-side depth. Ranked by value locked on exit.
            </p>
          </div>
          <div className="text-[10px] uppercase tracking-[0.14em] text-muted">
            {result?.source === "demo" ? "sample wallet" : "Helius RPC"}
          </div>
        </div>

        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            if (input.trim().length < 32) {
              setError("Enter a valid Solana wallet address.");
              return;
            }
            setTarget({ kind: "address", value: input.trim() });
          }}
        >
          <div className="relative flex-1">
            <Wallet className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Paste a Solana wallet address"
              spellCheck={false}
              className="h-11 w-full rounded-lg border border-line bg-black/25 pl-9 pr-3 font-mono text-[12px] text-white placeholder:font-sans placeholder:text-muted/70 outline-none transition-colors focus:border-lime/40"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-lime/50 bg-lime px-4 text-sm font-medium text-ink transition-colors hover:bg-lime/90"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Read wallet
          </button>
          <button
            type="button"
            onClick={() => {
              setInput("");
              setTarget({ kind: "demo" });
            }}
            title="Load a sample wallet with demo data"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-line bg-white/[0.03] px-4 text-sm text-white/80 transition-colors hover:bg-white/[0.07]"
          >
            Sample wallet
          </button>
        </form>

        {!walletAddress && !target && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10.5px] text-muted">
            {wallet.available ? (
              <button
                type="button"
                onClick={() => void wallet.connect()}
                disabled={wallet.connecting}
                className="inline-flex items-center gap-1.5 text-lime/90 transition-colors hover:text-lime disabled:opacity-60"
              >
                {wallet.connecting ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Wallet className="h-3 w-3" />
                )}
                Connect a wallet
              </button>
            ) : (
              <span>
                No wallet extension detected. Paste any address above, or{" "}
                <a
                  href="https://phantom.app/download"
                  target="_blank"
                  rel="noreferrer"
                  className="text-lime/80 underline decoration-lime/30 underline-offset-2 transition-colors hover:text-lime"
                >
                  install Phantom
                </a>
                .
              </span>
            )}
            <span className="text-muted/60">Read-only. No signature, no transaction.</span>
          </div>
        )}

        {error && (
          <p className="mt-3 rounded-lg border border-nogo/25 bg-nogo/[0.07] px-3 py-2 text-[11.5px] text-nogo">
            {error}
          </p>
        )}
      </section>

      {loading && !result && (
        <section className="rounded-xl border border-line bg-panel p-5">
          <div className="flex items-center gap-2 text-[12px] text-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            Reading balances and pricing every pool…
          </div>
          <div className="mt-4 space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-white/[0.04]" />
            ))}
          </div>
        </section>
      )}

      {result && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-[1.35fr_1fr_1fr_1fr]">
            <div className="col-span-2 rounded-xl border border-line bg-panel p-4 lg:col-span-1">
              <span className="text-[9.5px] font-medium uppercase tracking-[0.16em] text-muted">
                Value you keep
              </span>
              <div
                className={cn(
                  "display mt-1.5 text-[42px] leading-none",
                  result.totalExitUsd / Math.max(1, result.totalPaperUsd) < 0.95
                    ? "text-caution"
                    : "text-go",
                )}
              >
                {formatPctPoints(
                  result.totalPaperUsd > 0
                    ? (result.totalExitUsd / result.totalPaperUsd) * 100
                    : 0,
                  1,
                )}
              </div>
              <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-nogo/30">
                <div
                  className="h-full rounded-full bg-go"
                  style={{
                    width: `${Math.max(
                      1,
                      Math.min(
                        100,
                        (result.totalExitUsd / Math.max(1, result.totalPaperUsd)) * 100,
                      ),
                    )}%`,
                  }}
                />
              </div>
              <p className="mt-2 text-[10px] text-muted">
                {formatUsd(locked)} locked on the way out
              </p>
            </div>
            <PortfolioStat label="Paper value" value={formatUsd(result.totalPaperUsd)} sub="Before exit" />
            <PortfolioStat label="Exit value" value={formatUsd(result.totalExitUsd)} sub="After depth and fees" />
            <PortfolioStat
              label="Positions"
              value={String(result.positions.length)}
              sub={`priced · ${result.warnings.length} warning${result.warnings.length === 1 ? "" : "s"}`}
            />
          </div>

          <section className="rounded-xl border border-line bg-panel">
            <div className="flex items-center justify-between gap-2 border-b border-line/70 px-5 py-3.5">
              <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted">
                Positions · ranked by locked value
              </span>
              <span className="tnum font-mono text-[10px] text-muted">
                {shortAddress(result.address, 5)}
              </span>
            </div>

            {positions.length === 0 ? (
              <p className="px-5 py-8 text-center text-[12px] text-muted">
                No priced token balances found in this wallet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-[12px]">
                  <thead>
                    <tr className="text-left text-[9.5px] uppercase tracking-[0.14em] text-muted">
                      <th className="px-5 py-2.5 font-medium">Token</th>
                      <th className="py-2.5 text-right font-medium">Paper</th>
                      <th className="py-2.5 text-right font-medium">Exit</th>
                      <th className="py-2.5 text-right font-medium">Locked</th>
                      <th className="py-2.5 text-right font-medium">Time</th>
                      <th className="px-5 py-2.5 text-right font-medium">Verdict</th>
                    </tr>
                  </thead>
                  <tbody>
                    {positions.map((position) => {
                      const positionLocked = Math.max(
                        0,
                        position.paperValueUsd - position.exitValueUsd,
                      );
                      return (
                        <tr
                          key={position.mint}
                          className="border-t border-line/60 transition-colors hover:bg-white/[0.02]"
                        >
                          <td className="px-5 py-3">
                            <button
                              type="button"
                              onClick={() => onInspect(position.mint)}
                              className="group flex items-center gap-2 text-left"
                              title="Open this token in Preflight"
                            >
                              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-black/30 font-mono text-[9px] text-white/60">
                                {position.symbol.slice(0, 2)}
                              </span>
                              <span>
                                <span className="flex items-center gap-1 font-medium text-white/90 group-hover:text-lime">
                                  {position.symbol}
                                  <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                                </span>
                                <span className="block max-w-[180px] truncate text-[10px] text-muted">
                                  {position.name}
                                </span>
                              </span>
                            </button>
                          </td>
                          <td className="tnum py-3 text-right font-mono text-white/75">
                            {formatUsd(position.paperValueUsd)}
                          </td>
                          <td className="tnum py-3 text-right font-mono text-white/75">
                            {formatUsd(position.exitValueUsd)}
                          </td>
                          <td
                            className={cn(
                              "tnum py-3 text-right font-mono",
                              position.exitCost > 0.05
                                ? "text-nogo"
                                : positionLocked > 0
                                  ? "text-caution"
                                  : "text-white/40",
                            )}
                          >
                            {positionLocked > 0 ? `-${formatUsd(positionLocked)}` : "-"}
                          </td>
                          <td className="tnum py-3 text-right font-mono text-white/60">
                            {formatDuration(position.timeMinutes)}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <span
                              className={cn(
                                "text-[10px] font-medium uppercase tracking-[0.12em]",
                                VERDICT_TEXT[position.verdict],
                              )}
                            >
                              {VERDICT_LABEL[position.verdict]}
                            </span>
                            <span className="tnum ml-1.5 font-mono text-[10px] text-muted">
                              {formatPct(position.exitCost)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {result.warnings.length > 0 && (
              <div className="border-t border-line/70 px-5 py-3">
                <ul className="space-y-1 text-[10.5px] text-muted">
                  {result.warnings.map((warning) => (
                    <li key={warning}>· {warning}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function PortfolioStat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "good" | "warn";
}) {
  return (
    <div className="rounded-xl border border-line bg-panel p-4">
      <span className="text-[9.5px] font-medium uppercase tracking-[0.16em] text-muted">
        {label}
      </span>
      <div
        className={cn(
          "tnum mt-2 font-mono text-[20px] leading-none text-white",
          tone === "warn" && "text-caution",
          tone === "good" && "text-go",
        )}
      >
        {value}
      </div>
      {sub && <div className="mt-1.5 text-[10px] text-muted">{sub}</div>}
    </div>
  );
}
