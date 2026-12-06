"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Info,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import type { Pool, PreflightResult, RiskSeverity } from "@/lib/types";
import {
  formatDuration,
  formatNumber,
  formatPct,
  formatPctPoints,
  formatPrice,
  formatUsd,
  shortAddress,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { ExitCurve } from "./exit-curve";

const TONE = {
  go: {
    text: "text-go",
    border: "border-go/25",
    chip: "bg-go/10 text-go border-go/25",
    glow: "rgba(94,230,168,0.10)",
    bar: "bg-go",
  },
  caution: {
    text: "text-caution",
    border: "border-caution/25",
    chip: "bg-caution/10 text-caution border-caution/25",
    glow: "rgba(245,196,81,0.10)",
    bar: "bg-caution",
  },
  "no-go": {
    text: "text-nogo",
    border: "border-nogo/25",
    chip: "bg-nogo/10 text-nogo border-nogo/25",
    glow: "rgba(255,107,107,0.10)",
    bar: "bg-nogo",
  },
} as const;

function label(text: string) {
  return (
    <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted">{text}</span>
  );
}

function severityDot(severity: RiskSeverity) {
  return cn(
    "mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full",
    severity === "bad" && "bg-nogo",
    severity === "warn" && "bg-caution",
    severity === "good" && "bg-go",
    severity === "unknown" && "bg-white/25",
  );
}

function poolsUsedInExit(result: PreflightResult): Pool[] {
  const byAddress = new Map(result.pools.map((pool) => [pool.address, pool]));
  return result.exit.pools
    .map((allocation) => byAddress.get(allocation.address))
    .filter((pool): pool is Pool => Boolean(pool));
}

function shareLabel(share: number): string {
  return share > 0 && share < 0.01 ? "<1%" : formatPct(share, 0);
}

export function PreflightResultView({ result }: { result: PreflightResult }) {
  const tone = TONE[result.verdict];
  const usedPools = poolsUsedInExit(result);
  const totalDepth = usedPools.reduce((sum, p) => sum + p.depthUsd, 0);
  const worst = result.stress.reduce((a, b) => (b.cost > a.cost ? b : a), result.stress[0]);
  const lost = Math.max(0, result.sizeUsd - result.exit.proceedsUsd);
  const overSafe = result.maxSafeSizeUsd > 0 && result.sizeUsd > result.maxSafeSizeUsd;
  const safeMultiple = result.maxSafeSizeUsd > 0 ? result.sizeUsd / result.maxSafeSizeUsd : null;

  const sentence =
    result.verdict === "go"
      ? "This size clears both exit limits at current liquidity."
      : result.verdict === "caution"
        ? "This size is exit-constrained. A smaller position or a slower exit is safer."
        : "This size does not clear the exit limits. The market cannot absorb it at a fair price.";

  const blocking = result.riskFlags.filter((flag) => flag.severity === "bad").length;

  return (
    <div className="space-y-3">
      <section
        className={cn(
          "relative overflow-hidden rounded-xl border bg-panel",
          tone.border,
        )}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 -top-48 h-[420px] w-[420px] rounded-full blur-3xl"
          style={{ background: tone.glow }}
        />
        <div className="relative p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className={cn("h-1.5 w-1.5 rounded-full", tone.bar)} />
              {label("Preflight clearance")}
            </div>
            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9.5px] uppercase tracking-[0.12em]",
                  result.source === "live"
                    ? "border-go/25 bg-go/10 text-go"
                    : "border-caution/25 bg-caution/10 text-caution",
                )}
              >
                <span
                  className={cn(
                    "h-1 w-1 rounded-full",
                    result.source === "live" ? "bg-go" : "bg-caution",
                  )}
                />
                {result.source === "live" ? "live data" : "frozen snapshot"}
              </span>
              <span className="tnum text-[10px] text-muted">
                {result.source === "live"
                  ? new Date(result.dataAsOf).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })
                  : `${new Date(result.dataAsOf).toLocaleDateString([], {
                      day: "numeric",
                      month: "short",
                    })} snapshot`}
              </span>
            </div>
          </div>

          <div className="mt-6 grid gap-7 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
            <div>
              <h2
                className={cn(
                  "display text-[66px] uppercase leading-[0.82] tracking-[-0.015em] sm:text-[92px]",
                  tone.text,
                )}
              >
                {result.verdictLabel}
              </h2>
              <p className="mt-4 max-w-md text-[13px] leading-relaxed text-white/70">{sentence}</p>

              {result.reasons.length > 0 && (
                <ul className="mt-4 space-y-2">
                  {result.reasons.slice(0, 2).map((reason) => (
                    <li key={reason} className="flex gap-2.5 text-[11.5px] leading-snug text-white/60">
                      <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-white/35" />
                      {reason}
                    </li>
                  ))}
                </ul>
              )}

              <Actions result={result} />
            </div>

            <RunwayGauge result={result} overSafe={overSafe} safeMultiple={safeMultiple} />
          </div>

          <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line/70 bg-line/50 sm:grid-cols-4">
            <Metric
              label="Exit cost"
              value={formatPct(result.exit.cost)}
              sub={`${formatUsd(lost)} lost on ${formatUsd(result.sizeUsd, { compact: true })}`}
              tone={result.exit.cost > 0.05 ? "bad" : result.exit.cost > 0.02 ? "warn" : "good"}
            />
            <Metric
              label="Worst window"
              value={formatPct(worst?.cost ?? 0)}
              sub={
                worst && worst.label !== "Current"
                  ? `${worst.label} case`
                  : "Current conditions"
              }
              tone={
                (worst?.cost ?? 0) > 0.05 ? "bad" : (worst?.cost ?? 0) > 0.02 ? "warn" : "good"
              }
            />
            <Metric
              label="Time to exit"
              value={formatDuration(result.exit.timeMinutes)}
              sub={`At ${formatPct(result.participation, 0)} of hourly volume`}
              tone={
                result.exit.timeMinutes > 7 * 24 * 60
                  ? "bad"
                  : result.exit.timeMinutes > 24 * 60
                    ? "warn"
                    : "good"
              }
            />
            <Metric
              label="Sell-side depth"
              value={formatUsd(totalDepth, { compact: true })}
              sub={`${usedPools.length} pool${usedPools.length === 1 ? "" : "s"} · ${formatUsd(
                result.exit.hourlyVolumeUsd,
                { compact: true },
              )}/h`}
            />
          </div>

          <div className="mt-4 flex flex-col gap-2 border-t border-line/60 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <CheckRow ok={result.exit.cost <= 0.02} text="Cost under 2%" />
              <CheckRow ok={result.exit.timeMinutes <= 24 * 60} text="Exit under 24h" />
              <CheckRow ok={blocking === 0} text={blocking === 0 ? "No hard flags" : `${blocking} hard flag${blocking === 1 ? "" : "s"}`} />
            </div>
            <p className="text-[10px] text-muted/80">
              The worst triggered check sets the verdict. Nothing is scored or inferred.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-line bg-panel p-5">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            {label("Exit cost curve")}
            <p className="mt-1 text-[12px] text-muted">
              What the same sale costs at different sizes, against current pool depth.
            </p>
          </div>
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-muted">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5",
                tone.chip,
              )}
            >
              {result.verdict === "go" ? (
                <ShieldCheck className="h-3 w-3" />
              ) : result.verdict === "caution" ? (
                <TriangleAlert className="h-3 w-3" />
              ) : (
                <ShieldAlert className="h-3 w-3" />
              )}
              {result.confidence} confidence
            </span>
          </div>
        </div>
        <ExitCurve
          pools={usedPools}
          sizeUsd={result.sizeUsd}
          maxSafeUsd={result.maxSafeSizeUsd}
          verdict={result.verdict}
        />
      </section>

      <div className="grid gap-3 lg:grid-cols-[1.55fr_1fr]">
        <div className="min-w-0 space-y-3">
          <PoolsTable pools={usedPools} sizeUsd={result.sizeUsd} exit={result.exit} />
        </div>
        <RiskList result={result} />
      </div>

      <ModelCheck result={result} />

      <MathDrawer result={result} />

      <section className="rounded-xl border border-line bg-panel/60 p-5">
        <div className="flex items-center gap-2">
          <Info className="h-3.5 w-3.5 text-muted" />
          {label("Assumptions and limits")}
        </div>
        <ul className="mt-2.5 grid gap-1.5 text-[11.5px] leading-relaxed text-muted sm:grid-cols-2">
          {result.warnings.map((warning) => (
            <li key={warning} className="flex gap-2">
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-white/25" />
              {warning}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Metric({
  label: metricLabel,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "good" | "warn" | "bad";
}) {
  return (
    <div className="min-w-0 bg-ink/45 px-4 py-3.5">
      <div className="text-[9px] font-medium uppercase tracking-[0.16em] text-muted">
        {metricLabel}
      </div>
      <div
        className={cn(
          "tnum mt-1.5 font-mono text-[21px] leading-none tracking-tight text-white",
          tone === "bad" && "text-nogo",
          tone === "warn" && "text-caution",
          tone === "good" && "text-go",
        )}
      >
        {value}
      </div>
      <div className="mt-1 truncate text-[10px] text-muted">{sub}</div>
    </div>
  );
}

function CheckRow({ ok, text }: { ok: boolean; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[10.5px] text-muted">
      <span
        className={cn(
          "flex h-4 w-4 items-center justify-center rounded-full border",
          ok ? "border-go/30 bg-go/10 text-go" : "border-nogo/30 bg-nogo/10 text-nogo",
        )}
      >
        {ok ? <CheckIcon /> : <XIcon />}
      </span>
      {text}
    </span>
  );
}

function CheckIcon() {
  return (
    <svg width="9" height="9" viewBox="0 0 9 9" fill="none" aria-hidden>
      <path d="M1.5 4.6 3.5 6.5 7.5 2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="8" height="8" viewBox="0 0 8 8" fill="none" aria-hidden>
      <path d="M1.5 1.5 6.5 6.5M6.5 1.5 1.5 6.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function RunwayGauge({
  result,
  overSafe,
  safeMultiple,
}: {
  result: PreflightResult;
  overSafe: boolean;
  safeMultiple: number | null;
}) {
  const { sizeUsd, maxSafeSizeUsd, verdict } = result;
  const scaleMax = Math.max(sizeUsd * 1.3, maxSafeSizeUsd * 2.1, 1_000);
  const safePct = Math.min(100, (maxSafeSizeUsd / scaleMax) * 100);
  const sizePct = Math.min(100, (sizeUsd / scaleMax) * 100);
  const markerColor =
    verdict === "go" ? "#63e6ae" : verdict === "caution" ? "#f3c969" : "#ff716f";
  const headroom = maxSafeSizeUsd > 0 && !overSafe ? maxSafeSizeUsd / Math.max(1, sizeUsd) : null;

  return (
    <div className="rounded-lg border border-line/70 bg-ink/45 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[9px] font-medium uppercase tracking-[0.16em] text-muted">
            Max safe exit
          </div>
          <div className="tnum mt-1 font-mono text-[26px] leading-none text-lime">
            {maxSafeSizeUsd > 0 ? formatUsd(maxSafeSizeUsd) : "none"}
          </div>
        </div>
        <span
          className={cn(
            "rounded-full border px-2 py-0.5 text-[9px] uppercase tracking-[0.1em]",
            overSafe
              ? "border-nogo/25 bg-nogo/10 text-nogo"
              : "border-go/25 bg-go/10 text-go",
          )}
        >
          {maxSafeSizeUsd <= 0 ? "blocked" : overSafe ? "over limit" : "inside"}
        </span>
      </div>

      <div className="relative mt-5 h-2.5 rounded-full bg-white/[0.055]">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-go/35 via-go/25 to-go/10"
          style={{ width: `${Math.max(1, safePct)}%` }}
        />
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-transparent via-white/[0.03] to-white/[0.08]"
          style={{ width: `${Math.max(1, sizePct)}%` }}
        />
        <span
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink"
          style={{
            left: `${Math.max(2, sizePct)}%`,
            background: markerColor,
            boxShadow: `0 0 0 1px ${markerColor}, 0 0 18px ${markerColor}66`,
          }}
        />
        {maxSafeSizeUsd > 0 && (
          <span
            className="absolute top-1/2 h-3 w-px -translate-x-1/2 -translate-y-1/2 bg-lime/80"
            style={{ left: `${safePct}%` }}
          />
        )}
      </div>

      <div className="mt-2 flex items-baseline justify-between text-[9px] text-muted/80">
        <span>$0</span>
        <span className="text-lime/80">safe limit</span>
        <span>{formatUsd(scaleMax, { compact: true })}</span>
      </div>

      <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-line/60 pt-3">
        <span className="text-[10px] uppercase tracking-[0.14em] text-muted">Your size</span>
        <span className="tnum font-mono text-[13px] text-white">{formatUsd(sizeUsd)}</span>
      </div>
      <p className="mt-1.5 text-[10.5px] leading-relaxed text-muted">
        {maxSafeSizeUsd <= 0
          ? "No size clears a 2% exit cost within 24 hours."
          : overSafe
            ? `${safeMultiple!.toFixed(1)}x the safe limit. Cut size to clear the checks.`
            : `${headroom!.toFixed(1)}x headroom before the limit.`}
      </p>
    </div>
  );
}

function Actions({ result }: { result: PreflightResult }) {
  const [copied, setCopied] = useState<string | null>(null);
  const tokenAmount =
    result.token.priceUsd > 0 ? result.sizeUsd / result.token.priceUsd : 0;

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied(null);
    }
  };

  return (
    <div className="relative mt-5 flex flex-wrap items-center gap-2 border-t border-line/70 pt-4">
      <button
        type="button"
        onClick={() => copy(String(Math.round(result.maxSafeSizeUsd)), "safe")}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white/[0.03] px-2.5 text-[11px] text-white/80 transition-colors hover:bg-white/[0.07]"
      >
        {copied === "safe" ? <Check className="h-3 w-3 text-go" /> : <Copy className="h-3 w-3" />}
        {copied === "safe" ? "Copied" : "Copy max safe"}
      </button>
      <button
        type="button"
        onClick={() => copy(formatNumber(tokenAmount, 0), "amount")}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white/[0.03] px-2.5 text-[11px] text-white/80 transition-colors hover:bg-white/[0.07]"
      >
        {copied === "amount" ? <Check className="h-3 w-3 text-go" /> : <Copy className="h-3 w-3" />}
        {copied === "amount"
          ? "Copied"
          : `${formatNumber(tokenAmount, 0)} ${result.token.symbol}`}
      </button>
      <a
        href={`https://jup.ag/swap/${result.token.address}-USDC`}
        target="_blank"
        rel="noreferrer"
        className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-lg border border-lime/25 bg-lime/10 px-2.5 text-[11px] text-lime transition-colors hover:bg-lime/15"
      >
        Open in Jupiter
        <ArrowUpRight className="h-3 w-3" />
      </a>
    </div>
  );
}

function PoolsTable({
  pools,
  sizeUsd,
  exit,
}: {
  pools: Pool[];
  sizeUsd: number;
  exit: PreflightResult["exit"];
}) {
  return (
    <section className="rounded-xl border border-line bg-panel p-5">
      <div className="flex items-end justify-between gap-2">
        <div>
          {label("Where the size goes")}
          <p className="mt-1 text-[12px] text-muted">
            Allocation is proportional to sell-side depth, which equalises impact across pools.
          </p>
        </div>
        <span className="tnum hidden text-[10px] text-muted sm:block">
          {formatUsd(sizeUsd)} total
        </span>
      </div>

      {pools.length === 0 ? (
        <div className="mt-5 rounded-lg border border-nogo/20 bg-nogo/[0.06] p-4 text-[12px] text-nogo/90">
          No pool routes to SOL, USDC or USDT. There is no direct cash exit to size.
        </div>
      ) : (
        <>
          <div className="mt-4">
            <div className="flex h-2.5 overflow-hidden rounded-full bg-white/[0.05]">
              {pools.map((pool, index) => {
                const alloc = exit.pools.find((p) => p.address === pool.address);
                const share = alloc && sizeUsd > 0 ? alloc.sizeUsd / sizeUsd : 0;
                return (
                  <span
                    key={pool.address}
                    title={`${pool.name} · ${shareLabel(share)}`}
                    style={{
                      width: `${Math.max(1.5, share * 100)}%`,
                      background: index % 2 === 0 ? "#c9f45a" : "#8fae3f",
                      opacity: 1 - Math.min(0.45, index * 0.06),
                    }}
                  />
                );
              })}
            </div>
            <div className="mt-1.5 flex items-baseline justify-between text-[9px] uppercase tracking-[0.12em] text-muted/80">
              <span>Allocation by sell-side depth</span>
              <span className="tnum font-mono normal-case tracking-normal">
                {formatUsd(sizeUsd)} total
              </span>
            </div>
          </div>
          <div className="mt-4 space-y-3 sm:hidden">
          {pools.map((pool) => {
            const alloc = exit.pools.find((p) => p.address === pool.address);
            const share = alloc && sizeUsd > 0 ? alloc.sizeUsd / sizeUsd : 0;
            return (
              <div key={pool.address} className="rounded-xl border border-line/60 p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-[12px] font-medium text-white/90">
                      {pool.name}
                    </div>
                    <div className="mt-0.5 text-[10px] text-muted">
                      <span className="uppercase tracking-wide">{pool.dex}</span>
                      <span className="mx-1 text-white/15">/</span>
                      <span className="font-mono">{formatUsd(pool.depthUsd, { compact: true })} depth</span>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "tnum shrink-0 font-mono text-[12px]",
                      (alloc?.cost ?? 0) > 0.05
                        ? "text-nogo"
                        : (alloc?.cost ?? 0) > 0.02
                          ? "text-caution"
                          : "text-white/75",
                    )}
                  >
                    {formatPct(alloc?.cost ?? 0)}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className="h-full rounded-full bg-lime/70"
                      style={{ width: `${Math.max(2, share * 100)}%` }}
                    />
                  </div>
                  <span className="tnum text-[10px] text-muted">
                    {shareLabel(share)} of size
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[520px] border-collapse text-[12px]">
            <thead>
              <tr className="text-left text-[9.5px] uppercase tracking-[0.14em] text-muted">
                <th className="pb-2 font-medium">Pool</th>
                <th className="pb-2 text-right font-medium">Depth</th>
                <th className="pb-2 pl-3 font-medium">Allocation</th>
                <th className="pb-2 text-right font-medium">Impact</th>
                <th className="pb-2 text-right font-medium">Cost</th>
              </tr>
            </thead>
            <tbody>
              {pools.map((pool) => {
                const alloc = exit.pools.find((p) => p.address === pool.address);
                const share = alloc && sizeUsd > 0 ? alloc.sizeUsd / sizeUsd : 0;
                return (
                  <tr key={pool.address} className="border-t border-line/60">
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-white/90">{pool.name}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted">
                        <span className="uppercase tracking-wide">{pool.dex}</span>
                        <span className="text-white/15">/</span>
                        <span className="font-mono">{shortAddress(pool.address, 4)}</span>
                      </div>
                    </td>
                    <td className="tnum py-2.5 text-right font-mono text-white/75">
                      {formatUsd(pool.depthUsd, { compact: true })}
                    </td>
                    <td className="py-2.5 pl-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1 w-16 overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className="h-full rounded-full bg-lime/70"
                            style={{ width: `${Math.max(2, share * 100)}%` }}
                          />
                        </div>
                        <span className="tnum text-[10px] text-muted">
                          {shareLabel(share)}
                        </span>
                      </div>
                    </td>
                    <td className="tnum py-2.5 text-right font-mono text-white/75">
                      {formatPct(alloc?.impact ?? 0)}
                    </td>
                    <td
                      className={cn(
                        "tnum py-2.5 text-right font-mono",
                        (alloc?.cost ?? 0) > 0.05
                          ? "text-nogo"
                          : (alloc?.cost ?? 0) > 0.02
                            ? "text-caution"
                            : "text-white/75",
                      )}
                    >
                      {formatPct(alloc?.cost ?? 0)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}

      {pools.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line/60 pt-3 text-[10.5px] text-muted">
          <span>
            Allocated {formatUsd(sizeUsd)} across {pools.length} pool
            {pools.length === 1 ? "" : "s"}
          </span>
          <span className="text-white/15">/</span>
          <span>Weighted impact {formatPct(exit.impact)}</span>
          <span className="text-white/15">/</span>
          <span>Blended fee {formatPct(exit.fee)}</span>
        </div>
      )}
    </section>
  );
}

function RiskList({ result }: { result: PreflightResult }) {
  const bad = result.riskFlags.filter((flag) => flag.severity === "bad").length;
  const warn = result.riskFlags.filter((flag) => flag.severity === "warn").length;

  return (
    <section className="rounded-xl border border-line bg-panel p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          {label("Risk flags")}
          <p className="mt-1 text-[12px] text-muted">
            Token and pool facts from CoinGecko. A hard flag blocks the verdict. A warning does not.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {bad > 0 && (
            <span className="rounded-full border border-nogo/25 bg-nogo/10 px-2 py-0.5 font-mono text-[9px] text-nogo">
              {bad} blocking
            </span>
          )}
          {warn > 0 && (
            <span className="rounded-full border border-caution/25 bg-caution/10 px-2 py-0.5 font-mono text-[9px] text-caution">
              {warn} warning
            </span>
          )}
          {bad === 0 && warn === 0 && (
            <span className="rounded-full border border-go/25 bg-go/10 px-2 py-0.5 font-mono text-[9px] text-go">
              no blocking
            </span>
          )}
        </div>
      </div>
      <ul className="mt-3 divide-y divide-line/60">
        {result.riskFlags.slice(0, 10).map((flag) => (
          <li key={flag.key} className="flex items-start gap-2.5 py-2.5" title={flag.detail}>
            <span className={severityDot(flag.severity)} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12px] text-white/75">{flag.label}</span>
                <span
                  className={cn(
                    "tnum shrink-0 font-mono text-[11px]",
                    flag.severity === "bad" && "text-nogo",
                    flag.severity === "warn" && "text-caution",
                    flag.severity === "good" && "text-go",
                    flag.severity === "unknown" && "text-muted",
                  )}
                >
                  {flag.value}
                </span>
              </div>
              {flag.detail && (
                <p className="mt-0.5 text-[10.5px] leading-snug text-muted/80">{flag.detail}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ModelCheck({ result }: { result: PreflightResult }) {
  const { validation, reconciliation } = result;

  return (
    <section className="grid gap-3 rounded-xl border border-line bg-panel p-5 lg:grid-cols-2">
      <div>
        <div className="flex items-center justify-between gap-2">
          {label("Model vs live Jupiter route")}
          {validation && (
            <span className="tnum text-[10px] text-muted">{validation.sampleSize} quotes</span>
          )}
        </div>
        {validation ? (
          <>
            <div className="mt-3 flex items-baseline gap-3">
              <span className="tnum font-mono text-[28px] leading-none text-white">
                {validation.medianErrorPp.toFixed(1)}
                <span className="ml-1 text-xs text-muted">pp</span>
              </span>
              <span className="text-[11px] leading-snug text-muted">
                median gap between the model and an executable quote
                <br />
                max {validation.maxErrorPp.toFixed(1)} pp
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
              {validation.points.map((point) => (
                <div key={point.sizeUsd} className="rounded-lg border border-line/70 bg-black/20 p-2">
                  <div className="tnum font-mono text-[10px] text-muted">
                    {formatUsd(point.sizeUsd, { compact: true })}
                  </div>
                  <div className="tnum mt-1 flex items-baseline justify-between font-mono">
                    <span className="text-white/60">{formatPct(point.modelCost, 1)}</span>
                    <span className="text-lime">{formatPct(point.actualCost, 1)}</span>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10.5px] text-muted">
              <span className="text-white/55">model</span> ·{" "}
              <span className="text-lime">executable</span>
            </p>
          </>
        ) : (
          <p className="mt-3 text-[12px] leading-relaxed text-muted">
            Live route validation was unavailable. The model above is the only estimate for this
            token. That is common on very new or very thin mints.
          </p>
        )}
      </div>

      <div className="border-t border-line/70 pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
        <div className="flex items-center justify-between gap-2">
          {label("Price reconciliation")}
          {reconciliation && reconciliation.deviationBps != null && (
            <span
              className={cn(
                "tnum font-mono text-[10px]",
                Math.abs(reconciliation.deviationBps) > 100 ? "text-caution" : "text-go",
              )}
            >
              {reconciliation.deviationBps > 0 ? "+" : ""}
              {reconciliation.deviationBps.toFixed(0)} bps
            </span>
          )}
        </div>
        {reconciliation ? (
          <>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-line/70 bg-black/20 p-2.5">
                <div className="text-[9.5px] uppercase tracking-[0.12em] text-muted">CoinGecko</div>
                <div className="tnum mt-1 font-mono text-sm text-white">
                  {formatPrice(reconciliation.cgPriceUsd)}
                </div>
              </div>
              <div className="rounded-lg border border-line/70 bg-black/20 p-2.5">
                <div className="text-[9.5px] uppercase tracking-[0.12em] text-muted">Jupiter</div>
                <div className="tnum mt-1 font-mono text-sm text-white">
                  {reconciliation.jupiterPriceUsd != null
                    ? formatPrice(reconciliation.jupiterPriceUsd)
                    : "-"}
                </div>
              </div>
            </div>
            <p className="mt-2.5 text-[11px] leading-relaxed text-muted">{reconciliation.note}</p>
          </>
        ) : (
          <p className="mt-3 text-[12px] leading-relaxed text-muted">
            No live route was available to cross-check the CoinGecko spot price.
          </p>
        )}
      </div>
    </section>
  );
}

function MathDrawer({ result }: { result: PreflightResult }) {
  const usedPools = poolsUsedInExit(result);
  const totalDepth = usedPools.reduce((sum, p) => sum + p.depthUsd, 0);
  const weightedFee =
    usedPools.reduce((sum, p) => sum + (p.feePct ?? 0) / 100, 0) / Math.max(1, usedPools.length);

  return (
    <details className="group rounded-xl border border-line bg-panel">
      <summary className="flex items-center justify-between gap-3 px-5 py-4">
        <span className="flex items-center gap-2">
          <ChevronDown className="h-4 w-4 text-muted transition-transform group-open:rotate-180" />
          <span className="text-[12px] font-medium text-white/80">Show the math</span>
          <span className="hidden text-[11px] text-muted sm:inline">
            every input, no hidden score
          </span>
        </span>
        <span className="tnum font-mono text-[11px] text-muted">
          {formatUsd(result.sizeUsd)} · {formatPct(result.exit.cost)}
        </span>
      </summary>

      <div className="border-t border-line/70 px-5 py-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <div className="text-[10px] uppercase tracking-[0.16em] text-muted">Inputs</div>
            <dl className="mt-2 space-y-1.5 text-[12px]">
              <Row k="Sell-side depth D" v={formatUsd(totalDepth)} />
              <Row k="Hourly volume V" v={`${formatUsd(result.exit.hourlyVolumeUsd)}/h`} />
              <Row k="Participation p" v={formatPct(result.participation, 0)} />
              <Row k="Avg. pool fee" v={formatPctPoints(weightedFee * 100, 2)} />
              <Row k="Pools" v={String(usedPools.length)} />
              <Row k="Your size S" v={formatUsd(result.sizeUsd)} />
            </dl>
          </div>

          <div>
            <div className="text-[10px] uppercase tracking-[0.16em] text-muted">Formulas</div>
            <div className="mt-2 space-y-2 font-mono text-[11px] leading-relaxed text-white/70">
              <Formula f="impact(S) = S / (D + S)" note="constant-product average impact" />
              <Formula
                f="cost(S) = 1 - (1 - impact) × (1 - fee)"
                note="fee compounds on the post-impact amount"
              />
              <Formula
                f="time(S) = S / (p × V)"
                note="hours to sell at p of hourly volume"
              />
              <Formula
                f="maxSafe = max S where cost ≤ 2% and time ≤ 24h"
                note="solved by bisection over the same model"
              />
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <div className="rounded-lg border border-line/70 bg-black/20 p-2.5">
            <div className="text-[9.5px] uppercase tracking-[0.12em] text-muted">Impact</div>
            <div className="tnum mt-1 font-mono text-sm text-white">
              {formatPct(result.exit.impact, 2)}
            </div>
          </div>
          <div className="rounded-lg border border-line/70 bg-black/20 p-2.5">
            <div className="text-[9.5px] uppercase tracking-[0.12em] text-muted">Fees</div>
            <div className="tnum mt-1 font-mono text-sm text-white">
              {formatPct(result.exit.fee, 2)}
            </div>
          </div>
          <div className="rounded-lg border border-line/70 bg-black/20 p-2.5">
            <div className="text-[9.5px] uppercase tracking-[0.12em] text-muted">Proceeds</div>
            <div className="tnum mt-1 font-mono text-sm text-white">
              {formatUsd(result.exit.proceedsUsd)}
            </div>
          </div>
        </div>

        <p className="mt-3 text-[10.5px] leading-relaxed text-muted">
          The model splits size across pools in proportion to sell-side depth, which equalises
          marginal impact. It does not model concentrated-liquidity ranges, CEX books, or the price
          moving while you sell. The Jupiter check above measures that gap on live quotes.
        </p>
      </div>
    </details>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line/50 pb-1.5">
      <dt className="text-muted">{k}</dt>
      <dd className="tnum font-mono text-white/80">{v}</dd>
    </div>
  );
}

function Formula({ f, note }: { f: string; note: string }) {
  return (
    <div>
      <div className="text-white/85">{f}</div>
      <div className="text-[10px] text-muted">{note}</div>
    </div>
  );
}
