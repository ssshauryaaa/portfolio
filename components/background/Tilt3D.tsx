"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { acquirePointer, pointer } from "@/lib/pointer-parallax";

export interface Tilt3DProps {
  children: ReactNode;
  /** Max rotation in degrees. */
  maxTilt?: number;
  /** CSS perspective in px. */
  perspective?: number;
  className?: string;
}

/**
 * Leans its children toward the cursor in real 3D (same smoothed pointer as
 * the particle camera, so text and cloud move together). Give nested lines a
 * `translateZ` to separate them in depth.
 */
export function Tilt3D({ children, maxTilt = 7, perspective = 1400, className = "" }: Tilt3DProps) {
  const innerRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const el = innerRef.current;
    if (!el || reduced || !window.matchMedia("(pointer: fine)").matches) return;

    const release = acquirePointer();
    let raf = 0;
    let running = false;
    let lx = Number.NaN;
    let ly = Number.NaN;
    let idle = 0;

    const tick = () => {
      const { x, y } = pointer;
      if (Math.abs(x - lx) > 0.0005 || Math.abs(y - ly) > 0.0005) {
        lx = x;
        ly = y;
        idle = 0;
        // the side nearest the cursor comes toward the viewer
        el.style.transform = `rotateX(${(-y * maxTilt * 0.6).toFixed(3)}deg) rotateY(${(-x * maxTilt).toFixed(3)}deg)`;
      } else if (++idle > 45) {
        running = false;
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (running) return;
      running = true;
      idle = 0;
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", wake, { passive: true });
    document.documentElement.addEventListener("pointerleave", wake);
    wake();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", wake);
      document.documentElement.removeEventListener("pointerleave", wake);
      el.style.transform = "";
      release();
    };
  }, [maxTilt, reduced]);

  return (
    <div className={className} style={{ perspective }}>
      <div ref={innerRef} className="will-change-transform [transform-style:preserve-3d]">
        {children}
      </div>
    </div>
  );
}
