import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-lg border border-white/10 bg-black/20 px-3 text-sm text-white placeholder:text-muted/60 outline-none transition-colors focus:border-lime/50 focus:ring-2 focus:ring-lime/10",
        className,
      )}
      {...props}
    />
  );
}
