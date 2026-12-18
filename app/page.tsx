"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import Lenis from "lenis";
import CustomCursor from "./components/CustomCursor";
import ScrambleText from "./components/ScrambleText";
import BootTerminal from "./components/BootTerminal";
import ExperienceSection from "./components/ExperienceSection";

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

export default function Home() {
  const [clock, setClock] = useState<TimeState | null>(null);
  const [entered, setEntered] = useState(false);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.3,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });
    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const handleEnter = useCallback(() => {
    setEntered(true);
    if (lenisRef.current) {
      lenisRef.current.scrollTo("#experience", {
        duration: 1.4,
      });
    } else {
      document
        .getElementById("experience")
        ?.scrollIntoView({ behavior: "smooth" });
    }
  }, []);

  const handleScrollTop = useCallback(() => {
    setEntered(false);
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { duration: 1.2 });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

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
        handleEnter();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleEnter]);

  return (
    <div className="relative w-full overflow-x-hidden bg-black text-[#e5e5e5] select-none [@media(pointer:fine)]:cursor-none">
      <CustomCursor />

      <section className="relative flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden bg-black">
      {/* Top-left reality timestamp */}
      <div className="pointer-events-none absolute top-4 left-4 sm:top-6 sm:left-6 font-mono text-[9px] sm:text-[10px] leading-[1.45] tracking-[0.06em] uppercase">
        <div className="text-[#c4c4c4]">TIME IN REALITY</div>
        <div className="text-[#737373] tabular-nums">
          {clock ? clock.date : "----.--.--"}
        </div>
      </div>

      {/* Top-right live clock */}
      <div className="pointer-events-none absolute top-4 right-4 sm:top-6 sm:right-6 text-right font-mono text-[9px] sm:text-[10px] leading-[1.45] tracking-[0.06em] uppercase">
        <div className="text-[#d4d4d4] tabular-nums">
          {clock ? clock.time : "--:--:--.---"}
        </div>
        <div className="text-[#737373] tabular-nums">
          {clock ? clock.utcOffset : "UTC+00:00"}
        </div>
      </div>

      {/* Center hero */}
      <main className="flex w-full flex-col items-center justify-center px-6 pt-12 pb-32 text-center sm:py-0">
        <h1 className="font-sans text-[clamp(3rem,12vw,5.25rem)] font-bold leading-[1.02] tracking-[-0.045em] text-white drop-shadow-[0_0_24px_rgba(255,255,255,0.22)]">
          <ScrambleText
            text={"hi im\nshaurya"}
            duration={1100}
            resolvedClassName="text-white"
            scrambledClassName="text-[#a3a3a3]"
          />
        </h1>

        <button
          type="button"
          onClick={handleEnter}
          aria-pressed={entered}
          className="group relative mt-6 flex h-[44px] w-full max-w-[224px] cursor-pointer touch-manipulation items-center justify-between overflow-hidden border-l-2 border-[#e5e5e5] bg-[#121212] px-5 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#e5e5e5] [@media(pointer:fine)]:cursor-none"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 origin-right scale-x-0 bg-[#f5f2ea] transition-transform duration-700 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:origin-left group-hover:scale-x-100 group-active:origin-left group-active:scale-x-100"
          />
          <span className="relative z-10 font-mono text-[10px] tracking-[0.18em] text-[#e5e5e5] uppercase mix-blend-difference">
            {entered ? "ENTERING" : "ENTER"}
          </span>
          <ArrowRight
            className="relative z-10 h-3.5 w-3.5 text-[#d4d4d4] mix-blend-difference transition-transform duration-700 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:translate-x-0.5 group-active:translate-x-0.5"
            strokeWidth={1.5}
          />
        </button>

        <p className="mt-4 font-mono text-[8.5px] sm:text-[9px] tracking-[0.16em] text-[#666666] uppercase">
          HEADPHONES RECOMMENDED
        </p>
      </main>

      {/* Bottom-left terminal boot sequence */}
      <BootTerminal />
      </section>

      <ExperienceSection onScrollTop={handleScrollTop} />
    </div>
  );
}
