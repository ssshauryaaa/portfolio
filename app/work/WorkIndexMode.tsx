"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { Flip } from "gsap/Flip";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { PROJECTS, type ProjectEntry } from "@/data/projects";
import ScrambleText from "../components/ScrambleText";
import type { CardRectMap } from "./WorkCanvas";

gsap.registerPlugin(Flip);

interface WorkIndexModeProps {
  webglSupported: boolean;
  reducedMotion: boolean;
  transitionFromRects?: CardRectMap | null;
  onSwitchToSphere?: () => void;
}

const CATEGORIES = [
  "ALL",
  ...Array.from(new Set(PROJECTS.map((p) => p.category))),
];

/**
 * 12-column editorial span pattern:
 * Row A: 7 + 5 = 12
 * Row B: 4 + 4 + 4 = 12
 * Row C: 5 + 7 = 12
 * Row D: 4 + 4 + 4 = 12
 * Falls back cleanly on trailing remainder items so there are no holes.
 */
function getEditorialColSpan(idx: number, total: number): string {
  if (total === 1) return "lg:col-span-12";
  const pattern = [7, 5, 4, 4, 4, 5, 7, 4, 4, 4, 7, 5];
  const span = pattern[idx % pattern.length];

  // Ensure the very last row doesn't leave an awkward gap when filtered
  const remainder = total - idx;
  if (remainder === 1 && idx % 2 === 0 && total < 4) {
    return "lg:col-span-12";
  }

  switch (span) {
    case 7:
      return "lg:col-span-7";
    case 5:
      return "lg:col-span-5";
    default:
      return "lg:col-span-4";
  }
}

export default function WorkIndexMode({
  webglSupported,
  reducedMotion,
  transitionFromRects,
  onSwitchToSphere,
}: WorkIndexModeProps) {
  const [activeCategory, setActiveCategory] = useState("ALL");
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [rgbPulseSlug, setRgbPulseSlug] = useState<string | null>(null);
  const [isTouch, setIsTouch] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(pointer: coarse)").matches
      : false
  );

  const gridRef = useRef<HTMLDivElement>(null);
  const bgGlowRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Map<string, HTMLAnchorElement>>(new Map());
  const imgRefs = useRef<Map<string, HTMLImageElement>>(new Map());
  const flipStateRef = useRef<Flip.FlipState | null>(null);
  const revealedSetRef = useRef<Set<string>>(new Set());

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: PROJECTS.length };
    for (const p of PROJECTS) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, []);

  const filteredProjects = useMemo(
    () =>
      activeCategory === "ALL"
        ? PROJECTS
        : PROJECTS.filter((p) => p.category === activeCategory),
    [activeCategory]
  );

  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const onChange = (e: MediaQueryListEvent) => setIsTouch(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Morph cards from their SPHERE screen positions when switching from SPHERE -> INDEX
  useLayoutEffect(() => {
    if (!transitionFromRects || reducedMotion) return;

    cardRefs.current.forEach((el, slug) => {
      const from = transitionFromRects[slug];
      if (!from) {
        gsap.fromTo(
          el,
          { opacity: 0, y: 24 },
          { opacity: 1, y: 0, duration: 0.5, ease: "power3.out", clearProps: "transform,opacity" }
        );
        return;
      }
      const to = el.getBoundingClientRect();
      if (to.width <= 0 || to.height <= 0) return;

      const dx = from.x + from.w / 2 - (to.left + to.width / 2);
      const dy = from.y + from.h / 2 - (to.top + to.height / 2);
      const sx = from.w / to.width;
      const sy = from.h / to.height;

      gsap.fromTo(
        el,
        { x: dx, y: dy, scaleX: sx, scaleY: sy, opacity: 0.75 },
        {
          x: 0,
          y: 0,
          scaleX: 1,
          scaleY: 1,
          opacity: 1,
          duration: 0.65,
          ease: "power3.out",
          clearProps: "transform,opacity",
        }
      );
    });
  }, [transitionFromRects, reducedMotion]);

  // GSAP Flip animation when category filter changes
  const handleFilterChange = (category: string) => {
    if (category === activeCategory) return;
    if (!reducedMotion && gridRef.current) {
      const items = Array.from(cardRefs.current.values());
      flipStateRef.current = Flip.getState(items);
    }
    setActiveCategory(category);
  };

  useLayoutEffect(() => {
    if (!flipStateRef.current || reducedMotion) return;
    const state = flipStateRef.current;
    flipStateRef.current = null;

    Flip.from(state, {
      duration: 0.55,
      ease: "power3.inOut",
      stagger: 0.03,
      absolute: true,
      onEnter: (elements) =>
        gsap.fromTo(
          elements,
          { opacity: 0, scale: 0.94 },
          { opacity: 1, scale: 1, duration: 0.4, ease: "power2.out" }
        ),
      onLeave: (elements) =>
        gsap.to(elements, { opacity: 0, scale: 0.94, duration: 0.25 }),
    });
  }, [filteredProjects, reducedMotion]);

  // Staggered clip-path wipe + image scale settle on scroll-in
  useEffect(() => {
    const cards = Array.from(cardRefs.current.entries());
    if (cards.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const newlyVisible = entries
          .filter((e) => e.isIntersecting)
          .map((e) => e.target as HTMLAnchorElement);

        if (newlyVisible.length === 0) return;

        newlyVisible.forEach((el, idx) => {
          const slug = el.dataset.slug;
          if (!slug || revealedSetRef.current.has(slug)) return;
          revealedSetRef.current.add(slug);
          observer.unobserve(el);

          const img = imgRefs.current.get(slug);
          if (reducedMotion) {
            gsap.fromTo(
              el,
              { opacity: 0 },
              { opacity: 1, duration: 0.35, delay: idx * 0.04 }
            );
            return;
          }

          gsap.fromTo(
            el,
            { clipPath: "inset(100% 0% 0% 0%)", opacity: 0.4 },
            {
              clipPath: "inset(0% 0% 0% 0%)",
              opacity: 1,
              duration: 0.75,
              delay: idx * 0.06,
              ease: "power3.out",
              clearProps: "clipPath,opacity",
            }
          );

          if (img) {
            gsap.fromTo(
              img,
              { scale: 1.15 },
              {
                scale: 1,
                duration: 0.9,
                delay: idx * 0.06,
                ease: "power3.out",
                clearProps: "transform",
              }
            );
          }
        });
      },
      { threshold: 0.08 }
    );

    cards.forEach(([slug, el]) => {
      if (!revealedSetRef.current.has(slug)) {
        observer.observe(el);
      }
    });

    return () => observer.disconnect();
  }, [filteredProjects, reducedMotion]);

  // Background grid illumination around cursor
  useEffect(() => {
    if (isTouch || reducedMotion) return;

    const onMove = (e: MouseEvent) => {
      if (bgGlowRef.current) {
        bgGlowRef.current.style.setProperty("--gx", `${e.clientX}px`);
        bgGlowRef.current.style.setProperty("--gy", `${e.clientY}px`);
      }
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, [isTouch, reducedMotion]);

  // Scroll-speed skew & subtle image parallax
  useEffect(() => {
    if (isTouch || reducedMotion) return;

    let lastY = window.scrollY;
    let currentSkew = 0;
    let rafId = 0;

    const tick = () => {
      const y = window.scrollY;
      const delta = y - lastY;
      lastY = y;

      const targetSkew = Math.max(-2.2, Math.min(2.2, delta * 0.08));
      currentSkew += (targetSkew - currentSkew) * 0.14;

      if (gridRef.current && Math.abs(currentSkew) > 0.01) {
        gridRef.current.style.transform = `skewY(${currentSkew.toFixed(3)}deg)`;
      } else if (gridRef.current) {
        gridRef.current.style.transform = "";
      }

      // Subtle per-card image parallax
      const vh = window.innerHeight || 1;
      imgRefs.current.forEach((img, slug) => {
        if (hoveredSlug === slug) return;
        const card = cardRefs.current.get(slug);
        if (!card) return;
        const rect = card.getBoundingClientRect();
        const centerOffset = (rect.top + rect.height / 2 - vh / 2) / vh;
        const shiftY = Math.max(-14, Math.min(14, centerOffset * -18));
        img.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0)`;
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [hoveredSlug, isTouch, reducedMotion]);

  const handleCardMouseEnter = (project: ProjectEntry) => {
    setHoveredSlug(project.slug);
    if (!isTouch && !reducedMotion) {
      setRgbPulseSlug(project.slug);
      window.setTimeout(() => {
        setRgbPulseSlug((prev) => (prev === project.slug ? null : prev));
      }, 360);
    }
  };

  const handleCardMouseMove = (
    e: React.MouseEvent<HTMLAnchorElement>,
    project: ProjectEntry
  ) => {
    if (isTouch || reducedMotion) return;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const px = (x / rect.width - 0.5) * 2;
    const py = (y / rect.height - 0.5) * 2;

    el.style.setProperty("--mx", `${x}px`);
    el.style.setProperty("--my", `${y}px`);
    el.style.setProperty("--accent", project.accent);
    el.style.transform = `perspective(900px) rotateX(${(-py * 4.5).toFixed(
      2
    )}deg) rotateY(${(px * 5.5).toFixed(2)}deg) translateZ(6px)`;
  };

  const handleCardMouseLeave = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const el = e.currentTarget;
    const slug = el.dataset.slug;
    setHoveredSlug((prev) => (prev === slug ? null : prev));
    el.style.transform = "";
  };

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden bg-[#030303] text-[#e5e5e5] [@media(pointer:fine)]:cursor-none">
      {/* Faint background grid lines that light up around the cursor */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-40"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
        }}
      />
      {!isTouch && !reducedMotion && (
        <div
          ref={bgGlowRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            maskImage:
              "radial-gradient(280px circle at var(--gx, -500px) var(--gy, -500px), black 0%, transparent 100%)",
            WebkitMaskImage:
              "radial-gradient(280px circle at var(--gx, -500px) var(--gy, -500px), black 0%, transparent 100%)",
          }}
        />
      )}

      {/* Top Navigation & Mode Toggle */}
      <header
        style={{
          paddingTop: "max(1rem, env(safe-area-inset-top))",
          paddingLeft: "max(1rem, env(safe-area-inset-left))",
          paddingRight: "max(1rem, env(safe-area-inset-right))",
        }}
        className="relative z-20 flex w-full flex-wrap items-center justify-between gap-3 font-mono text-[10px] tracking-[0.14em] uppercase sm:px-6"
      >
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 text-[#9a9a9a] transition-colors hover:text-white focus:outline-none focus-visible:ring-1 focus-visible:ring-white sm:min-h-0 [@media(pointer:fine)]:cursor-none"
          >
            <ArrowLeft className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
            <span>MAIN</span>
          </Link>
          <span className="text-[#525252]">/</span>
          <span className="text-white">INDEX</span>
        </div>

        {/* Segmented Control: SPHERE | INDEX */}
        {webglSupported && onSwitchToSphere && (
          <div
            role="group"
            aria-label="Gallery view mode"
            className="inline-flex items-center border border-white/15 bg-black/70 p-0.5 backdrop-blur-md"
          >
            <button
              type="button"
              onClick={onSwitchToSphere}
              className="min-h-[36px] cursor-pointer px-3 py-1 font-mono text-[9.5px] tracking-[0.14em] text-[#8a8a8a] uppercase transition-colors hover:text-white focus:outline-none focus-visible:ring-1 focus-visible:ring-white sm:min-h-0 [@media(pointer:fine)]:cursor-none"
            >
              SPHERE
            </button>
            <button
              type="button"
              aria-pressed="true"
              className="min-h-[36px] cursor-pointer bg-[#f5f2ea] px-3 py-1 font-mono text-[9.5px] font-semibold tracking-[0.14em] text-black uppercase focus:outline-none focus-visible:ring-1 focus-visible:ring-white sm:min-h-0 [@media(pointer:fine)]:cursor-none"
            >
              INDEX
            </button>
          </div>
        )}

        <Link
          href="/contact"
          className="inline-flex min-h-[44px] cursor-pointer items-center text-[#9a9a9a] transition-colors hover:text-white focus:outline-none focus-visible:ring-1 focus-visible:ring-white sm:min-h-0 [@media(pointer:fine)]:cursor-none"
        >
          GET IN TOUCH
        </Link>
      </header>

      {/* Editorial Header + Category Filter Chips */}
      <main className="relative z-10 mx-auto max-w-7xl px-4 pt-8 pb-20 sm:px-6 sm:pt-12">
        <div className="flex flex-col justify-between gap-6 border-b border-white/10 pb-6 md:flex-row md:items-end">
          <div>
            <div className="font-mono text-[10px] tracking-[0.14em] text-[#737373] uppercase">
              SELECTED ARCHIVE — {String(filteredProjects.length).padStart(3, "0")} ENTRIES
            </div>
            <h1 className="mt-1.5 font-sans text-3xl font-bold tracking-[-0.04em] text-white sm:text-5xl">
              Work Index
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="Filter projects by category"
            className="flex flex-wrap gap-2"
          >
            {CATEGORIES.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleFilterChange(cat)}
                  className={`min-h-[38px] cursor-pointer border px-3 py-1 font-mono text-[9.5px] tracking-[0.12em] uppercase transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-white sm:min-h-0 [@media(pointer:fine)]:cursor-none ${
                    active
                      ? "border-[#f5f2ea] bg-[#f5f2ea] text-black"
                      : "border-white/15 bg-black/50 text-[#8a8a8a] hover:border-white/40 hover:text-white"
                  }`}
                >
                  <span>{cat}</span>
                  <span className="ml-1.5 opacity-60 tabular-nums">
                    ({categoryCounts[cat]})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 12-Column Editorial Grid */}
        <div
          ref={gridRef}
          className="mt-8 grid grid-cols-1 gap-5 transition-transform duration-150 ease-out sm:grid-cols-2 lg:grid-cols-12"
        >
          {filteredProjects.map((project, idx) => {
            const globalIdx = PROJECTS.findIndex((p) => p.slug === project.slug);
            const numStr = String(globalIdx + 1).padStart(3, "0");
            const yearStr = project.date.split(".")[0];
            const isHovered = hoveredSlug === project.slug;
            const isDimmed = hoveredSlug !== null && !isHovered;
            const hasRgbPulse = rgbPulseSlug === project.slug;
            const colSpan = getEditorialColSpan(idx, filteredProjects.length);

            return (
              <Link
                key={project.slug}
                href={`/work/${project.slug}`}
                data-slug={project.slug}
                ref={(el) => {
                  if (el) cardRefs.current.set(project.slug, el);
                  else cardRefs.current.delete(project.slug);
                }}
                onMouseEnter={() => handleCardMouseEnter(project)}
                onMouseMove={(e) => handleCardMouseMove(e, project)}
                onMouseLeave={handleCardMouseLeave}
                className={`${colSpan} group relative block cursor-pointer overflow-hidden border border-white/10 bg-[#0b0b0d] transition-[opacity,border-color,transform] duration-300 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-white [@media(pointer:fine)]:cursor-none ${
                  isDimmed ? "opacity-40" : "opacity-100"
                }`}
              >
                {/* Accent-color cursor-following border glow */}
                {!isTouch && !reducedMotion && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-20 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    style={{
                      background:
                        "radial-gradient(240px circle at var(--mx, 50%) var(--my, 50%), var(--accent, #ffffff), transparent 70%)",
                      padding: "1px",
                      WebkitMask:
                        "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
                      WebkitMaskComposite: "xor",
                      maskComposite: "exclude",
                    }}
                  />
                )}

                {/* 16:10 Image Container */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    ref={(el) => {
                      if (el) imgRefs.current.set(project.slug, el);
                      else imgRefs.current.delete(project.slug);
                    }}
                    src={project.image}
                    alt={project.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.07]"
                  />

                  {/* Brief RGB split layer on hover entry */}
                  {hasRgbPulse && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 mix-blend-screen opacity-65"
                      style={{
                        boxShadow: `inset 3px 0 0 rgba(255,40,80,0.6), inset -3px 0 0 rgba(40,220,255,0.6)`,
                      }}
                    />
                  )}
                </div>

                {/* Card Metadata */}
                <div className="relative z-10 flex items-end justify-between gap-4 border-t border-white/10 bg-[#0b0b0d] p-4">
                  <div>
                    <div className="font-mono text-[10px] tracking-[0.14em] text-[#737373] uppercase">
                      {numStr} — {project.category}
                    </div>
                    <h2 className="mt-1 font-sans text-lg font-semibold tracking-tight text-white">
                      {isHovered && !isTouch && !reducedMotion ? (
                        <ScrambleText
                          key={project.slug}
                          text={project.title}
                          duration={360}
                          resolvedClassName="text-white"
                          scrambledClassName="text-[#a3a3a3]"
                        />
                      ) : (
                        project.title
                      )}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] text-[#8a8a8a] tabular-nums">
                    <span>{yearStr}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
