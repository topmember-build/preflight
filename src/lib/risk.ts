import type { Confidence, Pool, RiskFlag, TokenMeta, ValidationResult } from "./types";

type LiquidityEvent = { kind: "add" | "remove"; volumeUsd: number; timestamp: string };
type VolumeTrend = { last24hUsd: number; prior6dAvgUsd: number; changePct: number };

function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

export function buildRiskFlags({
  token,
  pools,
  liquidityEvents,
  volumeTrend,
  validation,
}: {
  token: TokenMeta;
  pools: Pool[];
  liquidityEvents: LiquidityEvent[];
  volumeTrend: VolumeTrend | null;
  validation?: ValidationResult | null;
}): RiskFlag[] {
  const flags: RiskFlag[] = [];
  const totalReserve = sum(pools.map((p) => p.reserveUsd));
  const topPool = pools[0];

  // Liquidity additions vs removals. Only available on PumpSwap / Meteora DAMM v2.
  if (liquidityEvents.length > 0 && totalReserve > 0) {
    const adds = sum(liquidityEvents.filter((e) => e.kind === "add").map((e) => e.volumeUsd));
    const removes = sum(liquidityEvents.filter((e) => e.kind === "remove").map((e) => e.volumeUsd));
    const changePct = ((adds - removes) / totalReserve) * 100;
    if (changePct <= -30) {
      flags.push({
        key: "liquidity-trend",
        label: "Liquidity trend",
        value: `${changePct.toFixed(0)}% over recent events`,
        severity: "bad",
        detail: "Liquidity providers removed materially more than they added.",
      });
    } else if (changePct <= -10) {
      flags.push({
        key: "liquidity-trend",
        label: "Liquidity trend",
        value: `${changePct.toFixed(0)}% over recent events`,
        severity: "warn",
        detail: "Liquidity is leaving the pool faster than it is arriving.",
      });
    } else {
      flags.push({
        key: "liquidity-trend",
        label: "Liquidity trend",
        value: changePct >= 10 ? `+${changePct.toFixed(0)}%` : "Stable",
        severity: "good",
      });
    }
  } else {
    flags.push({
      key: "liquidity-trend",
      label: "Liquidity events",
      value: "Not available for this DEX",
      severity: "unknown",
      detail: "CoinGecko exposes liquidity events for PumpSwap and Meteora DAMM v2 today.",
    });
  }

  // Volume trend is a proxy for how easy the exit will be next week.
  if (volumeTrend) {
    const change = volumeTrend.changePct;
    flags.push({
      key: "volume-trend",
      label: "Volume trend (7d)",
      value: `${change > 0 ? "+" : ""}${change.toFixed(0)}% vs prior 6d`,
      severity: change <= -50 ? "bad" : change <= -20 ? "warn" : "good",
      detail: "Falling volume means the same position takes longer to exit.",
    });
  }

  if (token.top10Pct != null) {
    flags.push({
      key: "top10",
      label: "Top 10 holders",
      value: `${token.top10Pct.toFixed(0)}% of supply`,
      severity: token.top10Pct >= 80 ? "bad" : token.top10Pct >= 60 ? "warn" : "good",
      detail: "Concentrated holders can exit ahead of you or dump on the pool.",
    });
  } else {
    flags.push({
      key: "top10",
      label: "Top 10 holders",
      value: "Not reported",
      severity: "unknown",
    });
  }

  const mintAuthority = token.mintAuthority?.toLowerCase();
  flags.push({
    key: "mint-authority",
    label: "Mint authority",
    value:
      mintAuthority == null
        ? "Unknown"
        : mintAuthority === "no" || mintAuthority === "revoked"
          ? "Revoked"
          : "Active",
    severity:
      mintAuthority == null
        ? "unknown"
        : mintAuthority === "no" || mintAuthority === "revoked"
          ? "good"
          : "bad",
    detail: "An active mint authority can inflate supply against you.",
  });

  const freezeAuthority = token.freezeAuthority?.toLowerCase();
  flags.push({
    key: "freeze-authority",
    label: "Freeze authority",
    value:
      freezeAuthority == null
        ? "Unknown"
        : freezeAuthority === "no" || freezeAuthority === "revoked"
          ? "Revoked"
          : "Active",
    severity:
      freezeAuthority == null
        ? "unknown"
        : freezeAuthority === "no" || freezeAuthority === "revoked"
          ? "good"
          : "warn",
    detail: "An active freeze authority can stop transfers.",
  });

  if (token.honeypot === true) {
    flags.push({
      key: "honeypot",
      label: "Honeypot",
      value: "Flagged",
      severity: "bad",
      detail: "CoinGecko flags this token as a possible honeypot.",
    });
  } else if (token.honeypot === "unknown") {
    flags.push({ key: "honeypot", label: "Honeypot", value: "Unknown", severity: "unknown" });
  } else if (token.honeypot === false) {
    flags.push({ key: "honeypot", label: "Honeypot", value: "Not flagged", severity: "good" });
  }

  if (token.gtScore != null) {
    flags.push({
      key: "gt-score",
      label: "GT trust score",
      value: `${token.gtScore.toFixed(0)} / 100`,
      severity: token.gtScore < 40 ? "warn" : token.gtScore >= 60 ? "good" : "unknown",
      detail: "GeckoTerminal's composite trust score for pool, holders and metadata.",
    });
  }

  if (token.developerHoldingPct != null && token.developerHoldingPct > 0) {
    flags.push({
      key: "developer-holding",
      label: "Developer holding",
      value: `${token.developerHoldingPct.toFixed(1)}%`,
      severity: token.developerHoldingPct >= 30 ? "bad" : token.developerHoldingPct >= 15 ? "warn" : "good",
      detail: "A large developer position is potential overhead supply.",
    });
  }

  if (topPool?.lockedLiquidityPct != null) {
    flags.push({
      key: "locked-liquidity",
      label: "Locked liquidity",
      value: `${topPool.lockedLiquidityPct.toFixed(0)}%`,
      severity: topPool.lockedLiquidityPct < 50 ? "warn" : "good",
      detail: "Unlocked liquidity can be withdrawn at any time.",
    });
  }

  if (topPool?.createdAt) {
    const ageDays = (Date.now() - new Date(topPool.createdAt).getTime()) / 86_400_000;
    if (Number.isFinite(ageDays) && ageDays >= 0) {
      flags.push({
        key: "pool-age",
        label: "Pool age",
        value: ageDays < 1 ? "Under 1 day" : `${Math.floor(ageDays)} days`,
        severity: ageDays < 1 ? "bad" : ageDays < 7 ? "warn" : "good",
        detail: "New pools have less history and less tested liquidity.",
      });
    }
  }

  if (validation && validation.sampleSize >= 2 && validation.medianErrorPp > 5) {
    flags.push({
      key: "model-fit",
      label: "Model fit",
      value: `${validation.medianErrorPp.toFixed(1)} pp from Jupiter`,
      severity: "warn",
      detail:
        "The constant-product estimate is far from executable routes. Treat the exit cost as directional, not precise.",
    });
  }

  const order = { bad: 0, warn: 1, unknown: 2, good: 3 };
  return flags.sort((a, b) => order[a.severity] - order[b.severity]);
}

export function confidenceFor(token: TokenMeta, pools: Pool[]): Confidence {
  const totalReserve = sum(pools.map((p) => p.reserveUsd));
  const hourlyVolume = sum(
    pools.map((p) => (p.volume1hUsd > 0 ? p.volume1hUsd : p.volume24hUsd / 24)),
  );
  const poolCount = pools.filter((p) => p.reserveUsd > 0).length;

  if (token.priceUsd <= 0 || poolCount === 0) return "low";
  if (poolCount >= 2 && totalReserve >= 250_000 && hourlyVolume >= 5_000) return "high";
  if (totalReserve >= 50_000 && hourlyVolume >= 500) return "medium";
  return "low";
}

/**
 * A clean pool set is not enough if the model disagrees with executable routes.
 * Cap confidence when the Jupiter check shows a wide gap.
 */
export function validationAdjustedConfidence(
  base: Confidence,
  validation: ValidationResult | null,
): Confidence {
  if (!validation || validation.sampleSize < 2) return base;
  if (validation.medianErrorPp > 10) return "low";
  if (validation.medianErrorPp > 5 && base === "high") return "medium";
  return base;
}
