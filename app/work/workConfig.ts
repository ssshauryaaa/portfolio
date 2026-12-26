export const WORK_CONFIG = {
  /** Number of full columns visible per breakpoint (partial columns bleed off sides) */
  columns: {
    desktop: 3,
    tablet: 2,
    mobile: 1,
  },
  /** Card aspect ratio (16:10 desktop/tablet, 4:5 mobile) */
  aspectRatio: 16 / 10,
  mobileAspectRatio: 4 / 5,
  mobileWidthFraction: 0.76,
  /** Shift centered card slightly above bottom HUD on mobile */
  mobileOffsetY: 0.28,
  /** Even gap between cards in world units */
  gap: 0.58,
  mobileGap: 0.36,
  /** Grid rows/cols in the recyclable pool (enough to cover viewport + bleed) */
  pool: {
    desktop: { cols: 5, rows: 5 },
    tablet: { cols: 4, rows: 5 },
    mobile: { cols: 3, rows: 5 },
  },
  /** Lens-like continuous spherical surface curvature */
  curve: {
    /** 0 = flat, 1 = full spherical wrap */
    uCurve: 1.0,
    /** Separate mobile uCurve so phones look curved without squashing side cards */
    mobileUCurve: 0.72,
    /** Sphere radius multiplier relative to viewport width (R = viewportWidth * radiusFactor) */
    radiusFactor: 0.8,
    mobileRadiusFactor: 0.98,
    /** How much R tightens while scrolling (e.g. 0.16 = 16% tighter) */
    scrollTighten: 0.18,
    /** Depth darkening strength as pos.z recedes */
    depthDarken: 0.24,
  },
  /** Velocity-driven elastic wave distortion */
  velocity: {
    bendStrength: 0.22,
    waveFreq: 1.45,
    maxSpeed: 0.24,
  },
  /** Chromatic aberration (rest + edge + scroll velocity) */
  aberration: {
    rest: 0.0005,
    edgeBoost: 0.0018,
    velocityBoost: 0.0045,
  },
  /** 2D scroll inertia & gentle center snap */
  inertia: {
    friction: 0.945,
    wheelSpeed: 0.0011,
    dragSpeed: 0.0042,
    snapStrength: 0.038,
    snapThreshold: 0.003,
  },
  /** Rendering quality settings */
  rendering: {
    maxDpr: 1.5,
    mobileMaxDpr: 1.25,
    subdivisionsX: 48,
    subdivisionsY: 32,
    mobileSubdivisionsX: 24,
    mobileSubdivisionsY: 18,
    cameraZ: 5.6,
    fov: 50,
    parallaxAngle: 0.08,
  },
  /** Card hover & focus effects (~0.5s ease) */
  hover: {
    easeSpeed: 7.5,
    liftZ: 0.36,
    scale: 1.05,
    tiltDeg: 8,
    rippleVertexAmp: 0.045,
    rippleUvAmp: 0.012,
    rippleFreq: 20,
    spotlightRadius: 0.5,
    spotlightIntensity: 0.36,
    imageZoom: 1.08,
    entryAberration: 0.014,
    dimBrightness: 0.44,
    dimDesaturate: 0.6,
    bracketSpreadPx: 14,
  },
  /** Sparse floating dust particles */
  particles: {
    count: 95,
    mobileCount: 36,
  },
} as const;
