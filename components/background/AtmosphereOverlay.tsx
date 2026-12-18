const GRAIN = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")`;

export interface AtmosphereOverlayProps {
  /** Film-grain opacity (0-1). */
  grain?: number;
  /** Edge darkening strength (0-1). */
  vignette?: number;
}

/** Static film grain + vignette layered over the particle field. */
export function AtmosphereOverlay({ grain = 0.07, vignette = 0.65 }: AtmosphereOverlayProps) {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(ellipse at 50% 46%, transparent 38%, rgba(0,0,0,${vignette}) 100%)`,
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 mix-blend-overlay"
        style={{ backgroundImage: GRAIN, opacity: grain }}
      />
    </>
  );
}
