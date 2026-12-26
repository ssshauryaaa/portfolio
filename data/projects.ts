export interface ProjectEntry {
  slug: string;
  title: string;
  category: string;
  date: string;
  description: string;
  image: string;
  url: string;
  accent: string;
}

export const PROJECTS: ProjectEntry[] = [
  {
    slug: "y2k-mobile",
    title: "Y2K Mobile",
    category: "3D / WEBGL",
    date: "2026.11",
    description:
      "Tactile flip-phone hardware study with T9 micro-interactions, pixel-grid shaders, and spring physics.",
    image: "/work/01.svg",
    url: "https://example.com/y2k-mobile",
    accent: "#ef4444",
  },
  {
    slug: "fizz-engine",
    title: "Fizz Engine",
    category: "SHADERS",
    date: "2026.10",
    description:
      "Real-time WebGL liquid carbonation simulation with instanced bubbles and refraction passes.",
    image: "/work/02.svg",
    url: "https://example.com/fizz-engine",
    accent: "#38bdf8",
  },
  {
    slug: "keycap-os",
    title: "Keycap OS",
    category: "AUDIO / UI",
    date: "2026.09",
    description:
      "Mechanical switch synthesizer in the browser with procedural PBT grain and programmable macro layers.",
    image: "/work/03.svg",
    url: "https://example.com/keycap-os",
    accent: "#2563eb",
  },
  {
    slug: "hotline-rtc",
    title: "Hotline RTC",
    category: "SYSTEMS",
    date: "2026.08",
    description:
      "Drop-in peer-to-peer voice rooms with spatial audio panning and rotary-inspired call routing.",
    image: "/work/04.svg",
    url: "https://example.com/hotline-rtc",
    accent: "#14b8a6",
  },
  {
    slug: "monolith-type",
    title: "Monolith Type",
    category: "TYPOGRAPHY",
    date: "2026.07",
    description:
      "Kinetic variable-font specimen driven by microphone amplitude and cursor velocity fields.",
    image: "/work/05.svg",
    url: "https://example.com/monolith-type",
    accent: "#f59e0b",
  },
  {
    slug: "vapor-field",
    title: "Vapor Field",
    category: "GENERATIVE",
    date: "2026.06",
    description:
      "Reaction-diffusion mist and volumetric raymarched terrain running at 60fps in WebGL2.",
    image: "/work/06.svg",
    url: "https://example.com/vapor-field",
    accent: "#6366f1",
  },
  {
    slug: "signal-desk",
    title: "Signal Desk",
    category: "HARDWARE UI",
    date: "2026.05",
    description:
      "Analogue patch-bay contact board with OLED wordmarks, conductive pads, and live telemetry.",
    image: "/work/07.svg",
    url: "https://example.com/signal-desk",
    accent: "#10b981",
  },
  {
    slug: "chrome-rig",
    title: "Chrome Rig",
    category: "3D / WEBGL",
    date: "2026.04",
    description:
      "Parametric catenary chain physics with raycasted 3D charms and studio PMREM reflections.",
    image: "/work/08.svg",
    url: "https://example.com/chrome-rig",
    accent: "#e4e4e7",
  },
  {
    slug: "echo-chamber",
    title: "Echo Chamber",
    category: "AUDIO / UI",
    date: "2026.03",
    description:
      "Granular delay playground visualizing stereo phase correlation on a custom phosphor grid.",
    image: "/work/09.svg",
    url: "https://example.com/echo-chamber",
    accent: "#ec4899",
  },
  {
    slug: "grid-protocol",
    title: "Grid Protocol",
    category: "SYSTEMS",
    date: "2026.02",
    description:
      "Zero-latency collaborative canvas using CRDT state sync and GPU-accelerated tile culling.",
    image: "/work/10.svg",
    url: "https://example.com/grid-protocol",
    accent: "#a855f7",
  },
  {
    slug: "noir-lens",
    title: "Noir Lens",
    category: "SHADERS",
    date: "2026.01",
    description:
      "Post-processing optical distortion suite with anamorphic flare, grain, and edge aberration.",
    image: "/work/11.svg",
    url: "https://example.com/noir-lens",
    accent: "#f97316",
  },
  {
    slug: "void-telemetry",
    title: "Void Telemetry",
    category: "GENERATIVE",
    date: "2025.12",
    description:
      "Minimalist orbital debris tracker rendering 40k live ephemeris points with custom shaders.",
    image: "/work/12.svg",
    url: "https://example.com/void-telemetry",
    accent: "#84cc16",
  },
];

export function getProjectBySlug(slug: string): ProjectEntry | undefined {
  return PROJECTS.find((p) => p.slug === slug);
}
