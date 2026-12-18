"use client";

import { useEffect, useRef, useState } from "react";
import {
  BackgroundScene,
  HoldHint,
  type ParticleFieldHandle,
} from "@/components/background";
import ScrambleText from "./ScrambleText";
import { WarpText } from "./WarpText";

interface ExperienceSectionProps {
  onScrollTop?: () => void;
}

const NAV_ITEMS = [
  { label: "MAIN", action: "top" as const },
  { label: "WORK", href: "#work" },
  { label: "ABOUT", href: "#about" },
  { label: "GET IN TOUCH", href: "#contact" },
];

const FOOTER_LINKS = [
  { label: "INSTAGRAM", href: "#instagram" },
  { label: "LINKEDIN", href: "#linkedin" },
  { label: "PRIVACY POLICY", href: "#privacy" },
  { label: "NEWSLETTER", href: "#newsletter" },
];

export default function ExperienceSection({
  onScrollTop,
}: ExperienceSectionProps) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const particleRef = useRef<ParticleFieldHandle>(null);
  const [inView, setInView] = useState(false);
  const [breathing, setBreathing] = useState(false);
  const [soundOn, setSoundOn] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          particleRef.current?.burst();
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={sectionRef} id="experience" className="relative w-full">
      <BackgroundScene
        ref={particleRef}
        cursor={false}
        className="flex flex-col justify-between px-4 py-4 select-none sm:px-6 sm:py-5 [@media(pointer:fine)]:cursor-none"
      >
        {/* Subtle floating monospace micro-blocks */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[21%] left-[4%] hidden font-mono text-[7.5px] leading-[1.35] tracking-[0.06em] uppercase sm:block"
        >
          <ScrambleText
            text={"NEW MEDIA ARTIST\nGENERATIVE AND\nWEB EXPERIENCES"}
            active={inView}
            delay={150}
            duration={1100}
            resolvedClassName="text-[#666666]"
            scrambledClassName="text-[#a3a3a3]"
          />
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[25%] left-[72%] hidden font-mono text-[7.5px] leading-[1.35] tracking-[0.06em] uppercase md:block"
        >
          <ScrambleText
            text={"IT IS A NEW\nLANGUAGE, NOT\nA SHORTCUT"}
            active={inView}
            delay={300}
            duration={1200}
            resolvedClassName="text-[#666666]"
            scrambledClassName="text-[#a3a3a3]"
          />
        </div>

        {/* Top Navigation */}
        <header className="relative z-10 flex w-full items-center justify-between font-mono text-[8.5px] tracking-[0.12em] uppercase sm:text-[9.5px]">
          {NAV_ITEMS.map((item, idx) =>
            item.action === "top" ? (
              <button
                key={item.label}
                type="button"
                onClick={onScrollTop}
                className={`cursor-pointer touch-manipulation transition-colors duration-200 hover:text-[#f5f5f5] [@media(pointer:fine)]:cursor-none ${
                  idx === 0 ? "text-[#b8b8b8]" : "text-[#737373]"
                }`}
              >
                {item.label}
              </button>
            ) : (
              <a
                key={item.label}
                href={item.href}
                className="cursor-pointer touch-manipulation text-[#737373] transition-colors duration-200 hover:text-[#f5f5f5] [@media(pointer:fine)]:cursor-none"
              >
                {item.label}
              </a>
            )
          )}
        </header>

        {/* Upper-left identity */}
        <div className="relative z-10 mt-8 sm:mt-12">
          <p className="font-sans text-[12px] leading-[1.3] font-medium tracking-[-0.02em] text-[#d4d4d4] sm:text-[13px]">
            antonio pezzella
          </p>
          <p className="font-sans text-[12px] leading-[1.3] tracking-[-0.02em] text-[#666666] sm:text-[13px]">
            aka niceunderground
          </p>
        </div>

        {/* Center hero typography from test/page.tsx */}
        <main className="relative z-10 mx-auto my-auto flex w-full max-w-6xl flex-col justify-center px-2 py-8 sm:px-6 sm:py-10">
          <div className="mb-3 font-mono text-[8px] leading-[1.4] tracking-[0.06em] uppercase sm:mb-4 sm:pl-[22%] sm:text-[8.5px]">
            <ScrambleText
              text={"IDEAS FIRST,\nTECHNOLOGY AS\nRAW MATERIAL"}
              active={inView}
              delay={100}
              duration={1000}
              resolvedClassName="text-[#737373]"
              scrambledClassName="text-[#a3a3a3]"
            />
          </div>

          <WarpText
            as="h2"
            lines={[
              "Artworks that run",
              { text: "on rules, data", className: "pl-[10%] sm:pl-[22%]" },
              { text: "and people.", className: "pl-[3%] sm:pl-[6%]" },
            ]}
            className="text-4xl font-extrabold uppercase italic leading-[0.95] tracking-tighter text-white sm:text-7xl lg:text-8xl"
          />

          <div className="mt-4 font-mono text-[8px] leading-[1.45] tracking-[0.06em] uppercase sm:mt-5 sm:pl-[22%] sm:text-[8.5px]">
            <ScrambleText
              text={"ARTICLES SYSTEMS\nDATA INSTALLATION\nCODE"}
              active={inView}
              delay={450}
              duration={1100}
              resolvedClassName="text-[#737373]"
              scrambledClassName="text-[#a3a3a3]"
            />
          </div>

          <p className="mt-12 max-w-sm self-end text-xs text-white/70 sm:mt-16 sm:text-sm">
            New media artist. Generative and interactive installations, web
            experiences and real-time visuals.
          </p>
        </main>

        {/* Right edge vertical copyright */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-2.5 z-10 hidden -translate-y-1/2 rotate-180 font-mono text-[8px] tracking-[0.14em] text-[#525252] uppercase [writing-mode:vertical-rl] sm:right-4 sm:block"
        >
          © 2026 NICEUNDERGROUND — NAPOLI / TORINO
        </div>

        {/* Bottom controls & footer */}
        <div className="relative z-10 flex flex-col gap-4">
          <div className="flex items-end justify-between">
            <button
              type="button"
              onPointerDown={() => {
                setBreathing(true);
                particleRef.current?.burst();
              }}
              onPointerUp={() => setBreathing(false)}
              onPointerLeave={() => setBreathing(false)}
              onPointerCancel={() => setBreathing(false)}
              className="cursor-pointer touch-manipulation [@media(pointer:fine)]:cursor-none"
            >
              <HoldHint className="transition-colors duration-200 hover:text-white/80 active:text-white">
                {breathing ? "Breathing in..." : "Hold to breathe in, release"}
              </HoldHint>
            </button>

            <button
              type="button"
              onClick={() => setSoundOn((prev) => !prev)}
              aria-pressed={soundOn}
              className="flex cursor-pointer touch-manipulation items-center gap-1.5 font-mono text-[8px] tracking-[0.14em] text-[#737373] uppercase transition-colors duration-200 hover:text-[#e5e5e5] [writing-mode:vertical-rl] sm:text-[9px] [@media(pointer:fine)]:cursor-none"
            >
              <span className="rotate-180">SOUND</span>
              <span className="text-[11px] leading-none text-[#a3a3a3]">
                {soundOn ? "≈" : "~"}
              </span>
            </button>
          </div>

          <footer className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-2 font-mono text-[8px] tracking-[0.12em] text-[#9a9a9a] uppercase sm:text-[9px]">
            {FOOTER_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="cursor-pointer touch-manipulation transition-colors duration-200 hover:text-[#f5f5f5] [@media(pointer:fine)]:cursor-none"
              >
                {link.label}
              </a>
            ))}
          </footer>
        </div>
      </BackgroundScene>
    </div>
  );
}
