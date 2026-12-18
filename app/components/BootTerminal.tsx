"use client";

import { useEffect, useState } from "react";
import ScrambleText from "./ScrambleText";

const BOOT_LINES = [
  "TECHNOLOGY AS RAW MATERIAL",
  "RULES. DATA. PEOPLE",
  "EXPERIMENT > FORMULA",
  "IDEA PICKS THE TOOLS",
];

const BAR_WIDTH = 24;
const BOOT_DURATION_MS = 1600;

export default function BootTerminal() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;
    let startTime: number | null = null;

    const step = (timestamp: number) => {
      if (startTime === null) {
        startTime = timestamp;
      }

      const elapsed = timestamp - startTime;
      const ratio = Math.min(elapsed / BOOT_DURATION_MS, 1);
      const nextProgress = Math.round(ratio * 100);
      setProgress(nextProgress);

      if (ratio < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const filledBlocks = Math.round((progress / 100) * BAR_WIDTH);
  const emptyBlocks = BAR_WIDTH - filledBlocks;
  const percentLabel = `${String(progress).padStart(3, "0")}%`;
  const bootReady = progress >= 100;

  return (
    <div className="pointer-events-none absolute right-4 bottom-4 left-4 max-w-full font-mono text-[8px] leading-[1.55] tracking-[0.04em] uppercase min-[380px]:text-[9px] sm:right-auto sm:bottom-6 sm:left-6 sm:text-[10px]">
      <div>
        <span className="text-[#737373]">ANTONIO@NICEUNDERGROUND:~$ </span>
        <span className="text-[#c4c4c4]">./BOOT --EXPERIENCE</span>
      </div>

      {BOOT_LINES.map((line, index) => (
        <div key={line} className="text-[#737373]">
          <span>[ OK ] </span>
          <ScrambleText
            text={line}
            duration={950}
            delay={index * 110}
            resolvedClassName="text-[#737373]"
            scrambledClassName="text-[#525252]"
          />
        </div>
      ))}

      <div className="flex items-center">
        <span className="text-[#737373]">[</span>
        <span className="bg-gradient-to-r from-[#c89b9b] via-[#d2ccb0] to-[#d9d9d9] bg-clip-text text-transparent">
          {"█".repeat(filledBlocks)}
        </span>
        <span className="text-transparent">{"\u00A0".repeat(emptyBlocks)}</span>
        <span className="text-[#737373]">]</span>
        <span className="ml-1.5 text-[#b8b8b8] tabular-nums">
          {percentLabel}
        </span>
      </div>

      <div className="min-h-[1.55em] text-[#b8b8b8]">
        {bootReady && (
          <>
            <span className="text-[#8a8a8a]">[ OK ] </span>
            <ScrambleText
              text="READY — PRESS ENTER"
              duration={750}
              resolvedClassName="text-[#b8b8b8]"
              scrambledClassName="text-[#737373]"
            />
          </>
        )}
      </div>
    </div>
  );
}
