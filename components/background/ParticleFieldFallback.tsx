/** 2D canvas fallback used automatically when WebGL2 is unavailable. */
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

export interface FallbackHandle {
  /** Re-trigger the opening burst. */
  burst: () => void;
}

export interface FallbackProps {
  /** Fine dust particles. ~7000 is smooth on mid-range phones. */
  count?: number;
  /** Larger glowing "star" particles. */
  starCount?: number;
  /** Pointer repel + click shockwave. */
  interactive?: boolean;
  /** Play the burst-from-center intro on mount. */
  intro?: boolean;
  /** Cloud centre, normalised 0-1 (x, y). Keep the reference stable. */
  center?: readonly [number, number];
  /** Gaussian spread of the cloud, as a fraction of viewport (x, y). Keep stable. */
  spread?: readonly [number, number];
  /** RGB tints for the stars. Keep the reference stable. */
  tints?: readonly RGB[];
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

const SPRING_DUST = 0.012;
const SPRING_STAR = 0.006;
const DAMPING = 0.92; // per 60fps frame
const DRIFT_PX = 6;
const POINTER_RADIUS = 150;
const POINTER_PUSH = 2.4;
const SCATTER_SHARE = 0.16; // dust spread uniformly across the whole viewport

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

function FallbackImpl(
  {
    count = 7000,
    starCount = 36,
    interactive = true,
    intro = true,
    center = DEFAULT_CENTER,
    spread = DEFAULT_SPREAD,
    tints = DEFAULT_TINTS,
    className = "",
  }: FallbackProps,
  ref: Ref<FallbackHandle>,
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
    const starTint = new Uint8Array(starCount);
    const bucketEnd = BUCKET_CUMULATIVE.map((s) => Math.round(count * s));
    bucketEnd[3] = count;

    const [cx, cy] = center;
    const [sx, sy] = spread;

    for (let i = 0; i < count; i++) {
      if (Math.random() < SCATTER_SHARE) {
        homeX[i] = Math.random();
        homeY[i] = Math.random();
      } else {
        homeX[i] = cx + gauss() * sx;
        homeY[i] = cy + gauss() * sy;
      }
      phase[i] = Math.random() * Math.PI * 2;
      size[i] = Math.random() < 0.08 ? 1.6 : 1;
    }
    for (let s = 0; s < starCount; s++) {
      const i = count + s;
      homeX[i] = cx + gauss() * sx * 1.3;
      homeY[i] = cy + gauss() * sy * 1.3;
      phase[i] = Math.random() * Math.PI * 2;
      size[i] = 10 + Math.random() * 16;
      starTint[s] = Math.floor(Math.random() * tints.length);
    }
    const sprites = tints.map(makeSprite);

    let w = 0;
    let h = 0;
    let t = 0;
    let glowBoost = 0;
    let px = -9999;
    let py = -9999;
    const pulse = { x: 0, y: 0, r: 0, on: false };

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
      const reach = Math.min(w, h) * 0.03;
      for (let i = 0; i < total; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = Math.sqrt(Math.random()) * reach * (i >= count ? 0.6 : 1);
        x[i] = ox;
        y[i] = oy;
        vx[i] = Math.cos(a) * sp;
        vy[i] = Math.sin(a) * sp;
      }
      glowBoost = 1;
    };
    burstRef.current = reduced ? null : startBurst;

    const draw = () => {
      ctx.clearRect(0, 0, w, h);

      // soft core bloom behind the cloud
      const gx = cx * w;
      const gy = cy * h;
      const gr = Math.min(w, h) * 0.5;
      const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      const ga = 0.07 + 0.2 * glowBoost;
      glow.addColorStop(0, `rgba(200,225,215,${ga})`);
      glow.addColorStop(1, "rgba(200,225,215,0)");
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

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
        const a = 0.55 + 0.45 * Math.sin(t * 1.4 + phase[i]);
        ctx.globalAlpha = a;
        const d = size[i];
        ctx.drawImage(sprites[starTint[s]], x[i] - d / 2, y[i] - d / 2, d, d);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };

    const update = (dt: number) => {
      const damp = Math.pow(DAMPING, dt);
      const r2 = POINTER_RADIUS * POINTER_RADIUS;
      const hasPointer = interactive && px > -9000;
      const band = 60;
      const maxR = Math.hypot(w, h);

      if (pulse.on) {
        pulse.r += 14 * dt;
        if (pulse.r > maxR) pulse.on = false;
      }

      for (let i = 0; i < total; i++) {
        const k = i >= count ? SPRING_STAR : SPRING_DUST;
        const tx = homeX[i] * w + Math.sin(t * 0.35 + phase[i]) * DRIFT_PX;
        const ty = homeY[i] * h + Math.cos(t * 0.29 + phase[i] * 1.3) * DRIFT_PX;
        let ax = (tx - x[i]) * k;
        let ay = (ty - y[i]) * k;

        if (hasPointer) {
          const dx = x[i] - px;
          const dy = y[i] - py;
          const d2 = dx * dx + dy * dy;
          if (d2 < r2 && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const f = (1 - d / POINTER_RADIUS) ** 2 * POINTER_PUSH;
            ax += (dx / d) * f;
            ay += (dy / d) * f;
          }
        }

        if (pulse.on) {
          const dx = x[i] - pulse.x;
          const dy = y[i] - pulse.y;
          const d = Math.sqrt(dx * dx + dy * dy) || 1;
          const off = Math.abs(d - pulse.r);
          if (off < band) {
            const f = (1 - off / band) * 3.2 * (1 - pulse.r / maxR);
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
      px = e.clientX - r.left;
      py = e.clientY - r.top;
    };
    const onLeave = () => {
      px = py = -9999;
    };
    const onDown = (e: PointerEvent) => {
      if (!e.isPrimary || (e.target as Element | null)?.closest("a,button,input,textarea,select,[role=button]")) return;
      const r = canvas.getBoundingClientRect();
      pulse.x = e.clientX - r.left;
      pulse.y = e.clientY - r.top;
      pulse.r = 0;
      pulse.on = true;
    };
    if (interactive && !reduced) {
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerdown", onDown, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }

    return () => {
      pause();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      burstRef.current = null;
    };
  }, [count, starCount, interactive, intro, center, spread, tints, reduced]);

  return (
    <div ref={containerRef} aria-hidden className={`absolute inset-0 ${className}`}>
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}

export const ParticleFieldFallback = forwardRef(FallbackImpl);
ParticleFieldFallback.displayName = "ParticleFieldFallback";
