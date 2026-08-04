import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function Panel({
  children,
  className,
  tone = "default",
}: {
  children: ReactNode;
  className?: string;
  tone?: "default" | "light" | "accent";
}) {
  return (
    <section
      className={cn(
        "rounded-[26px] border px-5 py-5 shadow-[0_12px_36px_rgba(42,58,110,0.08)]",
        tone === "default" && "border-[#e2e7f3] bg-white",
        tone === "light" && "border-[#e7e1d6] bg-[#fffdf8]",
        tone === "accent" && "border-[#cad9ff] bg-[#eef4ff]",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function AvatarBadge({
  initials,
  color,
  size = "md",
}: {
  initials: string;
  color: string;
  size?: "sm" | "md" | "lg";
}) {
  const backgroundStyle = color.includes("gradient")
    ? { backgroundImage: color }
    : { backgroundColor: color };

  return (
    <div
      className={cn(
        "grid shrink-0 place-items-center rounded-full border-2 border-white font-bold text-white shadow-[0_5px_14px_rgba(37,47,94,0.16)]",
        size === "sm" && "h-9 w-9 text-xs",
        size === "md" && "h-11 w-11 text-sm",
        size === "lg" && "h-14 w-14 text-base",
      )}
      style={backgroundStyle}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-xs font-bold uppercase tracking-[0.18em] text-[#6070a8]", className)}>{children}</p>;
}

export function Meter({
  value,
  max = 100,
  className,
  fillClassName,
  ariaLabel,
}: {
  value: number;
  max?: number;
  className?: string;
  fillClassName?: string;
  ariaLabel?: string;
}) {
  const normalizedMax = Math.max(1, max);
  const normalizedValue = Math.max(0, Math.min(value, normalizedMax));
  const width = `${Math.min(100, (normalizedValue / normalizedMax) * 100)}%`;

  return (
    <div className={cn("h-2.5 overflow-hidden rounded-full bg-[#dfe6f7]", className)}>
      <div
        className={cn("h-full rounded-full bg-[#2968f2]", fillClassName)}
        style={{ width }}
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={normalizedMax}
        aria-valuenow={normalizedValue}
      />
    </div>
  );
}
