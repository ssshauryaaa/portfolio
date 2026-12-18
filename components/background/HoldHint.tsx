export interface HoldHintProps {
  children?: string;
  className?: string;
}

/** The small mono caption that teaches the press-and-hold interaction. */
export function HoldHint({
  children = "Hold to breathe in, release",
  className = "",
}: HoldHintProps) {
  return (
    <p
      className={`select-none font-mono text-[11px] uppercase tracking-[0.08em] text-white/50 ${className}`}
    >
      {children}
    </p>
  );
}
