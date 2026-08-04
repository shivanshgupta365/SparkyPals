import type { ReactNode } from "react";

export function StatusPill({
  icon,
  children,
  tone = "neutral",
}: {
  icon?: ReactNode;
  children: ReactNode;
  tone?: "neutral" | "success" | "warning";
}) {
  return <span className={`status-pill status-pill--${tone}`}>{icon}{children}</span>;
}
