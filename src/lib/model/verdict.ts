import type { Confidence, ExitResult, RiskFlag, Verdict } from "../types";
import { formatDuration, formatPct, formatUsd } from "../format";

export type VerdictInput = {
  exit: ExitResult;
  maxSafeSizeUsd: number;
  riskFlags: RiskFlag[];
  confidence: Confidence;
};

export type VerdictOutput = {
  verdict: Verdict;
  label: string;
  reasons: string[];
};

/**
 * Deterministic verdict. No score is hidden: the worst triggered rule wins.
 * 0 = go, 1 = caution, 2 = no-go.
 */
export function computeVerdict(input: VerdictInput): VerdictOutput {
  const { exit, maxSafeSizeUsd, riskFlags, confidence } = input;
  const reasons: string[] = [];
  let level = 0;

  const push = (message: string) => {
    if (!reasons.includes(message)) reasons.push(message);
  };

  if (exit.cost > 0.05) {
    level = Math.max(level, 2);
    push(`Exiting your size costs ${formatPct(exit.cost)}.`);
  } else if (exit.cost > 0.02) {
    level = Math.max(level, 1);
    push(`Exiting your size costs ${formatPct(exit.cost)}.`);
  }

  if (!Number.isFinite(exit.timeMinutes) || exit.timeMinutes > 7 * 24 * 60) {
    level = Math.max(level, 2);
    push(
      Number.isFinite(exit.timeMinutes)
        ? `A full exit takes about ${formatDuration(exit.timeMinutes)} at 5% of volume.`
        : "There is no measurable volume to exit into.",
    );
  } else if (exit.timeMinutes > 24 * 60) {
    level = Math.max(level, 1);
    push(`A full exit takes about ${formatDuration(exit.timeMinutes)} at 5% of volume.`);
  }

  if (maxSafeSizeUsd <= 0) {
    level = 2;
    push("No size clears the 2% cost / 24-hour exit limits.");
  } else if (exit.sizeUsd > maxSafeSizeUsd) {
    level = Math.max(level, 1);
    const multiple = exit.sizeUsd / maxSafeSizeUsd;
    push(
      `Your size is ${multiple.toFixed(1)}× the max safe size (${formatUsd(maxSafeSizeUsd)}).`,
    );
  }

  if (confidence === "low") {
    level = Math.max(level, 1);
    push("Thin data: treat this estimate as directional, not precise.");
  }

  for (const flag of riskFlags) {
    if (flag.severity === "bad") {
      level = 2;
      push(`${flag.label}: ${flag.value}.`);
    } else if (flag.severity === "warn") {
      level = Math.max(level, 1);
      push(`${flag.label}: ${flag.value}.`);
    }
  }

  if (level === 0) {
    push("Exit cost and time are inside the 2% / 24-hour limits.");
  }

  const verdict: Verdict = level === 0 ? "go" : level === 1 ? "caution" : "no-go";
  const label = verdict === "go" ? "CLEARED" : verdict === "caution" ? "CAUTION" : "NO-GO";

  return { verdict, label, reasons: reasons.slice(0, 5) };
}
