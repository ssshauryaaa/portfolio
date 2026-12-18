"use client";

import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";

export interface CursorRingProps {
  /** Ring diameter in px. */
  size?: number;
  /** Ring scale while hovering links/buttons/[data-cursor]. */
  hoverScale?: number;
  /** Lerp factor 0-1 (higher = snappier). */
  ease?: number;
}

const INTERACTIVE = "a,button,[role=button],[data-cursor]";

/**
 * Small dot (tracks exactly) + trailing ring (eased). Fine pointers only;
 * renders nothing visible on touch. The native cursor is left alone.
 */
export function CursorRing({ size = 28, hoverScale = 1.9, ease = 0.18 }: CursorRingProps) {
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const ring = ringRef.current;
    const dot = dotRef.current;
    if (!ring || !dot || !window.matchMedia("(pointer: fine)").matches) return;

    const k = reduced ? 1 : ease;
    let tx = 0;
    let ty = 0;
    let rx = 0;
    let ry = 0;
    let scale = 1;
    let targetScale = 1;
    let visible = false;
    let raf = 0;

    const show = (v: boolean) => {
      visible = v;
      ring.style.opacity = dot.style.opacity = v ? "1" : "0";
    };

    const onMove = (e: PointerEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!visible) {
        rx = tx;
        ry = ty;
        show(true);
      }
      dot.style.transform = `translate3d(${tx - 2}px,${ty - 2}px,0)`;
      targetScale = (e.target as Element | null)?.closest(INTERACTIVE) ? hoverScale : 1;
    };
    const onLeave = () => show(false);

    const loop = () => {
      raf = requestAnimationFrame(loop);
      rx += (tx - rx) * k;
      ry += (ty - ry) * k;
      scale += (targetScale - scale) * 0.2;
      ring.style.transform = `translate3d(${rx - size / 2}px,${ry - size / 2}px,0) scale(${scale})`;
    };
    raf = requestAnimationFrame(loop);

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [size, hoverScale, ease, reduced]);

  return (
    <>
      <div
        ref={ringRef}
        aria-hidden
        style={{ width: size, height: size }}
        className="pointer-events-none fixed left-0 top-0 z-[60] rounded-full border border-white/55 opacity-0 transition-opacity duration-200 will-change-transform"
      />
      <div
        ref={dotRef}
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[60] h-1 w-1 rounded-full bg-white opacity-0 transition-opacity duration-200 will-change-transform"
      />
    </>
  );
}
