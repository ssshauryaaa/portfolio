"use client";

import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { PROJECTS } from "@/data/projects";

interface WorkFallbackGridProps {
  onEnableWebGL?: () => void;
  webglSupported?: boolean;
}

export default function WorkFallbackGrid({
  onEnableWebGL,
  webglSupported = false,
}: WorkFallbackGridProps) {
  return (
    <div className="min-h-dvh w-full bg-[#030303] px-4 py-4 text-[#e5e5e5] sm:px-6 sm:py-5 [@media(pointer:fine)]:cursor-none">
      <header className="flex w-full items-center justify-between font-mono text-[9px] tracking-[0.14em] uppercase sm:text-[10px]">
        <Link
          href="/"
          className="inline-flex cursor-pointer items-center gap-1.5 text-[#8a8a8a] transition-colors hover:text-white [@media(pointer:fine)]:cursor-none"
        >
          <ArrowLeft className="h-3 w-3" />
          <span>MAIN</span>
        </Link>
        <div className="flex items-center gap-4">
          <span className="text-white">WORK ARCHIVE</span>
          {webglSupported && onEnableWebGL && (
            <button
              type="button"
              onClick={onEnableWebGL}
              className="cursor-pointer border border-white/20 px-2.5 py-1 text-[8.5px] text-[#a3a3a3] transition-colors hover:border-white hover:text-white [@media(pointer:fine)]:cursor-none"
            >
              3D CANVAS
            </button>
          )}
        </div>
        <Link
          href="/contact"
          className="cursor-pointer text-[#8a8a8a] transition-colors hover:text-white [@media(pointer:fine)]:cursor-none"
        >
          GET IN TOUCH
        </Link>
      </header>

      <main className="mx-auto mt-10 max-w-7xl pb-16">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {PROJECTS.map((project, idx) => (
            <Link
              key={project.slug}
              href={`/work/${project.slug}`}
              className="group relative block cursor-pointer border border-white/10 bg-[#101010] transition-colors hover:border-white/35 focus:outline-none focus-visible:ring-1 focus-visible:ring-white [@media(pointer:fine)]:cursor-none"
            >
              <div className="aspect-[16/10] w-full overflow-hidden bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={project.image}
                  alt={project.title}
                  loading="lazy"
                  className="h-full w-full object-cover opacity-80 transition-opacity duration-300 group-hover:opacity-100"
                />
              </div>

              <div className="flex items-start justify-between gap-3 p-3.5">
                <div>
                  <div className="font-mono text-[8.5px] tracking-[0.14em] text-[#737373] uppercase">
                    {String(idx + 1).padStart(3, "0")} — {project.category}
                  </div>
                  <h2 className="mt-1 font-sans text-base font-semibold tracking-tight text-white">
                    {project.title}
                  </h2>
                </div>
                <div className="flex items-center gap-1 font-mono text-[9px] text-[#737373]">
                  <span>{project.date}</span>
                  <ArrowUpRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
