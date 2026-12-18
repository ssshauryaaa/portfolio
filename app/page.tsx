"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import CustomCursor from "./components/CustomCursor";

interface TimeState {
  date: string;
  time: string;
  utcOffset: string;
}

function formatNow(): TimeState {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");
  const millis = String(now.getMilliseconds()).padStart(3, "0");

  const offsetMinutes = -now.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absOffset = Math.abs(offsetMinutes);
  const offsetHours = String(Math.floor(absOffset / 60)).padStart(2, "0");
  const offsetMins = String(absOffset % 60).padStart(2, "0");

  return {
    date: `${year}.${month}.${day}`,
    time: `${hours}:${minutes}:${seconds}.${millis}`,
    utcOffset: `UTC${sign}${offsetHours}:${offsetMins}`,
  };
}

const BOOT_LINES = [
  "TECHNOLOGY AS RAW MATERIAL",
  "RULES. DATA. PEOPLE",
  "EXPERIMENT > FORMULA",
  "IDEA PICKS THE TOOLS",
];

export default function Home() {
  const [clock, setClock] = useState<TimeState | null>(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setClock(formatNow());
    });
    const interval = setInterval(() => {
      setClock(formatNow());
    }, 37);
    return () => {
      cancelAnimationFrame(frame);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter") {
        setEntered(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-black text-[#e5e5e5] select-none [@media(pointer:fine)]:cursor-none">
      <CustomCursor />
      {/* Top-left reality timestamp */}
      <div className="pointer-events-none absolute top-5 left-5 sm:top-6 sm:left-6 font-mono text-[10px] leading-[1.45] tracking-[0.06em] uppercase">
        <div className="text-[#c4c4c4]">TIME IN REALITY</div>
        <div className="text-[#737373] tabular-nums">
          {clock ? clock.date : "----.--.--"}
        </div>
      </div>

      {/* Top-right live clock */}
      <div className="pointer-events-none absolute top-5 right-5 sm:top-6 sm:right-6 text-right font-mono text-[10px] leading-[1.45] tracking-[0.06em] uppercase">
        <div className="text-[#d4d4d4] tabular-nums">
          {clock ? clock.time : "--:--:--.---"}
        </div>
        <div className="text-[#737373] tabular-nums">
          {clock ? clock.utcOffset : "UTC+00:00"}
        </div>
      </div>

      {/* Center hero */}
      <main className="flex flex-col items-center justify-center px-6 text-center">
        <h1 className="font-sans text-[38px] font-bold leading-none tracking-[-0.045em] text-[#dcdcdc] sm:text-[46px]">
          niceunderground
        </h1>

        <button
          type="button"
          onClick={() => setEntered(true)}
          aria-pressed={entered}
          className="group mt-6 flex h-[44px] w-[224px] cursor-pointer items-center justify-between border-l-2 border-[#e5e5e5] bg-[#121212] px-5 transition-colors duration-200 hover:bg-[#1a1a1a] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#e5e5e5] [@media(pointer:fine)]:cursor-none"
        >
          <span className="font-mono text-[10px] tracking-[0.18em] text-[#dcdcdc] uppercase">
            {entered ? "ENTERING" : "ENTER"}
          </span>
          <ArrowRight
            className="h-3.5 w-3.5 text-[#a3a3a3] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-[#e5e5e5]"
            strokeWidth={1.5}
          />
        </button>

        <p className="mt-4 font-mono text-[9px] tracking-[0.16em] text-[#666666] uppercase">
          HEADPHONES RECOMMENDED
        </p>
      </main>

      {/* Bottom-left terminal boot sequence */}
      <div className="pointer-events-none absolute bottom-5 left-5 sm:bottom-6 sm:left-6 font-mono text-[9.5px] leading-[1.55] tracking-[0.04em] uppercase sm:text-[10px]">
        <div>
          <span className="text-[#737373]">ANTONIO@NICEUNDERGROUND:~$ </span>
          <span className="text-[#c4c4c4]">./BOOT --EXPERIENCE</span>
        </div>

        {BOOT_LINES.map((line) => (
          <div key={line} className="text-[#737373]">
            <span>[ OK ] </span>
            <span>{line}</span>
          </div>
        ))}

        <div className="flex items-center">
          <span className="text-[#737373]">[</span>
          <span className="bg-gradient-to-r from-[#c89b9b] via-[#d2ccb0] to-[#d9d9d9] bg-clip-text text-transparent">
            ████████████████████████
          </span>
          <span className="text-[#737373]">]</span>
          <span className="ml-1.5 text-[#b8b8b8]">100%</span>
        </div>

        <div className="text-[#b8b8b8]">
          <span className="text-[#8a8a8a]">[ OK ] </span>
          <span>READY — PRESS ENTER</span>
        </div>
      </div>
    </div>
  );
}
