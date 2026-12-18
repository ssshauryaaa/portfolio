"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type Ref,
} from "react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";

type RGB = readonly [number, number, number];

export interface ParticleFieldHandle {
  /** Re-trigger the opening burst. */
  burst: () => void;
}

export interface ParticleFieldProps {
  /** Fine dust particles. ~7000 is smooth on mid-range phones. */
  count?: number;
  /** Larger glowing "star" particles. */
  starCount?: number;
  /** Pointer warp, press-and-hold to breathe in, release to breathe out. */
  interactive?: boolean;
  /** Play the burst-from-center intro on mount. */
  intro?: boolean;
  /** Cloud centre, normalised 0-1 (x, y). Keep the reference stable. */
  center?: readonly [number, number];
  /** Gaussian spread of the cloud, as a fraction of viewport (x, y). Keep stable. */
  spread?: readonly [number, number];
  /** RGB tints for the stars and light streaks. Keep the reference stable. */
  tints?: readonly RGB[];
  /** Particles in the 3D fly-through layer (perspective streaks at the edges). 0 disables it. */
  depthCount?: number;
  className?: string;
}

const DEFAULT_TINTS: readonly RGB[] = [
  [255, 255, 255],
  [196, 255, 216],
  [255, 226, 196],
  [206, 220, 255],
];
const DEFAULT_CENTER = [0.5, 0.46] as const;
const DEFAULT_SPREAD = [0.2, 0.15] as const;

// Dust is drawn in 4 alpha buckets (contiguous index ranges) to avoid
// changing fillStyle per particle.
const BUCKET_ALPHA = [0.2, 0.38, 0.62, 0.92] as const;
const BUCKET_CUMULATIVE = [0.5, 0.8, 0.95, 1] as const;

// ---- feel: everything that makes the effects big lives here -------------
const SPRING_DUST = 0.012;
const SPRING_STAR = 0.006;
const DAMPING = 0.92; // per 60fps frame
const DRIFT_PX = 9;

const SCATTER_SHARE = 0.34; // dust spread uniformly across the whole viewport
const HALO_SHARE = 0.24; // dust in a wide gaussian halo around the core
const HALO_MULT = 2.6; // halo spread = spread * this

const POINTER_REACH = 0.34; // hover warp radius, fraction of max(w, h) (was a fixed 220px)
const POINTER_PUSH = 5;
const POINTER_SWIRL = 2.6;
const POINTER_WAKE = 0.35;
const PARALLAX = 0.05; // whole page shifts by depth as the pointer moves
const LEAN = 0.00035; // gentle page-wide pull toward the pointer

const HOLD_PULL = 0.0042; // breathe in: pull toward the pointer
const HOLD_SPIN = 0.0022; // breathe in: tangential spiral (kept small for stability)
const RELEASE_KICK = 2600; // breathe out: impulse strength
const PULSE_SPEED = 22; // shock ring speed, px per 60fps frame
const PULSE_FORCE = 9;

// ---- 3D fly-through layer ------------------------------------------------
const DEEP_ZNEAR = 0.12;
const DEEP_ZFAR = 2.4;
const DEEP_V0 = 0.035; // idle drift speed, world units per second
const DEEP_SURGE = 22; // how much a burst / release / mouse flick multiplies speed
const DEEP_TAIL = 0.08; // motion-blur seconds; only applies during surges, so idle particles are plain dots
const DEEP_BOKEH_Z = 0.62; // nearer than this = out of focus: soft discs, bigger toward the edges
const DEEP_BOKEH_MAX = 34; // px diameter of the most blurred discs
const DEEP_CAM_SHIFT = 0.1; // camera look-around as the pointer moves
const DEEP_ROLL = 0.25; // camera roll with the pointer (radians at the screen edge)
const DEEP_ALPHA = [0.2, 0.42, 0.75] as const;
const DEEP_WIDTH = [1, 1.15, 1.6] as const;
const DEEP_RGB = ["236,240,238", "196,255,216", "206,220,255"] as const;

const STREAK_COUNT = 8;
const STREAK_SEGMENTS = 16;

function gauss(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function makeSprite([r, g, b]: RGB): HTMLCanvasElement {
  const size = 64;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const sctx = c.getContext("2d");
  if (!sctx) return c;
  const grad = sctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.12, `rgba(${r},${g},${b},0.9)`);
  grad.addColorStop(0.4, `rgba(${r},${g},${b},0.18)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, size, size);
  return c;
}

function ParticleFieldImpl(
  {
    count = 7000,
    starCount = 36,
    interactive = true,
    intro = true,
    center = DEFAULT_CENTER,
    spread = DEFAULT_SPREAD,
    tints = DEFAULT_TINTS,
    depthCount = 2200,
    className = "",
  }: ParticleFieldProps,
  ref: Ref<ParticleFieldHandle>,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const burstRef = useRef<(() => void) | null>(null);
  const reduced = usePrefersReducedMotion();

  useImperativeHandle(ref, () => ({ burst: () => burstRef.current?.() }), []);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const total = count + starCount;
    const homeX = new Float32Array(total); // normalised 0-1
    const homeY = new Float32Array(total);
    const x = new Float32Array(total);
    const y = new Float32Array(total);
    const vx = new Float32Array(total);
    const vy = new Float32Array(total);
    const phase = new Float32Array(total);
    const size = new Float32Array(total);
    const depth = new Float32Array(total); // 0.25-1, drives parallax / how hard things get pulled
    const starTint = new Uint8Array(starCount);
    const bucketEnd = BUCKET_CUMULATIVE.map((s) => Math.round(count * s));
    bucketEnd[3] = count;

    const [cx, cy] = center;
    const [sx, sy] = spread;

    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      if (roll < SCATTER_SHARE) {
        homeX[i] = Math.random();
        homeY[i] = Math.random();
      } else if (roll < SCATTER_SHARE + HALO_SHARE) {
        homeX[i] = cx + gauss() * sx * HALO_MULT;
        homeY[i] = cy + gauss() * sy * HALO_MULT;
      } else {
        homeX[i] = cx + gauss() * sx;
        homeY[i] = cy + gauss() * sy;
      }
      phase[i] = Math.random() * Math.PI * 2;
      size[i] = Math.random() < 0.08 ? 1.6 : 1;
      depth[i] = 0.25 + Math.random() * 0.75;
    }
    for (let s = 0; s < starCount; s++) {
      const i = count + s;
      // stars reach well beyond the core so the bokeh fills the page
      const wide = Math.random() < 0.45 ? HALO_MULT : 1.3;
      homeX[i] = cx + gauss() * sx * wide;
      homeY[i] = cy + gauss() * sy * wide;
      phase[i] = Math.random() * Math.PI * 2;
      size[i] = 10 + Math.random() * 16;
      depth[i] = 0.5 + Math.random() * 0.5;
      starTint[s] = Math.floor(Math.random() * tints.length);
    }
    const sprites = tints.map(makeSprite);
    const soft = (() => {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const sc = c.getContext("2d");
      if (sc) {
        const g = sc.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, "rgba(255,255,255,0.9)");
        g.addColorStop(0.55, "rgba(255,255,255,0.35)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        sc.fillStyle = g;
        sc.fillRect(0, 0, 64, 64);
      }
      return c;
    })();
    const bokX = new Float32Array(depthCount);
    const bokY = new Float32Array(depthCount);
    const bokS = new Float32Array(depthCount);
    const bokA = new Float32Array(depthCount);

    // 3D layer: world-space X/Y/Z, per-particle speed and tint
    const dX = new Float32Array(depthCount);
    const dY = new Float32Array(depthCount);
    const dZ = new Float32Array(depthCount);
    const dV = new Float32Array(depthCount);
    const dTint = new Uint8Array(depthCount);
    for (let i = 0; i < depthCount; i++) {
      dV[i] = 0.7 + Math.random() * 0.6;
      dTint[i] = Math.random() < 0.88 ? 0 : Math.random() < 0.6 ? 1 : 2;
    }

    const streaks = Array.from({ length: STREAK_COUNT }, (_, k) => ({
      rad: 0.35 + Math.random() * 0.75,
      base: (k / STREAK_COUNT) * Math.PI * 2 + Math.random() * 0.6,
      speed: 0.35 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
      tint: Math.floor(Math.random() * tints.length),
    }));

    let w = 0;
    let h = 0;
    let t = 0;
    let glowBoost = 0;
    let px = -9999;
    let py = -9999;
    let pvx = 0;
    let pvy = 0;
    let parX = 0; // smoothed pointer offset from centre, drives parallax
    let parY = 0;
    let holding = false;
    let hold = 0; // 0-1, eased
    let surge = 0; // transient forward-speed boost (burst, release, mouse flick)
    let speed = 0; // signed fly-through speed; negative = breathing in
    let tailSpeed = 0; // motion-blur speed: zero at rest so everything is a dot
    const pulse = { x: 0, y: 0, r: 0, str: 1, on: false };

    /** Place a deep particle at depth z, inside the visible frustum, clustered toward the centre. */
    const spawnDeep = (i: number, z: number) => {
      const aspect = w / h;
      dZ[i] = z;
      dX[i] = gauss() * 0.45 * aspect * z;
      dY[i] = gauss() * 0.45 * z;
    };
    const initDeep = () => {
      for (let i = 0; i < depthCount; i++) spawnDeep(i, DEEP_ZNEAR + Math.random() * (DEEP_ZFAR - DEEP_ZNEAR));
    };

    const snapToHome = () => {
      for (let i = 0; i < total; i++) {
        x[i] = homeX[i] * w;
        y[i] = homeY[i] * h;
        vx[i] = vy[i] = 0;
      }
    };

    const startBurst = () => {
      const ox = cx * w;
      const oy = cy * h;
      const reach = Math.min(w, h) * 0.05;
      for (let i = 0; i < total; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = Math.sqrt(Math.random()) * reach * (i >= count ? 0.6 : 1);
        x[i] = ox;
        y[i] = oy;
        vx[i] = Math.cos(a) * sp;
        vy[i] = Math.sin(a) * sp;
      }
      glowBoost = 1;
      surge = 1.1;
    };
    burstRef.current = reduced ? null : startBurst;

    /** Elliptical radial glow: one gradient, stretched with a transform. */
    const blob = (gx: number, gy: number, rx: number, ry: number, rgb: string, a: number) => {
      if (a <= 0.002) return;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(${rgb},${Math.min(a, 1)})`);
      g.addColorStop(0.35, `rgba(${rgb},${Math.min(a * 0.35, 1)})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    };

    const drawDeep = () => {
      if (!depthCount) return;
      const f = h * 0.5;
      const hasP = px > -9000;
      const bx = cx * w;
      const by = cy * h;
      // camera: looks toward the pointer, rolls slightly, and is dragged to it while holding
      const vx = bx + parX * DEEP_CAM_SHIFT + (hasP ? (px - bx) * hold * 0.6 : 0);
      const vy = by + parY * DEEP_CAM_SHIFT + (hasP ? (py - by) * hold * 0.6 : 0);
      const roll = (parX / w) * DEEP_ROLL + 0.015 * Math.sin(t * 0.15);
      const cr = Math.cos(roll);
      const sr = Math.sin(roll);
      const paths: Path2D[] = [];
      for (let k = 0; k < 9; k++) paths.push(new Path2D());
      const span = DEEP_ZFAR - DEEP_ZNEAR;
      let nb = 0;

      for (let i = 0; i < depthCount; i++) {
        const Z = dZ[i];
        const rx = dX[i] * cr - dY[i] * sr;
        const ry = dX[i] * sr + dY[i] * cr;
        const sx = vx + (rx * f) / Z;
        const sy = vy + (ry * f) / Z;
        if (sx < -80 || sx > w + 80 || sy < -80 || sy > h + 80) continue;
        const nz = (Z - DEEP_ZNEAR) / span;
        const edgeFade = Math.min(1, (Z - DEEP_ZNEAR) * 20);
        if (Z < DEEP_BOKEH_Z) {
          // out of focus: a soft disc that grows as it nears the camera (the blurry edge dots)
          const u = (DEEP_BOKEH_Z - Z) / (DEEP_BOKEH_Z - DEEP_ZNEAR);
          bokX[nb] = sx;
          bokY[nb] = sy;
          bokS[nb] = 6 + u * DEEP_BOKEH_MAX;
          bokA[nb] = (0.05 + 0.1 * u) * edgeFade;
          nb++;
          continue;
        }
        const Zt = Math.max(0.05, Z + tailSpeed * dV[i] * DEEP_TAIL);
        const tx = Zt === Z ? sx + 0.01 : vx + (rx * f) / Zt;
        const ty = Zt === Z ? sy : vy + (ry * f) / Zt;
        const b = Math.pow(1 - nz, 1.2) * Math.min(1, (1 - nz) * 5) * edgeFade;
        const level = b < 0.3 ? 0 : b < 0.65 ? 1 : 2;
        const pth = paths[dTint[i] * 3 + level];
        pth.moveTo(tx, ty);
        pth.lineTo(sx, sy);
      }

      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      const boost = 0.8 + 0.6 * Math.min(1, surge);
      for (let c = 0; c < 3; c++) {
        for (let l = 0; l < 3; l++) {
          ctx.strokeStyle = `rgba(${DEEP_RGB[c]},${Math.min(1, DEEP_ALPHA[l] * boost)})`;
          ctx.lineWidth = DEEP_WIDTH[l];
          ctx.stroke(paths[c * 3 + l]);
        }
      }
      for (let k = 0; k < nb; k++) {
        ctx.globalAlpha = bokA[k] * boost;
        const d = bokS[k];
        ctx.drawImage(soft, bokX[k] - d / 2, bokY[k] - d / 2, d, d);
      }
      ctx.globalAlpha = 1;
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);

      const big = Math.max(w, h);
      const I = Math.min(1.5, glowBoost + hold * 0.9); // overall light energy
      const hasP = px > -9000;
      // the light follows the pointer while you hold
      const fx = cx * w + (hasP ? (px - cx * w) * hold : 0);
      const fy = cy * h + (hasP ? (py - cy * h) * hold : 0);

      ctx.globalCompositeOperation = "lighter";

      // wide core bloom behind everything
      blob(fx, fy, big * 0.62, big * 0.62, "200,225,215", 0.07 + 0.22 * I);
      blob(fx, fy, big * 0.14, big * 0.14, "225,240,255", 0.04 + 0.5 * I);

      // chromatic light streaks sweeping around the core
      ctx.lineCap = "round";
      ctx.lineWidth = 1.2;
      const sa = 0.05 + 0.5 * I;
      for (const s of streaks) {
        const [r, g, b] = tints[s.tint];
        let lx = 0;
        let ly = 0;
        for (let k = 0; k <= STREAK_SEGMENTS; k++) {
          const tt = t - k * 0.03;
          const a = s.base + 0.9 * Math.sin(tt * s.speed + s.phase);
          const X = fx + Math.cos(a) * w * 0.5 * s.rad * 1.15;
          const Y = fy + Math.sin(a) * h * 0.5 * s.rad * 0.95;
          if (k > 0) {
            const f = 1 - k / STREAK_SEGMENTS;
            ctx.strokeStyle = `rgba(${r},${g},${b},${sa * f * f})`;
            ctx.beginPath();
            ctx.moveTo(lx, ly);
            ctx.lineTo(X, Y);
            ctx.stroke();
          }
          lx = X;
          ly = Y;
        }
      }

      // 3D fly-through layer: perspective dust that streaks toward the edges
      drawDeep();

      // dust
      ctx.globalCompositeOperation = "source-over";
      let start = 0;
      for (let b = 0; b < 4; b++) {
        ctx.fillStyle = `rgba(236,240,238,${BUCKET_ALPHA[b]})`;
        const end = bucketEnd[b];
        for (let i = start; i < end; i++) ctx.fillRect(x[i], y[i], size[i], size[i]);
        start = end;
      }

      // stars
      ctx.globalCompositeOperation = "lighter";
      for (let s = 0; s < starCount; s++) {
        const i = count + s;
        const a = Math.min(1, (0.55 + 0.45 * Math.sin(t * 1.4 + phase[i])) * (1 + I * 0.5));
        ctx.globalAlpha = a;
        const d = size[i] * (1 + I * 0.35);
        ctx.drawImage(sprites[starTint[s]], x[i] - d / 2, y[i] - d / 2, d, d);
      }
      ctx.globalAlpha = 1;

      // anamorphic shafts: horizontal across the full page, vertical through the core
      blob(fx, fy, w * 0.75, 7, "210,235,255", 0.03 + 0.45 * I);
      blob(fx, fy, 6, h * 0.7, "210,235,255", 0.025 + 0.3 * I);

      ctx.globalCompositeOperation = "source-over";
    };

    const release = () => {
      if (!holding) return;
      holding = false;
      const ox = px > -9000 ? px : cx * w;
      const oy = py > -9000 ? py : cy * h;
      const str = 0.35 + 0.65 * hold;
      // instant impulse so the whole page visibly breathes out
      for (let i = 0; i < total; i++) {
        const dx = x[i] - ox;
        const dy = y[i] - oy;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const kick = str * (0.5 + depth[i]) * Math.min(38, RELEASE_KICK / (d + 90));
        vx[i] += (dx / d) * kick + (-dy / d) * kick * 0.25;
        vy[i] += (dy / d) * kick + (dx / d) * kick * 0.25;
      }
      pulse.x = ox;
      pulse.y = oy;
      pulse.r = 0;
      pulse.str = str;
      pulse.on = true;
      glowBoost = Math.max(glowBoost, str);
      surge = Math.max(surge, 0.4 + str * 0.9); // warp jump forward
    };

    const update = (dt: number) => {
      const damp = Math.pow(DAMPING, dt);
      const reach = Math.max(w, h) * POINTER_REACH;
      const hasPointer = interactive && px > -9000;
      const band = Math.max(70, Math.min(w, h) * 0.12);
      const maxR = Math.hypot(w, h);

      hold += ((holding ? 1 : 0) - hold) * (1 - Math.pow(holding ? 0.965 : 0.88, dt));
      if (hold < 0.002 && !holding) hold = 0;
      parX += ((hasPointer ? px - w / 2 : 0) - parX) * (1 - Math.pow(0.95, dt));
      parY += ((hasPointer ? py - h / 2 : 0) - parY) * (1 - Math.pow(0.95, dt));

      if (pulse.on) {
        pulse.r += PULSE_SPEED * dt;
        if (pulse.r > maxR) pulse.on = false;
      }

      // fly-through: idle drift, surges on burst/release/flicks, reverses while holding (breathe in)
      const flick = Math.hypot(pvx, pvy);
      surge = Math.max(surge * Math.pow(0.965, dt), Math.min(0.6, flick * 0.02));
      speed = DEEP_V0 * (1 + DEEP_SURGE * Math.min(surge, 1.4)) - hold * 0.11;
      tailSpeed = DEEP_V0 * DEEP_SURGE * Math.min(surge, 1.4) * 0.5; // streaks only while surging
      for (let i = 0; i < depthCount; i++) {
        dZ[i] -= (speed * dV[i] * dt) / 60;
        const z = dZ[i];
        if (z < DEEP_ZNEAR) spawnDeep(i, DEEP_ZFAR * (0.75 + Math.random() * 0.25)); // time wraps: back to the far field
        else if (z > DEEP_ZFAR) spawnDeep(i, DEEP_ZNEAR * (1.2 + Math.random()));
      }

      const repel = 1 - hold;
      for (let i = 0; i < total; i++) {
        const dp = depth[i];
        const k = (i >= count ? SPRING_STAR : SPRING_DUST) * (1 - 0.9 * hold);
        const tx =
          homeX[i] * w + Math.sin(t * 0.35 + phase[i]) * DRIFT_PX + parX * PARALLAX * (dp - 0.5) * 2;
        const ty =
          homeY[i] * h + Math.cos(t * 0.29 + phase[i] * 1.3) * DRIFT_PX + parY * PARALLAX * (dp - 0.5) * 2;
        let ax = (tx - x[i]) * k;
        let ay = (ty - y[i]) * k;

        if (hasPointer) {
          const dx = x[i] - px;
          const dy = y[i] - py;
          const d2 = dx * dx + dy * dy;

          // page-wide lean toward the pointer, stronger for near particles
          ax -= dx * LEAN * dp;
          ay -= dy * LEAN * dp;

          // big swirl + push + wake warp around the pointer
          if (d2 < reach * reach && d2 > 0.01 && repel > 0.01) {
            const d = Math.sqrt(d2);
            const falloff = (1 - d / reach) ** 2 * repel;
            const f = falloff * POINTER_PUSH;
            const swirl = falloff * POINTER_SWIRL;
            ax += (dx / d) * f + (-dy / d) * swirl + pvx * falloff * POINTER_WAKE;
            ay += (dy / d) * f + (dx / d) * swirl + pvy * falloff * POINTER_WAKE;
          }

          // breathe in: spiral the whole cloud into the pointer
          if (hold > 0.002) {
            const hx = px - x[i];
            const hy = py - y[i];
            const hf = hold * (0.35 + 0.65 * dp);
            ax += hx * HOLD_PULL * hf - hy * HOLD_SPIN * hf;
            ay += hy * HOLD_PULL * hf + hx * HOLD_SPIN * hf;
          }
        }

        if (pulse.on) {
          const dx = x[i] - pulse.x;
          const dy = y[i] - pulse.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          const off = Math.abs(d - pulse.r);
          if (off < band) {
            const f = (1 - off / band) * PULSE_FORCE * pulse.str * (1 - (pulse.r / maxR) * 0.8);
            ax += (dx / d) * f;
            ay += (dy / d) * f;
          }
        }

        vx[i] = (vx[i] + ax * dt) * damp;
        vy[i] = (vy[i] + ay * dt) * damp;
        x[i] += vx[i] * dt;
        y[i] += vy[i] * dt;
      }
      glowBoost *= Math.pow(0.97, dt);
      pvx *= Math.pow(0.85, dt);
      pvy *= Math.pow(0.85, dt);
    };

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const first = w === 0;
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (first) initDeep();
      if (reduced) {
        snapToHome();
        draw();
      } else if (first) {
        if (intro) startBurst();
        else snapToHome();
      }
    };

    // ---- loop --------------------------------------------------------
    let raf = 0;
    let last = 0;
    let running = false;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 16.667, 2.5);
      last = now;
      t += dt / 60;
      update(dt);
      draw();
    };
    const play = () => {
      if (running || reduced) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const pause = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let inView = true;
    const sync = () => (inView && !document.hidden ? play() : pause());
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    io.observe(container);
    document.addEventListener("visibilitychange", sync);
    sync();

    // ---- pointer (window-level so the canvas can sit behind content) --
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const nx = e.clientX - r.left;
      const ny = e.clientY - r.top;
      if (px > -9000) {
        pvx = Math.max(-24, Math.min(24, nx - px));
        pvy = Math.max(-24, Math.min(24, ny - py));
      }
      px = nx;
      py = ny;
    };
    const onLeave = () => {
      release();
      px = py = -9999;
      pvx = pvy = 0;
    };
    const onDown = (e: PointerEvent) => {
      if (!e.isPrimary || (e.target as Element | null)?.closest("a,button,input,textarea,select,[role=button]")) return;
      const r = canvas.getBoundingClientRect();
      px = e.clientX - r.left;
      py = e.clientY - r.top;
      holding = true;
    };
    const onUp = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      release();
      if (e.pointerType === "touch") px = py = -9999; // no hover on touch
    };
    if (interactive && !reduced) {
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerdown", onDown, { passive: true });
      window.addEventListener("pointerup", onUp, { passive: true });
      window.addEventListener("pointercancel", onUp, { passive: true });
      window.addEventListener("blur", onLeave);
      document.documentElement.addEventListener("pointerleave", onLeave);
    }

    return () => {
      pause();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("blur", onLeave);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      burstRef.current = null;
    };
  }, [count, starCount, interactive, intro, center, spread, tints, depthCount, reduced]);

  return (
    <div ref={containerRef} aria-hidden className={`absolute inset-0 ${className}`}>
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}

export const ParticleField = forwardRef(ParticleFieldImpl);
ParticleField.displayName = "ParticleField";