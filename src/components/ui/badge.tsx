import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: "neutral" | "go" | "caution" | "nogo" | "lime" | "muted";
};

const tones = {
  neutral: "border-white/10 bg-white/[0.04] text-white/80",
  go: "border-go/25 bg-go/10 text-go",
  caution: "border-caution/25 bg-caution/10 text-caution",
  nogo: "border-nogo/25 bg-nogo/10 text-nogo",
  lime: "border-lime/25 bg-lime/10 text-lime",
  muted: "border-white/8 bg-white/[0.02] text-muted",
};

export function Badge({ className, tone = "neutral", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
