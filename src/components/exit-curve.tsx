"use client";

import { useMemo } from "react";
import type { Pool, Verdict } from "@/lib/types";
import { buildExitCurve } from "@/lib/model/exit";
import { formatPct, formatUsd } from "@/lib/format";

const W = 760;
const H = 236;
const PAD = { left: 52, right: 18, top: 18, bottom: 30 };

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
  const yMax = Math.min(1, peak * 1.12);
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const x = (size: number) => PAD.left + (Math.min(size, upper) / upper) * plotW;
  const y = (cost: number) => H - PAD.bottom - (Math.min(cost, yMax) / yMax) * plotH;

  const line = curve.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.sizeUsd).toFixed(2)},${y(p.cost).toFixed(2)}`).join(" ");
  const area = `${line} L${x(upper).toFixed(2)},${y(0)} L${x(0)},${y(0)} Z`;

  const sizeX = x(sizeUsd);
  const safeX = maxSafeUsd > 0 ? x(maxSafeUsd) : null;
  const sizeCost = curve.reduce(
    (best, p) => (Math.abs(p.sizeUsd - sizeUsd) < Math.abs(best.sizeUsd - sizeUsd) ? p : best),
    curve[0],
  );
  const safeCost = curve.reduce(
    (best, p) => (Math.abs(p.sizeUsd - maxSafeUsd) < Math.abs(best.sizeUsd - maxSafeUsd) ? p : best),
    curve[0],
  );

  const verdictColor =
    verdict === "go" ? "#5ee6a8" : verdict === "caution" ? "#f5c451" : "#ff6b6b";

  const yTicks = [0, yMax / 2, yMax];
  const xTicks = [0, upper / 2, upper];

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`Exit cost curve. Selling ${formatUsd(sizeUsd)} costs ${formatPct(sizeCost.cost)}.`}
      >
        <defs>
          <linearGradient id="curveFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#c9f45a" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#c9f45a" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* safe zone */}
        <rect
          x={PAD.left}
          y={y(0.02)}
          width={plotW}
          height={Math.max(0, y(0) - y(0.02))}
          fill="#c9f45a"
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
              x={PAD.left - 10}
              y={y(tick) + 3.5}
              textAnchor="end"
              fontSize="10"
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
            fontSize="10"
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
          stroke="#c9f45a"
          strokeOpacity="0.45"
          strokeDasharray="4 4"
        />
        <text
          x={W - PAD.right}
          y={y(0.02) - 5}
          textAnchor="end"
          fontSize="9"
          fill="#c9f45a"
          fillOpacity="0.75"
          letterSpacing="1.2"
          fontFamily="var(--font-geist-mono)"
        >
          2% EXIT COST
        </text>

        <path d={area} fill="url(#curveFill)" />
        <path d={line} fill="none" stroke="#dbe4f0" strokeWidth="1.75" strokeLinejoin="round" />

        {safeX != null && (
          <g>
            <line
              x1={safeX}
              x2={safeX}
              y1={PAD.top}
              y2={H - PAD.bottom}
              stroke="#c9f45a"
              strokeOpacity="0.5"
              strokeDasharray="2 4"
            />
            <circle cx={safeX} cy={y(safeCost.cost)} r="3.5" fill="#c9f45a" />
            <text
              x={Math.min(safeX + 6, W - PAD.right - 60)}
              y={PAD.top + 9}
              fontSize="9"
              fill="#c9f45a"
              letterSpacing="1"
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
            x={Math.max(PAD.left + 4, Math.min(sizeX + 7, W - PAD.right - 70))}
            y={H - PAD.bottom - 7}
            fontSize="9"
            fill={verdictColor}
            letterSpacing="1"
            fontFamily="var(--font-geist-mono)"
          >
            YOUR SIZE
          </text>
        </g>
      </svg>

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
