"use client";

import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { acquirePointer, pointer } from "@/lib/pointer-parallax";

type Line = string | { text: string; className?: string };

export interface WarpTextProps {
  /** One entry per visual line. Use `className` on a line for indents, e.g. "ml-[22%]". */
  lines: readonly Line[];
  /** translateZ per line in px (extra lines reuse the last value). Gives each line its own depth. */
  depths?: readonly number[];
  /** Max 3D lean in degrees. */
  maxTilt?: number;
  /** CSS perspective in px. */
  perspective?: number;
  /** Warp radius as a fraction of the larger viewport side. Matches the particle warp at ~0.34. */
  reach?: number;
  /** Briefly swap letters near the cursor for glitch glyphs. */
  scramble?: boolean;
  /** Soft white glow behind the letters. */
  glow?: boolean;
  as?: "h1" | "h2" | "p" | "div";
  className?: string;
}

const GLYPHS = "▒░▓;/[]#<>+*";
const DEFAULT_DEPTHS: readonly number[] = [60, 0, 30];

/**
 * Headline that warps with the cursor and the particle field: every letter is
 * pushed, swirled and lifted toward the camera around the pointer, the whole
 * block leans in 3D, lines sit at different depths (parallax), holding pulls the
 * letters into a spiral and releasing blasts them outward. Needs the shared
 * pointer module; does not need to be wrapped in Tilt3D (it has its own tilt).
 * The wrapper must have no padding (letter positions are measured inside it).
 */
export function WarpText({
  lines,
  depths = DEFAULT_DEPTHS,
  maxTilt = 12,
  perspective = 1000,
  reach = 0.34,
  scramble = true,
  glow = true,
  as = "h1",
  className = "",
}: WarpTextProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);
  const reduced = usePrefersReducedMotion();
  const Tag = as as "div";

  const normalised = lines.map((l) => (typeof l === "string" ? { text: l, className: "" } : { className: "", ...l }));
  const plain = normalised.map((l) => l.text).join(" ");

  useEffect(() => {
    const root = rootRef.current;
    const inner = innerRef.current;
    if (!root || !inner || reduced || !window.matchMedia("(pointer: fine)").matches) return;

    const chars = Array.from(root.querySelectorAll<HTMLElement>("[data-c]"));
    const lineEls = Array.from(root.querySelectorAll<HTMLElement>("[data-l]"));
    const n = chars.length;
    const orig = chars.map((c) => c.textContent ?? "");
    const seed = chars.map(() => Math.random());
    const cx = new Float32Array(n);
    const cy = new Float32Array(n);
    const revertAt = new Float64Array(n);
    const cache: string[] = chars.map(() => "");

    const release = acquirePointer();

    // Fix each letter's width so swapping in glitch glyphs never reflows the line,
    // and cache letter centres (offset* ignores transforms, so this is the rest layout).
    const measure = () => {
      for (const c of chars) c.style.width = "";
      for (let i = 0; i < n; i++) {
        const c = chars[i];
        c.style.width = `${c.offsetWidth}px`;
        const line = c.offsetParent as HTMLElement | null;
        cx[i] = (line?.offsetLeft ?? 0) + c.offsetLeft + c.offsetWidth / 2;
        cy[i] = (line?.offsetTop ?? 0) + c.offsetTop + c.offsetHeight / 2;
      }
    };
    measure();
    void document.fonts?.ready.then(measure);
    const ro = new ResizeObserver(measure);
    ro.observe(root);

    let raf = 0;
    let running = false;
    let idle = 0;

    const rest = () => {
      inner.style.transform = "";
      lineEls.forEach((l) => (l.style.transform = ""));
      for (let i = 0; i < n; i++) {
        chars[i].style.transform = "";
        chars[i].style.opacity = "";
        if (chars[i].textContent !== orig[i]) chars[i].textContent = orig[i];
        cache[i] = "";
      }
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const rect = root.getBoundingClientRect();
      const px = pointer.clientX - rect.left;
      const py = pointer.clientY - rect.top;
      const rx = pointer.relX - rect.left;
      const ry = pointer.relY - rect.top;
      const { presence, hold, burst } = pointer;
      const R = Math.max(window.innerWidth, window.innerHeight) * reach;
      const R2 = R * R;

      // whole block: lean toward the cursor, sink back a little while holding
      inner.style.transform = `translateZ(${(-70 * hold).toFixed(2)}px) rotateX(${(-pointer.y * maxTilt * 0.6).toFixed(3)}deg) rotateY(${(-pointer.x * maxTilt).toFixed(3)}deg)`;

      // each line sits at its own depth and slides against the cursor (parallax)
      for (let li = 0; li < lineEls.length; li++) {
        const dz = depths[Math.min(li, depths.length - 1)] ?? 0;
        lineEls[li].style.transform = `translate3d(${(-pointer.x * dz * 0.25).toFixed(2)}px,${(pointer.y * dz * 0.25).toFixed(2)}px,${dz}px)`;
      }

      for (let i = 0; i < n; i++) {
        const c = chars[i];
        const s = seed[i];
        const dx = cx[i] - px;
        const dy = cy[i] - py;
        const d2 = dx * dx + dy * dy;
        const d = Math.sqrt(d2) || 1;
        const f = Math.exp(-d2 / R2) * presence;

        // glitch glyphs near the cursor
        if (revertAt[i] && now >= revertAt[i]) {
          c.textContent = orig[i];
          revertAt[i] = 0;
        }
        if (scramble && f > 0.5 && !revertAt[i] && orig[i].trim() && Math.random() < 0.04 * f) {
          c.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          revertAt[i] = now + 70 + Math.random() * 90;
        }

        // hover warp: push + swirl + lift toward camera
        let tx = (dx / d) * f * (18 + 10 * s) + (-dy / d) * f * 26;
        let ty = (dy / d) * f * (18 + 10 * s) + (dx / d) * f * 26;
        let tz = f * (70 + 60 * s);
        let rz = f * (dx / R) * 9;
        let sc = 1 + f * 0.16;
        let op = 1;

        // hold: breathe in. letters are pulled toward the cursor in a spiral
        if (hold > 0.001) {
          const k = hold * (0.25 + 0.5 * s);
          tx += -dx * k - dy * hold * 0.2;
          ty += -dy * k + dx * hold * 0.2;
          sc *= 1 - 0.35 * hold;
          op = 1 - 0.5 * hold;
        }

        // release: breathe out. letters are blasted away from where you let go
        if (burst > 0.002) {
          const ex = cx[i] - rx;
          const ey = cy[i] - ry;
          const ed = Math.sqrt(ex * ex + ey * ey) || 1;
          const b2 = burst * burst;
          tx += (ex / ed) * b2 * 320 * (0.4 + s);
          ty += (ey / ed) * b2 * 320 * (0.4 + s);
          tz += burst * 180 * (s - 0.3);
          rz += burst * (s - 0.5) * 40;
        }

        const str =
          Math.abs(tx) + Math.abs(ty) + Math.abs(tz) + Math.abs(rz) + Math.abs(sc - 1) < 0.01
            ? ""
            : `translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,${tz.toFixed(2)}px) rotate(${rz.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
        if (str !== cache[i]) {
          c.style.transform = str;
          cache[i] = str;
        }
        c.style.opacity = op < 0.999 ? op.toFixed(3) : "";
      }

      const activity = presence + hold + burst + Math.abs(pointer.x) + Math.abs(pointer.y);
      if (activity < 0.004) {
        if (++idle > 40) {
          running = false;
          cancelAnimationFrame(raf);
          rest();
        }
      } else idle = 0;
    };

    const wake = () => {
      if (running) return;
      running = true;
      idle = 0;
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", wake, { passive: true });
    window.addEventListener("pointerdown", wake, { passive: true });
    window.addEventListener("pointerup", wake, { passive: true });
    document.documentElement.addEventListener("pointerleave", wake);
    wake();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("pointerup", wake);
      document.documentElement.removeEventListener("pointerleave", wake);
      ro.disconnect();
      rest();
      for (const c of chars) c.style.width = "";
      release();
    };
  }, [reduced, maxTilt, reach, scramble, depths]);

  return (
    <Tag
      ref={rootRef}
      aria-label={plain}
      className={`relative ${className}`}
      style={{
        perspective,
        textShadow: glow ? "0 0 28px rgba(255,255,255,0.35), 0 0 6px rgba(255,255,255,0.25)" : undefined,
      }}
    >
      <span ref={innerRef} aria-hidden className="relative block will-change-transform [transform-style:preserve-3d]">
        {normalised.map((line, li) => (
          <span key={li} data-l className={`relative block whitespace-nowrap [transform-style:preserve-3d] ${line.className}`}>
            {Array.from(line.text).map((ch, ci) => (
              <span key={ci} data-c={li} className="inline-block text-center will-change-transform">
                {ch === " " ? "\u00A0" : ch}
              </span>
            ))}
          </span>
        ))}
      </span>
    </Tag>
  );
}