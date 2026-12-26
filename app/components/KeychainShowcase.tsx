"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, X } from "lucide-react";
import Chain3D, { type CharmHoverState } from "./Chain3D";

interface CharmMeta {
  title: string;
  subtitle: string;
  year: string;
  description: string;
  tags: string[];
  href: string;
}

const CHARM_META: Record<string, CharmMeta> = {
  "soda-can": {
    title: "Fizz Engine",
    subtitle: "Fluid & Particle Lab",
    year: "2026",
    description:
      "Real-time WebGL liquid simulation, carbonation particle shaders, and interactive physics studies.",
    tags: ["Three.js", "GLSL", "Physics"],
    href: "#contact",
  },
  keycap: {
    title: "Keycap OS",
    subtitle: "Tactile Input & Synth",
    year: "2026",
    description:
      "Mechanical switch acoustics, custom keymapping, and programmable macro layers built for the browser.",
    tags: ["Three.js", "WebAudio", "TypeScript"],
    href: "#contact",
  },
  "flip-phone": {
    title: "Y2K Mobile",
    subtitle: "Retro Pocket Interface",
    year: "2026",
    description:
      "T9 messaging, pixel-grid shaders, and nostalgic handheld UI experiments inspired by early-2000s hardware.",
    tags: ["Three.js", "Shaders", "React"],
    href: "/work",
  },
  "soviet-phone": {
    title: "Contact us",
    subtitle: "Get in Touch",
    year: "2026",
    description:
      "Drop-in voice rooms with nostalgic hardware acoustics, spatial panning, and zero-setup invite links.",
    tags: ["Three.js", "WebSockets", "Audio"],
    href: "/contact",
  },
};

export default function KeychainShowcase() {
  const router = useRouter();
  const [hoverState, setHoverState] = useState<CharmHoverState>({
    id: null,
    x: 0,
    y: 0,
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const hoveredMeta = hoverState.id ? CHARM_META[hoverState.id] : null;
  const selectedMeta = selectedId ? CHARM_META[selectedId] : null;

  const handleCharmClick = (id: string) => {
    if (id === "soviet-phone") {
      router.push("/contact");
      return;
    }
    if (id === "flip-phone") {
      // router.push("/work");
      return;
    }
    setSelectedId(id);
  };

  return (
    <div className="relative my-auto -mx-4 flex w-[calc(100%+2rem)] flex-col items-center justify-center sm:-mx-6 sm:w-[calc(100%+3rem)]">
      <div className="relative h-[52vh] min-h-[340px] max-h-[700px] w-full overflow-hidden sm:h-[62vh] sm:min-h-[380px]">
        <Chain3D
          onCharmHover={setHoverState}
          onCharmClick={handleCharmClick}
        />

        {hoveredMeta && (
          <div
            aria-hidden="true"
            style={{
              left: `${hoverState.x + 16}px`,
              top: `${hoverState.y + 16}px`,
            }}
            className="pointer-events-none absolute z-30 hidden transition-transform duration-75 ease-out sm:block"
          >
            <div className="font-sans text-[12px] font-medium leading-tight tracking-[-0.01em] text-[#e5e5e5]">
              {hoveredMeta.title}
            </div>
            <div className="mt-0.5 font-sans text-[11px] leading-tight text-[#8a8a8a]">
              {hoverState.id === "soviet-phone"
                ? "Go to /contact"
                : hoverState.id === "flip-phone"
                  ? "Go to /work"
                  : "Go to project"}
            </div>
          </div>
        )}
      </div>

      {selectedMeta && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="charm-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="relative w-full max-w-md border border-white/15 bg-[#0c0c0c] p-6 text-left shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              aria-label="Close project details"
              className="absolute top-4 right-4 cursor-pointer p-1 text-[#737373] transition-colors hover:text-white [@media(pointer:fine)]:cursor-none"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="font-mono text-[9px] tracking-[0.14em] text-[#737373] uppercase">
              {selectedMeta.year} — {selectedMeta.subtitle}
            </div>
            <h3
              id="charm-modal-title"
              className="mt-1 font-sans text-2xl font-bold tracking-tight text-white"
            >
              {selectedMeta.title}
            </h3>

            <p className="mt-4 font-sans text-sm leading-relaxed text-[#b8b8b8]">
              {selectedMeta.description}
            </p>

            <div className="mt-5 flex flex-wrap gap-1.5">
              {selectedMeta.tags.map((tag) => (
                <span
                  key={tag}
                  className="border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[9px] tracking-[0.08em] text-[#a3a3a3] uppercase"
                >
                  {tag}
                </span>
              ))}
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="cursor-pointer font-mono text-[10px] tracking-[0.14em] text-[#737373] uppercase transition-colors hover:text-white [@media(pointer:fine)]:cursor-none"
              >
                Close
              </button>
              <a
                href={selectedMeta.href}
                onClick={() => setSelectedId(null)}
                className="inline-flex cursor-pointer items-center gap-1.5 bg-[#f5f2ea] px-4 py-2 font-mono text-[10px] font-medium tracking-[0.14em] text-black uppercase transition-opacity hover:opacity-90 [@media(pointer:fine)]:cursor-none"
              >
                <span>View Project</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
