"use client";

import { useEffect, useRef, useState } from "react";
import ScrambleText from "./ScrambleText";
import KeychainShowcase from "./KeychainShowcase";

interface ExperienceSectionProps {
  onScrollTop?: () => void;
}

const NAV_ITEMS = [
  { label: "MAIN", action: "top" as const },
  { label: "WORK", href: "/work" },
  { label: "ABOUT", href: "#about" },
  { label: "GET IN TOUCH", href: "/contact" },
];

const FOOTER_LINKS = [
  { label: "INSTAGRAM", href: "#instagram" },
  { label: "LINKEDIN", href: "#linkedin" },
  { label: "PRIVACY POLICY", href: "#privacy" },
  { label: "NEWSLETTER", href: "#newsletter" },
];

const LEFT_SPOTS = [
  { top: "21%", left: "4%" },
  { top: "76%", left: "6%" },
  { top: "14%", left: "26%" },
  { top: "72%", left: "32%" },
];

const RIGHT_SPOTS = [
  { top: "25%", left: "72%" },
  { top: "74%", left: "76%" },
  { top: "15%", left: "58%" },
  { top: "78%", left: "54%" },
];

function FloatingMicroBlock({
  text,
  spots,
  active,
  delay,
  duration,
  className,
}: {
  text: string;
  spots: Array<{ top: string; left: string }>;
  active: boolean;
  delay: number;
  duration: number;
  className: string;
}) {
  const [spotIdx, setSpotIdx] = useState(0);
  const [visible, setVisible] = useState(true);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    if (!active) return;

    let fadeTimer = 0;
    let moveTimer = 0;

    const scheduleCycle = (initialDelay: number) => {
      fadeTimer = window.setTimeout(() => {
        setVisible(false);
        moveTimer = window.setTimeout(() => {
          setSpotIdx((prev) => (prev + 1) % spots.length);
          setCycle((prev) => prev + 1);
          setVisible(true);
          scheduleCycle(4000);
        }, 750);
      }, initialDelay);
    };

    scheduleCycle(4000 + delay);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(moveTimer);
    };
  }, [active, delay, spots.length]);

  const spot = spots[spotIdx];

  return (
    <div
      aria-hidden="true"
      style={{ top: spot.top, left: spot.left }}
      className={`pointer-events-none absolute font-mono text-[7.5px] leading-[1.35] tracking-[0.06em] uppercase transition-opacity duration-700 ${visible ? "opacity-100" : "opacity-0"
        } ${className}`}
    >
      <ScrambleText
        key={cycle}
        text={text}
        active={active && visible}
        delay={cycle === 0 ? delay : 50}
        duration={duration}
        resolvedClassName="text-[#666666]"
        scrambledClassName="text-[#a3a3a3]"
      />
    </div>
  );
}

export default function ExperienceSection({
  onScrollTop,
}: ExperienceSectionProps) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [soundOn, setSoundOn] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={sectionRef} id="experience" className="relative w-full">
      <section className="relative flex min-h-dvh w-full flex-col justify-between overflow-hidden bg-[#181818] px-4 py-4 select-none sm:px-6 sm:py-5 [@media(pointer:fine)]:cursor-none">
        {/* Subtle floating monospace micro-blocks */}
        <FloatingMicroBlock
          text={"NEW WEB ARTIST\nUI/UX DESIGNER\nAND ANIMATOR"}
          spots={LEFT_SPOTS}
          active={inView}
          delay={150}
          duration={1100}
          className="hidden sm:block"
        />

        <FloatingMicroBlock
          text={"IT IS A NEW\nLANGUAGE, NOT\nA SHORTCUT"}
          spots={RIGHT_SPOTS}
          active={inView}
          delay={300}
          duration={1200}
          className="hidden md:block"
        />

        {/* Top Navigation */}
        <header className="relative z-10 flex w-full items-center justify-between font-mono text-[8.5px] tracking-[0.12em] uppercase sm:text-[9.5px]">
          {NAV_ITEMS.map((item, idx) =>
            item.action === "top" ? (
              <button
                key={item.label}
                type="button"
                onClick={onScrollTop}
                className={`cursor-pointer touch-manipulation transition-colors duration-200 hover:text-[#f5f5f5] [@media(pointer:fine)]:cursor-none ${idx === 0 ? "text-[#b8b8b8]" : "text-[#737373]"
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
            shaurya singh
          </p>

        </div>

        {/* Interactive Keychain Showcase */}
        <main className="relative z-10 my-auto flex w-full flex-col justify-center py-4 sm:py-6">
          <KeychainShowcase />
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
          <div className="flex items-end justify-end">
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
      </section>
    </div>
  );
}
