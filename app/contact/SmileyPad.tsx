"use client";

import React, { useEffect, useState } from "react";

export const PAD_ICONS = [
  "SMILEY",
  "SPARKLES",
  "FORWARD",
  "GLOBE",
  "WAVEFORM",
  "RADAR",
  "VOLTAGE",
] as const;

export type PadIconName = (typeof PAD_ICONS)[number];

interface SmileyPadProps {
  onCycle?: (nextName: PadIconName) => void;
}

export default function SmileyPad({ onCycle }: SmileyPadProps) {
  const [iconIndex, setIconIndex] = useState(0);
  const [phase, setPhase] = useState<"idle" | "out" | "in">("idle");
  const [winking, setWinking] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setTick((t) => t + 1);
    }, 380);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setWinking((w) => !w);
    }, 2200);
    return () => clearInterval(id);
  }, []);

  const handleClick = () => {
    if (phase === "out") return;
    const nextIdx = (iconIndex + 1) % PAD_ICONS.length;
    onCycle?.(PAD_ICONS[nextIdx]);

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      setIconIndex(nextIdx);
      return;
    }

    setPhase("out");
    setTimeout(() => {
      setIconIndex(nextIdx);
      setPhase("in");
      setTimeout(() => setPhase("idle"), 180);
    }, 130);
  };

  const current = PAD_ICONS[iconIndex];
  const scaleClass =
    phase === "out" ? "scale-0" : phase === "in" ? "scale-105" : "scale-100";

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={`Animated pad icon: ${current}. Click to cycle.`}
      className="flex aspect-square items-center justify-center rounded-[16px] border border-[var(--cb-border)] bg-[var(--cb-panel)] text-[var(--cb-text)] transition-all duration-[250ms] hover:border-[var(--cb-accent)] active:scale-95 motion-reduce:transition-none [@media(pointer:fine)]:cursor-none"
    >
      <div
        className={`flex items-center justify-center transition-transform duration-150 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${scaleClass}`}
      >
        {current === "SMILEY" && (
          <svg
            viewBox="0 0 80 80"
            className="h-16 w-16 sm:h-20 sm:w-20"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.2"
            strokeLinecap="round"
          >
            {/* Left Pac-Man pie eye */}
            <path
              d="M31 24 A6 8 0 1 0 31 34 L27 29 Z"
              fill="currentColor"
              stroke="none"
            />
            {/* Right Pac-Man pie eye (winks!) */}
            {winking ? (
              <path d="M47 29h10" strokeWidth="3.2" />
            ) : (
              <path
                d="M49 24 A6 8 0 1 1 49 34 L53 29 Z"
                fill="currentColor"
                stroke="none"
              />
            )}
            {/* Wide smile with serif end caps */}
            <path d="M16 44c4 16 15 22 24 22s20-6 24-22" />
            <path d="M12.5 44h7M60.5 44h7" strokeWidth="2.8" />
          </svg>
        )}

        {current === "SPARKLES" && (
          <svg
            viewBox="0 0 80 80"
            className="h-16 w-16 sm:h-20 sm:w-20"
            fill="currentColor"
          >
            {/* Large 4-point star */}
            <path
              d="M31 12 L34.5 27.5 L50 31 L34.5 34.5 L31 50 L27.5 34.5 L12 31 L27.5 27.5 Z"
              className="origin-[31px_31px] transition-transform duration-300 motion-reduce:transition-none"
              style={{
                transform: tick % 2 === 0 ? "scale(1)" : "scale(0.84)",
              }}
            />
            {/* Small 4-point star */}
            <path
              d="M54 34 L56.4 45.6 L68 48 L56.4 50.4 L54 62 L51.6 50.4 L40 48 L51.6 45.6 Z"
              className="origin-[54px_48px] transition-transform duration-300 motion-reduce:transition-none"
              style={{
                transform: tick % 2 === 1 ? "scale(1.08)" : "scale(0.76)",
              }}
            />
          </svg>
        )}

        {current === "FORWARD" && (
          <svg
            viewBox="0 0 80 80"
            className="h-16 w-16 sm:h-20 sm:w-20"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          >
            {[0, 1, 2].map((i) => {
              const offset = i * 9;
              const active = tick % 4 === i;
              return (
                <polygon
                  key={i}
                  points={`${16 + offset},25 ${36 + offset},40 ${16 + offset},55`}
                  fill={active ? "currentColor" : "var(--cb-panel)"}
                  className="transition-colors duration-200 motion-reduce:transition-none"
                />
              );
            })}
            <polygon
              points="43,25 63,40 43,55"
              fill="currentColor"
              className="transition-transform duration-200 motion-reduce:transition-none"
              style={{
                transform: tick % 4 === 3 ? "translateX(3px)" : "translateX(0)",
              }}
            />
          </svg>
        )}

        {current === "GLOBE" && (
          <svg
            viewBox="0 0 80 80"
            className="h-16 w-16 transition-transform duration-500 motion-reduce:transition-none sm:h-20 sm:w-20"
            style={{
              transform: `rotate(${tick % 2 === 0 ? -12 : 12}deg)`,
            }}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
          >
            <circle cx="40" cy="40" r="24" />
            <ellipse
              cx="40"
              cy="40"
              rx={tick % 2 === 0 ? 11 : 15}
              ry="24"
              className="transition-all duration-500 motion-reduce:transition-none"
            />
            <line x1="16" y1="40" x2="64" y2="40" />
            <path d="M20 27c6 3.5 13 5 20 5s14-1.5 20-5" />
            <path d="M20 53c6-3.5 13-5 20-5s14 1.5 20 5" />
          </svg>
        )}

        {current === "WAVEFORM" && (
          <svg
            viewBox="0 0 80 80"
            className="h-16 w-16 sm:h-20 sm:w-20"
            fill="currentColor"
          >
            {[0, 1, 2, 3, 4].map((bar) => {
              const heights = [18, 34, 46, 28, 22];
              const h = heights[(bar + tick) % heights.length];
              const y = 40 - h / 2;
              return (
                <rect
                  key={bar}
                  x={17 + bar * 10}
                  y={y}
                  width="6"
                  height={h}
                  rx="3"
                  className="transition-all duration-200 motion-reduce:transition-none"
                />
              );
            })}
          </svg>
        )}

        {current === "RADAR" && (
          <svg
            viewBox="0 0 80 80"
            className="h-16 w-16 transition-transform duration-300 motion-reduce:transition-none sm:h-20 sm:w-20"
            style={{ transform: `rotate(${(tick * 45) % 360}deg)` }}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          >
            <circle cx="40" cy="40" r="22" />
            <circle cx="40" cy="40" r="9" />
            <line x1="40" y1="11" x2="40" y2="23" />
            <line x1="40" y1="57" x2="40" y2="69" />
            <line x1="11" y1="40" x2="23" y2="40" />
            <line x1="57" y1="40" x2="69" y2="40" />
          </svg>
        )}

        {current === "VOLTAGE" && (
          <svg
            viewBox="0 0 80 80"
            className="h-16 w-16 transition-transform duration-200 motion-reduce:transition-none sm:h-20 sm:w-20"
            style={{
              transform: tick % 2 === 0 ? "scale(1.06)" : "scale(0.94)",
            }}
            fill="currentColor"
          >
            <path d="M44 12 L20 44 H38 L34 68 L60 34 H42 Z" />
          </svg>
        )}
      </div>
    </button>
  );
}
