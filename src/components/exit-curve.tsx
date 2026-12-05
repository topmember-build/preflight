"use client";

import { useMemo } from "react";
import type { Pool, Verdict } from "@/lib/types";
import { buildExitCurve } from "@/lib/model/exit";
import { formatPct, formatUsd } from "@/lib/format";

type Layout = {
  w: number;
  h: number;
  pad: { left: number; right: number; top: number; bottom: number };
  font: number;
  labelFont: number;
  compact: boolean;
};

const DESKTOP: Layout = {
  w: 760,
  h: 236,
  pad: { left: 52, right: 18, top: 18, bottom: 30 },
  font: 10,
  labelFont: 9,
  compact: false,
};

// The same curve on a narrow screen needs a taller box and larger type in
// viewBox units, otherwise a scaled-down 760px chart turns its labels to dust.
const MOBILE: Layout = {
  w: 360,
  h: 208,
  pad: { left: 40, right: 12, top: 16, bottom: 26 },
  font: 10,
  labelFont: 10,
  compact: true,
};

function niceCeil(value: number): number {
  const steps = [0.06, 0.08, 0.1, 0.12, 0.15, 0.2, 0.3, 0.5, 0.75, 1];
  return steps.find((step) => step >= value) ?? 1;
}

type CurvePoint = { sizeUsd: number; cost: number };

function CurveSvg({
  layout,
  curve,
  upper,
  yMax,
  sizeUsd,
  sizeCost,
  maxSafeUsd,
  safeCost,
  verdictColor,
  showSafe,
}: {
  layout: Layout;
  curve: CurvePoint[];
  upper: number;
  yMax: number;
  sizeUsd: number;
  sizeCost: CurvePoint;
  maxSafeUsd: number;
  safeCost: CurvePoint;
  verdictColor: string;
  showSafe: boolean;
}) {
  const { w: W, h: H, pad: PAD, font, labelFont, compact } = layout;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const x = (size: number) => PAD.left + (Math.min(size, upper) / upper) * plotW;
  const y = (cost: number) => H - PAD.bottom - (Math.min(cost, yMax) / yMax) * plotH;

  const line = curve
    .map((p, i) => `${i === 0 ? "M" : "L"}${x(p.sizeUsd).toFixed(2)},${y(p.cost).toFixed(2)}`)
    .join(" ");
  const area = `${line} L${x(upper).toFixed(2)},${y(0)} L${x(0)},${y(0)} Z`;

  const sizeX = x(sizeUsd);
  const safeX = maxSafeUsd > 0 ? x(maxSafeUsd) : null;

  const yTicks = compact ? [0, yMax] : [0, yMax / 2, yMax];
  const xTicks = compact ? [0, upper] : [0, upper / 2, upper];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      role="img"
      aria-label={`Exit cost curve. Selling ${formatUsd(sizeUsd)} costs ${formatPct(sizeCost.cost)}.`}
    >
      <defs>
        <linearGradient id={`curveFill-${compact ? "m" : "d"}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d7fa6b" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#d7fa6b" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* safe zone */}
      <rect
        x={PAD.left}
        y={y(0.02)}
        width={plotW}
        height={Math.max(0, y(0) - y(0.02))}
        fill="#d7fa6b"
        opacity="0.035"
      />

      {yTicks.map((tick) => (
        <g key={`y-${tick}`}>
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={y(tick)}
            y2={y(tick)}
            stroke="#ffffff"
            strokeOpacity={tick === 0 ? 0.12 : 0.05}
            strokeDasharray={tick === 0 ? undefined : "3 5"}
          />
          <text
            x={PAD.left - 8}
            y={y(tick) + 3.5}
            textAnchor="end"
            fontSize={font}
            fill="#6b7688"
            fontFamily="var(--font-geist-mono)"
          >
            {formatPct(tick, tick < 0.1 ? 1 : 0)}
          </text>
        </g>
      ))}

      {xTicks.map((tick) => (
        <text
          key={`x-${tick}`}
          x={x(tick)}
          y={H - 9}
          textAnchor={tick === 0 ? "start" : tick === upper ? "end" : "middle"}
          fontSize={font}
          fill="#6b7688"
          fontFamily="var(--font-geist-mono)"
        >
          {formatUsd(tick, { compact: true })}
        </text>
      ))}

      <line
        x1={PAD.left}
        x2={W - PAD.right}
        y1={y(0.02)}
        y2={y(0.02)}
        stroke="#d7fa6b"
        strokeOpacity="0.45"
        strokeDasharray="4 4"
      />
      <text
        x={W - PAD.right}
        y={y(0.02) - 5}
        textAnchor="end"
        fontSize={labelFont}
        fill="#d7fa6b"
        fillOpacity="0.75"
        letterSpacing={compact ? "0.6" : "1.2"}
        fontFamily="var(--font-geist-mono)"
      >
        {compact ? "2% LIMIT" : "2% SAFE LIMIT"}
      </text>

      {yMax >= 0.05 && (
        <>
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={y(0.05)}
            y2={y(0.05)}
            stroke="#ff716f"
            strokeOpacity="0.28"
            strokeDasharray="2 5"
          />
          <text
            x={PAD.left + 6}
            y={y(0.05) - 5}
            fontSize={labelFont}
            fill="#ff716f"
            fillOpacity="0.7"
            letterSpacing={compact ? "0.6" : "1.2"}
            fontFamily="var(--font-geist-mono)"
          >
            {compact ? "5% LIMIT" : "5% HARD LIMIT"}
          </text>
        </>
      )}

      <path d={area} fill={`url(#curveFill-${compact ? "m" : "d"})`} />
      <path d={line} fill="none" stroke="#dbe4f0" strokeWidth={compact ? 2 : 1.75} strokeLinejoin="round" />

      {showSafe && safeX != null && (
        <g>
          <line
            x1={safeX}
            x2={safeX}
            y1={PAD.top}
            y2={H - PAD.bottom}
            stroke="#d7fa6b"
            strokeOpacity="0.5"
            strokeDasharray="2 4"
          />
          <circle cx={safeX} cy={y(safeCost.cost)} r="3.5" fill="#d7fa6b" />
          <text
            x={Math.min(safeX + 6, W - PAD.right - 60)}
            y={PAD.top + 9}
            fontSize={labelFont}
            fill="#d7fa6b"
            letterSpacing={compact ? "0.6" : "1"}
            fontFamily="var(--font-geist-mono)"
          >
            MAX SAFE
          </text>
        </g>
      )}

      <g>
        <line
          x1={sizeX}
          x2={sizeX}
          y1={PAD.top}
          y2={H - PAD.bottom}
          stroke={verdictColor}
          strokeOpacity="0.55"
        />
        <circle cx={sizeX} cy={y(sizeCost.cost)} r="4.5" fill={verdictColor} />
        <circle cx={sizeX} cy={y(sizeCost.cost)} r="8" fill={verdictColor} fillOpacity="0.18" />
        <text
          x={Math.max(PAD.left + 4, Math.min(sizeX + 7, W - PAD.right - 58))}
          y={H - PAD.bottom - 7}
          fontSize={labelFont}
          fill={verdictColor}
          letterSpacing={compact ? "0.6" : "1"}
          fontFamily="var(--font-geist-mono)"
        >
          YOUR SIZE
        </text>
      </g>
    </svg>
  );
}

export function ExitCurve({
  pools,
  sizeUsd,
  maxSafeUsd,
  verdict,
}: {
  pools: Pool[];
  sizeUsd: number;
  maxSafeUsd: number;
  verdict: Verdict;
}) {
  const upper = Math.max(1_000, sizeUsd * 1.25, maxSafeUsd * 2.2);
  const curve = useMemo(() => buildExitCurve(pools, upper, 56), [pools, upper]);

  const peak = Math.max(0.02, ...curve.map((p) => p.cost));
  const yMax = niceCeil(peak * 1.12);

  const nearest = (target: number) =>
    curve.reduce(
      (best, p) => (Math.abs(p.sizeUsd - target) < Math.abs(best.sizeUsd - target) ? p : best),
      curve[0],
    );

  const sizeCost = nearest(sizeUsd);
  const safeCost = nearest(maxSafeUsd);

  const verdictColor =
    verdict === "go" ? "#63e6ae" : verdict === "caution" ? "#f3c969" : "#ff716f";

  const shared = {
    curve,
    upper,
    yMax,
    sizeUsd,
    sizeCost,
    maxSafeUsd,
    safeCost,
    verdictColor,
    showSafe: true,
  };

  return (
    <div>
      <div className="hidden sm:block">
        <CurveSvg layout={DESKTOP} {...shared} />
      </div>
      <div className="sm:hidden">
        <CurveSvg layout={MOBILE} {...shared} />
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-white/70" />
          Exit cost as size grows
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-lime" />
          Max safe size
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: verdictColor }} />
          Your position
        </span>
      </div>
    </div>
  );
}
