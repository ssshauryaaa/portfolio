"use client";

import { useEffect, useRef, useState } from "react";

export default function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  const [visible, setVisible] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [pressed, setPressed] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(pointer: fine)");
    if (!mediaQuery.matches) return;

    const target = { x: -100, y: -100 };
    const ring = { x: -100, y: -100 };
    let rafId = 0;
    let isVisible = false;

    const updateHoverState = (el: EventTarget | null) => {
      if (!(el instanceof Element)) {
        setHovering(false);
        return;
      }
      const interactive = el.closest(
        'a, button, [role="button"], input, textarea, select'
      );
      setHovering(Boolean(interactive));
    };

    const handleMouseMove = (e: MouseEvent) => {
      target.x = e.clientX;
      target.y = e.clientY;

      if (!isVisible) {
        isVisible = true;
        ring.x = e.clientX;
        ring.y = e.clientY;
        setVisible(true);
      }

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${target.x}px, ${target.y}px, 0) translate(-50%, -50%)`;
      }

      updateHoverState(e.target);
    };

    const handleMouseDown = () => setPressed(true);
    const handleMouseUp = () => setPressed(false);
    const handleMouseLeave = () => {
      isVisible = false;
      setVisible(false);
    };

    const animate = () => {
      ring.x += (target.x - ring.x) * 0.16;
      ring.y += (target.y - ring.y) * 0.16;

      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ring.x}px, ${ring.y}px, 0) translate(-50%, -50%)`;
      }

      rafId = requestAnimationFrame(animate);
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mouseup", handleMouseUp);
    document.addEventListener("mouseleave", handleMouseLeave);
    rafId = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
      document.removeEventListener("mouseleave", handleMouseLeave);
      cancelAnimationFrame(rafId);
    };
  }, []);

  const ringScale = pressed ? "scale-75" : hovering ? "scale-125" : "scale-100";
  const ringBorder = hovering ? "border-white/75" : "border-white/40";
  const dotScale = pressed ? "scale-75" : "scale-100";

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-50 mix-blend-difference transition-opacity duration-200 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      {/* Trailing outer ring */}
      <div
        ref={ringRef}
        className="fixed top-0 left-0 will-change-transform"
      >
        <div
          className={`h-7 w-7 rounded-full border transition-[transform,border-color] duration-200 ease-out ${ringScale} ${ringBorder}`}
        />
      </div>

      {/* Leading inner dot */}
      <div
        ref={dotRef}
        className="fixed top-0 left-0 will-change-transform"
      >
        <div
          className={`h-1.5 w-1.5 rounded-full bg-[#e5e5e5] transition-transform duration-150 ease-out ${dotScale}`}
        />
      </div>
    </div>
  );
}
