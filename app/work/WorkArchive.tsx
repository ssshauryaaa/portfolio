"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpRight, List, X } from "lucide-react";
import { PROJECTS } from "@/data/projects";
import CustomCursor from "../components/CustomCursor";
import ScrambleText from "../components/ScrambleText";
import { WORK_CONFIG } from "./workConfig";
import type { CardRectMap, FocusedCardInfo } from "./WorkCanvas";
import WorkIndexMode from "./WorkIndexMode";

const WorkCanvas = dynamic(() => import("./WorkCanvas"), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-[#030303]" />,
});

function hasWebGLSupport(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      canvas.getContext("webgl2") || canvas.getContext("webgl")
    );
  } catch {
    return false;
  }
}

export default function WorkArchive() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [webglSupported, setWebglSupported] = useState(true);
  const [viewMode, setViewMode] = useState<"sphere" | "index">("sphere");
  const [transitionFromRects, setTransitionFromRects] =
    useState<CardRectMap | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [jumpTargetIndex, setJumpTargetIndex] = useState<number | null>(null);

  const visibleRectsRef = useRef<CardRectMap>({});

  const [focused, setFocused] = useState<FocusedCardInfo>({
    project: PROJECTS[0],
    index: 0,
    screenRect: null,
    isHovered: false,
    hoverAmount: 0,
  });

  const [isCardHovered, setIsCardHovered] = useState(false);
  const [listSheetOpen, setListSheetOpen] = useState(false);
  const bracketRef = useRef<HTMLDivElement>(null);
  const viewCursorRef = useRef<HTMLDivElement>(null);
  const lastTitleRef = useRef<string>(PROJECTS[0].title);
  const lastHoveredRef = useRef<boolean>(false);
  const [displayTitle, setDisplayTitle] = useState(PROJECTS[0].title);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setMounted(true);
      const supported = hasWebGLSupport();
      setWebglSupported(supported);
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      setReducedMotion(mq.matches);

      const params = new URLSearchParams(window.location.search);
      const urlView = params.get("view");
      const saved = window.localStorage.getItem("work-view-mode");

      if (!supported) {
        setViewMode("index");
      } else if (urlView === "index" || urlView === "sphere") {
        setViewMode(urlView);
      } else if (saved === "index" || saved === "sphere") {
        setViewMode(saved);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const switchViewMode = useCallback((nextMode: "sphere" | "index") => {
    if (nextMode === "index") {
      setTransitionFromRects({ ...visibleRectsRef.current });
    } else {
      setTransitionFromRects(null);
    }
    setViewMode(nextMode);
    try {
      window.localStorage.setItem("work-view-mode", nextMode);
      const url = new URL(window.location.href);
      url.searchParams.set("view", nextMode);
      window.history.replaceState({}, "", url.toString());
    } catch {
      // Ignore storage/history errors
    }
  }, []);

  // Smooth trailing "VIEW" cursor
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;

    const target = { x: -100, y: -100 };
    const current = { x: -100, y: -100 };
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      target.x = e.clientX;
      target.y = e.clientY;
    };

    const tick = () => {
      current.x += (target.x - current.x) * 0.22;
      current.y += (target.y - current.y) * 0.22;
      if (viewCursorRef.current) {
        viewCursorRef.current.style.transform = `translate3d(${current.x}px, ${current.y}px, 0) translate(-50%, -50%)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(rafId);
    };
  }, []);

  const handleFocusChange = useCallback(
    (info: FocusedCardInfo) => {
      // Corner brackets start slightly wide and snap onto the bent card as uHover -> 1
      if (bracketRef.current && info.screenRect) {
        const { x, y, w, h } = info.screenRect;
        const spread = reducedMotion
          ? 0
          : (1 - info.hoverAmount) * WORK_CONFIG.hover.bracketSpreadPx;

        bracketRef.current.style.transform = `translate3d(${x - spread}px, ${
          y - spread
        }px, 0)`;
        bracketRef.current.style.width = `${w + spread * 2}px`;
        bracketRef.current.style.height = `${h + spread * 2}px`;
        bracketRef.current.style.opacity = w > 12 ? "1" : "0";
      }

      if (lastHoveredRef.current !== info.isHovered) {
        lastHoveredRef.current = info.isHovered;
        setIsCardHovered(info.isHovered);
      }

      if (lastTitleRef.current !== info.project.title) {
        lastTitleRef.current = info.project.title;
        setDisplayTitle(info.project.title);
        setFocused(info);
      }
    },
    [reducedMotion]
  );

  const handleSelectProject = useCallback(
    (slug: string) => {
      router.push(`/work/${slug}`);
    },
    [router]
  );

  const showIndex = mounted && (!webglSupported || viewMode === "index");
  const totalStr = String(PROJECTS.length).padStart(3, "0");
  const indexStr = String(focused.index + 1).padStart(3, "0");

  return (
    <div
      className={`relative w-full bg-[#030303] text-[#e5e5e5] select-none [@media(pointer:fine)]:cursor-none ${
        showIndex ? "min-h-dvh" : "h-dvh overflow-hidden"
      }`}
    >
      {/* Default portfolio cursor (hidden when hovering a 3D card so VIEW takes over) */}
      <div
        className={`transition-opacity duration-150 ${
          !showIndex && isCardHovered ? "opacity-0" : "opacity-100"
        }`}
      >
        <CustomCursor />
      </div>

      {/* Trailing "VIEW" cursor over hovered 3D cards */}
      {!showIndex && (
        <div
          ref={viewCursorRef}
          aria-hidden="true"
          className={`pointer-events-none fixed top-0 left-0 z-50 hidden transition-[opacity,transform] duration-200 ease-out will-change-transform [@media(pointer:fine)]:block ${
            isCardHovered ? "opacity-100" : "opacity-0"
          }`}
        >
          <div
            className={`flex items-center gap-1.5 rounded-full border border-white/25 bg-[#f5f2ea] px-3 py-1.5 text-black shadow-[0_10px_28px_rgba(0,0,0,0.65)] transition-transform duration-200 ease-out ${
              isCardHovered ? "scale-100" : "scale-75"
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-black" />
            <span className="font-mono text-[9.5px] font-semibold tracking-[0.18em] uppercase">
              VIEW
            </span>
            <ArrowUpRight className="h-3 w-3 stroke-[2.25]" />
          </div>
        </div>
      )}

      {/* WebGL Canvas stays mounted so switching back is instant, and pauses when INDEX is active */}
      {mounted && webglSupported && (
        <div
          className={`fixed inset-0 z-10 transition-opacity duration-500 ${
            showIndex ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        >
          <WorkCanvas
            reducedMotion={reducedMotion}
            paused={showIndex}
            jumpTargetIndex={jumpTargetIndex}
            onJumpComplete={() => setJumpTargetIndex(null)}
            onFocusChange={handleFocusChange}
            onSelectProject={handleSelectProject}
            visibleRectsRef={visibleRectsRef}
          />
        </div>
      )}

      {showIndex ? (
        <WorkIndexMode
          webglSupported={webglSupported}
          reducedMotion={reducedMotion}
          transitionFromRects={transitionFromRects}
          onSwitchToSphere={() => switchViewMode("sphere")}
        />
      ) : (
        <>
          {/* Huge blurred project name behind the grid with quick letter scramble */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden px-6"
          >
            <span className="text-center font-sans text-[14vw] font-black leading-none tracking-[-0.05em] text-white/[0.11] uppercase blur-md transition-opacity duration-500">
              {reducedMotion ? (
                displayTitle
              ) : (
                <ScrambleText
                  key={displayTitle}
                  text={displayTitle}
                  duration={420}
                  resolvedClassName="text-white/[0.11]"
                  scrambledClassName="text-white/[0.18]"
                />
              )}
            </span>
          </div>

          {/* Thin corner brackets & category label around focused/hovered card */}
          <div
            ref={bracketRef}
            aria-hidden="true"
            className="pointer-events-none fixed top-0 left-0 z-20 opacity-0 transition-opacity duration-200 will-change-transform"
          >
            <span className="absolute -top-1 -left-1 h-3 w-3 border-t border-l border-white/85" />
            <span className="absolute -top-1 -right-1 h-3 w-3 border-t border-r border-white/85" />
            <span className="absolute -bottom-1 -left-1 h-3 w-3 border-b border-l border-white/85" />
            <span className="absolute -bottom-1 -right-1 h-3 w-3 border-b border-r border-white/85" />

            <div className="absolute -top-5 left-0 hidden font-mono text-[8.5px] tracking-[0.14em] text-white/80 uppercase md:block">
              {focused.project.category}
            </div>
          </div>

          {/* Mobile top & bottom subtle gradient scrims for HUD legibility */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 top-0 z-20 h-24 bg-gradient-to-b from-[#030303]/90 via-[#030303]/45 to-transparent md:hidden"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-52 bg-gradient-to-t from-[#030303] via-[#030303]/85 to-transparent md:hidden"
          />

          {/* Top-Left HUD */}
          <header
            style={{
              top: "max(0.75rem, env(safe-area-inset-top))",
              left: "max(1rem, env(safe-area-inset-left))",
            }}
            className="pointer-events-none fixed z-30 flex items-center gap-3 font-mono text-[12px] tracking-[0.12em] uppercase md:top-6 md:left-6 md:gap-4 md:text-[10px] md:tracking-[0.14em]"
          >
            <Link
              href="/"
              className="pointer-events-auto inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 pr-2 text-[#b3b3b3] transition-colors hover:text-white md:min-h-0 md:pr-0 md:text-[#9a9a9a] [@media(pointer:fine)]:cursor-none"
            >
              <ArrowLeft className="h-3.5 w-3.5 md:h-3 md:w-3" />
              <span>MAIN</span>
            </Link>
            <span className="hidden text-[#525252] md:inline">/</span>

            {/* Segmented control: SPHERE | INDEX */}
            <div
              role="group"
              aria-label="Gallery view mode"
              className="pointer-events-auto inline-flex items-center border border-white/15 bg-black/70 p-0.5 backdrop-blur-md"
            >
              <button
                type="button"
                aria-pressed="true"
                className="min-h-[34px] cursor-pointer bg-[#f5f2ea] px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.12em] text-black uppercase focus:outline-none focus-visible:ring-1 focus-visible:ring-white md:min-h-0 md:text-[8.5px] [@media(pointer:fine)]:cursor-none"
              >
                SPHERE
              </button>
              <button
                type="button"
                onClick={() => switchViewMode("index")}
                className="min-h-[34px] cursor-pointer px-2.5 py-0.5 font-mono text-[10px] tracking-[0.12em] text-[#8a8a8a] uppercase transition-colors hover:text-white focus:outline-none focus-visible:ring-1 focus-visible:ring-white md:min-h-0 md:text-[8.5px] [@media(pointer:fine)]:cursor-none"
              >
                INDEX
              </button>
            </div>
          </header>

      {/* Top-Right HUD (Mobile/Tablet: project index only; Desktop: index, date, contact) */}
      <div
        style={{
          top: "max(0.75rem, env(safe-area-inset-top))",
          right: "max(1rem, env(safe-area-inset-right))",
        }}
        className="pointer-events-none fixed z-30 flex min-h-[44px] items-center gap-4 text-right font-mono text-[12px] tracking-[0.12em] uppercase md:top-6 md:right-6 md:min-h-0 md:text-[10px] md:tracking-[0.14em]"
      >
        <div className="text-[#d4d4d4] tabular-nums">
          {indexStr} / {totalStr}
        </div>
        <div className="hidden text-[#737373] tabular-nums md:block">
          {focused.project.date}
        </div>
        <Link
          href="/contact"
          className="pointer-events-auto hidden cursor-pointer text-[#9a9a9a] transition-colors hover:text-white md:inline-block [@media(pointer:fine)]:cursor-none"
        >
          GET IN TOUCH
        </Link>
      </div>

      {/* Bottom HUD — Mobile & Tablet (<768px): title, category, 2-line desc, View + List buttons */}
      <aside
        style={{
          bottom: "max(0.75rem, env(safe-area-inset-bottom))",
          left: "max(1rem, env(safe-area-inset-left))",
          right: "max(1rem, env(safe-area-inset-right))",
        }}
        className="pointer-events-none fixed z-30 flex flex-col gap-2.5 md:hidden"
      >
        <div className="pointer-events-none max-w-md">
          <div className="font-mono text-[12px] tracking-[0.1em] text-[#9a9a9a] uppercase">
            {focused.project.category}
          </div>
          <h1 className="mt-0.5 font-sans text-xl font-semibold tracking-tight text-white">
            {focused.project.title}
          </h1>
          <p className="mt-1 line-clamp-2 font-sans text-[12px] leading-snug text-[#a3a3a3]">
            {focused.project.description}
          </p>
        </div>

        <div className="pointer-events-auto flex items-center gap-3">
          <Link
            href={`/work/${focused.project.slug}`}
            className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 bg-[#f5f2ea] px-4 font-mono text-[12px] font-medium tracking-[0.12em] text-black uppercase transition-opacity active:opacity-85"
          >
            <span>View</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={() => setListSheetOpen(true)}
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 border border-white/25 bg-black/75 px-4 font-mono text-[12px] tracking-[0.12em] text-white uppercase backdrop-blur-md active:bg-white/10"
          >
            <List className="h-3.5 w-3.5" />
            <span>List</span>
          </button>
        </div>
      </aside>

      {/* Bottom-Left HUD — Desktop (>=768px): unchanged */}
      <aside className="pointer-events-none fixed bottom-6 left-6 z-30 hidden max-w-sm md:block">
        <div className="font-mono text-[9px] tracking-[0.14em] text-[#737373] uppercase">
          {focused.project.category} · {focused.project.date}
        </div>
        <h2 className="mt-1 font-sans text-xl font-semibold tracking-tight text-white">
          {focused.project.title}
        </h2>
        <p className="mt-1 line-clamp-2 font-mono text-[9.5px] leading-relaxed tracking-[0.04em] text-[#9a9a9a]">
          {focused.project.description}
        </p>
        <div className="pointer-events-auto mt-2.5 flex items-center gap-4 font-mono text-[9px] tracking-[0.14em] uppercase">
          <Link
            href={`/work/${focused.project.slug}`}
            className="inline-flex cursor-pointer items-center gap-1 text-white underline-offset-4 hover:underline [@media(pointer:fine)]:cursor-none"
          >
            <span>OPEN CASE</span>
            <ArrowUpRight className="h-3 w-3" />
          </Link>
          <a
            href={focused.project.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex cursor-pointer items-center gap-1 text-[#737373] transition-colors hover:text-white [@media(pointer:fine)]:cursor-none"
          >
            <span>EXTERNAL</span>
            <ArrowUpRight className="h-3 w-3" />
          </a>
        </div>
      </aside>

      {/* Bottom-Right HUD — Desktop (>=768px): Clickable Project List */}
      <nav
        aria-label="Project quick index"
        className="fixed right-6 bottom-6 z-30 hidden max-h-[42vh] flex-col items-end gap-0.5 overflow-y-auto font-mono text-[8.5px] tracking-[0.12em] uppercase md:flex"
      >
        {PROJECTS.map((proj, idx) => {
          const isCurrent = idx === focused.index;
          return (
            <button
              key={proj.slug}
              type="button"
              onClick={() => setJumpTargetIndex(idx)}
              className={`cursor-pointer px-1.5 py-0.5 transition-colors [@media(pointer:fine)]:cursor-none ${
                isCurrent
                  ? "bg-white/10 text-white"
                  : "text-[#666666] hover:text-[#d4d4d4]"
              }`}
            >
              <span className="mr-2 tabular-nums">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <span>{proj.title}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile Bottom Sheet for Project List */}
      {listSheetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Project list"
          className="fixed inset-0 z-50 flex items-end bg-black/75 backdrop-blur-sm md:hidden"
          onClick={() => setListSheetOpen(false)}
        >
          <div
            style={{
              paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
            }}
            className="w-full max-h-[72dvh] overflow-y-auto border-t border-white/15 bg-[#0c0c0c] px-4 pt-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-4">
                <span className="font-mono text-[12px] tracking-[0.12em] text-[#a3a3a3] uppercase">
                  Projects ({totalStr})
                </span>
                <Link
                  href="/contact"
                  onClick={() => setListSheetOpen(false)}
                  className="inline-flex min-h-[44px] items-center font-mono text-[12px] tracking-[0.12em] text-white/75 underline-offset-4 hover:text-white hover:underline"
                >
                  Contact
                </Link>
              </div>
              <button
                type="button"
                onClick={() => setListSheetOpen(false)}
                aria-label="Close project list"
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center text-[#a3a3a3] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col divide-y divide-white/10">
              {PROJECTS.map((proj, idx) => {
                const isCurrent = idx === focused.index;
                return (
                  <button
                    key={proj.slug}
                    type="button"
                    onClick={() => {
                      setJumpTargetIndex(idx);
                      setListSheetOpen(false);
                    }}
                    className={`flex min-h-[44px] w-full cursor-pointer items-center justify-between py-2.5 text-left transition-colors ${
                      isCurrent ? "text-white" : "text-[#a3a3a3]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[12px] text-[#737373] tabular-nums">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className="font-sans text-sm font-medium">
                        {proj.title}
                      </span>
                    </div>
                    <span className="font-mono text-[12px] text-[#737373] uppercase">
                      {proj.category}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Screen-reader & keyboard accessible project links */}
      <nav aria-label="All projects" className="sr-only">
        <ul>
          {PROJECTS.map((proj) => (
            <li key={proj.slug}>
              <Link href={`/work/${proj.slug}`}>{proj.title}</Link>
            </li>
          ))}
        </ul>
      </nav>
        </>
      )}
    </div>
  );
}
