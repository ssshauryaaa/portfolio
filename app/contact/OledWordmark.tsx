"use client";

import React, { useEffect, useRef } from "react";

type G = CanvasRenderingContext2D;

export interface OledPalette {
  name: string;
  bg: string;
  ink: string;
}

const FADER_PALETTES: OledPalette[] = [
  { name: "ACID", bg: "#0aff2a", ink: "#ff00e6" },
  { name: "CYAN", bg: "#00d4ff", ink: "#ff2414" },
  { name: "ULTRA", bg: "#3b00ff", ink: "#d4ff00" },
  { name: "NEON", bg: "#ff0088", ink: "#39ff14" },
  { name: "MAGENTA", bg: "#e600ff", ink: "#24ff00" },
  { name: "AMBER", bg: "#ff5500", ink: "#0a0a0a" },
  { name: "ROSE", bg: "#040404", ink: "#c89b9b" },
];

export function getOledPalette(
  faderValue: number,
  themePalette: OledPalette
): OledPalette {
  const clamped = Math.max(0, Math.min(1, faderValue));
  const total = FADER_PALETTES.length + 1;
  const idx = Math.min(total - 1, Math.floor(clamped * total));
  if (idx === total - 1) return themePalette;
  return FADER_PALETTES[idx];
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

// Every letter is drawn in a box 100 units tall, each in its own style.
const poly = (g: G, p: number[], color: string) => {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
  g.fill();
};

const line = (g: G, d: (g: G) => void, width: number, color: string) => {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  d(g);
  g.stroke();
};

const dot = (g: G, x: number, y: number, rx: number, ry = rx, color: string) => {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
};

function smileyTriangle(g: G, wink: boolean, ink: string, bg: string) {
  poly(g, [45, 0, 90, 100, 0, 100], ink);
  dot(g, 37, 56, 4, 7, bg);
  if (wink) line(g, (c) => { c.moveTo(48, 56); c.lineTo(59, 56); }, 5, bg);
  else dot(g, 53, 56, 4, 7, bg);
  line(g, (c) => c.arc(45, 66, 18, 0.15, Math.PI - 0.15), 5, bg);
}

const LETTERS: { w: number; draw: (g: G, wink: boolean, ink: string, bg: string) => void }[] = [
  { // S: fat liquid stroke with ball ends
    w: 64,
    draw: (g, _w, ink) => {
      line(g, (c) => {
        c.moveTo(50, 18);
        c.bezierCurveTo(30, 2, 6, 16, 14, 34);
        c.bezierCurveTo(22, 52, 58, 46, 52, 72);
        c.bezierCurveTo(48, 92, 24, 96, 12, 82);
      }, 21, ink);
      dot(g, 51, 20, 13, 13, ink);
      dot(g, 13, 80, 13, 13, ink);
    },
  },
  { // H: stair-step blocks
    w: 66,
    draw: (g, _w, ink) => {
      g.fillStyle = ink;
      g.fillRect(0, 0, 18, 100);
      g.fillRect(48, 0, 18, 100);
      for (let i = 0; i < 4; i++) g.fillRect(14 + i * 9, 30 + i * 9, 12, 15);
    },
  },
  { w: 90, draw: smileyTriangle },
  { // U: triple inline
    w: 68,
    draw: (g, _w, ink) => {
      [30, 18, 6].forEach((r) =>
        line(g, (c) => {
          c.moveTo(34 - r, 4);
          c.lineTo(34 - r, 64);
          c.arc(34, 64, r, Math.PI, 0, true);
          c.lineTo(34 + r, 4);
        }, 7, ink)
      );
    },
  },
  { // R: heavy bowl, slanted leg
    w: 66,
    draw: (g, _w, ink) => {
      poly(g, [6, 0, 30, 0, 22, 100, 0, 100], ink);
      line(g, (c) => {
        c.moveTo(20, 10);
        c.bezierCurveTo(76, -4, 74, 58, 18, 52);
      }, 20, ink);
      poly(g, [20, 52, 44, 52, 66, 100, 42, 100], ink);
    },
  },
  { // Y: swash tail
    w: 72,
    draw: (g, _w, ink) => {
      poly(g, [0, 0, 24, 0, 46, 48, 32, 60], ink);
      line(g, (c) => {
        c.moveTo(62, 8);
        c.bezierCurveTo(50, 46, 40, 72, 14, 78);
        c.bezierCurveTo(-4, 84, 8, 102, 30, 92);
        c.bezierCurveTo(48, 84, 56, 100, 68, 92);
      }, 14, ink);
      dot(g, 61, 11, 11, 11, ink);
    },
  },
  { // A: square and target
    w: 70,
    draw: (g, _w, ink, bg) => {
      poly(g, [35, 0, 70, 100, 50, 100, 35, 52, 20, 100, 0, 100], ink);
      g.fillStyle = ink;
      g.fillRect(14, 72, 42, 12);
      dot(g, 35, 38, 17, 17, ink);
      dot(g, 35, 38, 8, 8, bg);
    },
  },
];

const GAP = 3;
const WORD_W = LETTERS.reduce((s, l) => s + l.w + GAP, -GAP);

// Timeline in seconds: pixel word, smooth word, smiley, repeat.
const PIXEL_END = 1.4;
const SMOOTH_END = 4.8;
const LOOP = 8.2;
const GLITCH = 0.45;

export default function OledWordmark({
  isPlaying,
  energyRef,
  faderValue,
  themePalette,
  glitchSignal,
}: {
  isPlaying: boolean;
  energyRef: React.MutableRefObject<number>;
  faderValue: number;
  themePalette: OledPalette;
  glitchSignal: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playingRef = useRef(isPlaying);
  const faderRef = useRef(faderValue);
  const themePaletteRef = useRef(themePalette);
  const manualGlitchUntilRef = useRef(0);

  useEffect(() => {
    playingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    faderRef.current = faderValue;
  }, [faderValue]);

  useEffect(() => {
    themePaletteRef.current = themePalette;
  }, [themePalette]);

  useEffect(() => {
    if (glitchSignal > 0) {
      manualGlitchUntilRef.current = performance.now() + GLITCH * 1000;
    }
  }, [glitchSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const art = document.createElement("canvas");
    const small = document.createElement("canvas");
    const dotTile = document.createElement("canvas");
    const a = art.getContext("2d")!;
    const s = small.getContext("2d", { willReadFrequently: true })!;
    const dtCtx = dotTile.getContext("2d")!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let cachedPatternKey = "";
    let cachedPattern: CanvasPattern | null = null;
    let raf = 0;
    let time = 0;
    let last = performance.now();
    let lastDraw = 0;

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      time += dt * (playingRef.current ? 1.8 : 1);
      energyRef.current = Math.max(0.28, energyRef.current * 0.94);
      const energy = energyRef.current;

      const t = reduced ? 3 : time % LOOP;
      const near = Math.min(
        ...[0, PIXEL_END, SMOOTH_END, LOOP].map((m) => Math.abs(t - m))
      );
      const sceneGlitch = Math.max(0, 1 - near / (GLITCH / 2));
      const manualRem = manualGlitchUntilRef.current - now;
      const manualGlitch =
        manualRem > 0 ? Math.min(1, manualRem / (GLITCH * 1000)) : 0;
      const glitch = reduced ? 0 : Math.max(sceneGlitch, manualGlitch);

      // Throttle to ~24fps when idle (no glitch, not playing) to save CPU
      if (!playingRef.current && glitch === 0 && now - lastDraw < 40) {
        raf = requestAnimationFrame(render);
        return;
      }
      lastDraw = now;

      const palette = getOledPalette(faderRef.current, themePaletteRef.current);
      const INK = palette.ink;
      const BG = palette.bg;
      const [ir, ig, ib] = hexToRgb(INK);
      const [br, bgc, bb] = hexToRgb(BG);

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const W = Math.round(canvas.clientWidth * dpr);
      const H = Math.round(canvas.clientHeight * dpr);
      if (!W || !H) {
        raf = requestAnimationFrame(render);
        return;
      }
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = art.width = W;
        canvas.height = art.height = H;
      }

      const smiley = t >= SMOOTH_END;
      const wink = Math.floor(time / 1.2) % 3 === 2;

      // 1. Draw the current scene, sharp, offscreen.
      a.setTransform(1, 0, 0, 1, 0, 0);
      a.fillStyle = BG;
      a.fillRect(0, 0, W, H);
      const scale = Math.min((W * 0.9) / WORD_W, (H * 0.44) / 100);
      const pulse = 1 + (playingRef.current ? (energy - 0.28) * 0.08 : 0);
      a.translate(W / 2, H * 0.47);
      a.scale(scale * pulse, scale * pulse);
      if (smiley) {
        a.translate(-45, -50);
        smileyTriangle(a, wink, INK, BG);
      } else {
        a.translate(-WORD_W / 2, -50);
        for (const letter of LETTERS) {
          a.save();
          letter.draw(a, wink, INK, BG);
          a.restore();
          a.translate(letter.w + GAP, 0);
        }
      }

      // 2. Pixelate for the opening word and the smiley.
      const pixelated = smiley || t < PIXEL_END;
      if (pixelated) {
        const cell = Math.max(2, Math.round(scale * 4.5));
        const sw = Math.ceil(W / cell);
        const sh = Math.ceil(H / cell);
        if (small.width !== sw || small.height !== sh) {
          small.width = sw;
          small.height = sh;
        }
        s.drawImage(art, 0, 0, sw, sh);
        const img = s.getImageData(0, 0, sw, sh);
        for (let i = 0; i < img.data.length; i += 4) {
          const dInk =
            Math.abs(img.data[i] - ir) +
            Math.abs(img.data[i + 1] - ig) +
            Math.abs(img.data[i + 2] - ib);
          const dBg =
            Math.abs(img.data[i] - br) +
            Math.abs(img.data[i + 1] - bgc) +
            Math.abs(img.data[i + 2] - bb);
          if (dInk < dBg) {
            img.data[i] = ir;
            img.data[i + 1] = ig;
            img.data[i + 2] = ib;
          } else {
            img.data[i] = br;
            img.data[i + 1] = bgc;
            img.data[i + 2] = bb;
          }
        }
        s.putImageData(img, 0, 0);
        a.setTransform(1, 0, 0, 1, 0, 0);
        a.imageSmoothingEnabled = false;
        a.drawImage(small, 0, 0, sw * cell, sh * cell);

        // Fine dot-screen over the smiley using a cached CanvasPattern.
        if (smiley) {
          const step = Math.max(3, Math.round(cell / 2));
          const hole = Math.ceil(step / 2);
          const key = `${step}-${br}-${bgc}-${bb}`;
          if (key !== cachedPatternKey) {
            cachedPatternKey = key;
            dotTile.width = step;
            dotTile.height = step;
            dtCtx.clearRect(0, 0, step, step);
            dtCtx.fillStyle = `rgba(${br},${bgc},${bb},0.75)`;
            dtCtx.fillRect(0, 0, hole, hole);
            cachedPattern = a.createPattern(dotTile, "repeat");
          }
          if (cachedPattern) {
            a.fillStyle = cachedPattern;
            a.fillRect(0, 0, W, H);
          }
        }
      }

      // 3. Slice glitch around each scene change or manual theme change.

      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, W, H);
      if (glitch === 0) {
        ctx.drawImage(art, 0, 0);
      } else {
        const band = Math.max(1, Math.round(H / 18));
        const frame = Math.floor(time * 20);
        for (let i = 0, y = 0; y < H; i++, y += band) {
          const n = Math.abs(Math.sin(i * 91.7 + frame * 47.3) * 1000) % 1;
          if (n < glitch * 0.35) continue; // dropped band
          const dx = (n - 0.6) * glitch * W * 0.16;
          ctx.drawImage(art, 0, y, W, band, dx, y, W, band);
        }
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [energyRef]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="Shaurya"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
