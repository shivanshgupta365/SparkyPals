export function Avatar({
  initials,
  color,
  online,
  size = "md",
}: {
  initials: string;
  color: string;
  online?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <span className={`avatar avatar--${size}`} style={{ backgroundColor: color }} aria-hidden="true">
      {initials}
      {online ? <span className="avatar__presence" /> : null}
    </span>
  );
}
