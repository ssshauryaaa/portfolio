"use client";

import { Fragment, useEffect, useState } from "react";

const SCRAMBLE_CHARS = "[]><_\\/|░▒▓#*";

interface CharState {
  char: string;
  resolved: boolean;
}

interface ScrambleTextProps {
  text: string;
  duration?: number;
  delay?: number;
  active?: boolean;
  className?: string;
  resolvedClassName?: string;
  scrambledClassName?: string;
}

function makeInitialState(text: string): CharState[] {
  return text.split("").map((ch, idx) => {
    if (ch === " " || ch === "\n") {
      return { char: ch, resolved: true };
    }
    return {
      char: SCRAMBLE_CHARS[idx % SCRAMBLE_CHARS.length],
      resolved: false,
    };
  });
}

export default function ScrambleText({
  text,
  duration = 1100,
  delay = 0,
  active = true,
  className = "",
  resolvedClassName = "text-[#dcdcdc]",
  scrambledClassName = "text-[#7a7a7a]",
}: ScrambleTextProps) {
  const [chars, setChars] = useState<CharState[]>(() => makeInitialState(text));

  useEffect(() => {
    if (!active) return;

    const totalChars = text.length;
    if (totalChars === 0) return;

    let rafId = 0;
    let startTime: number | null = null;
    let lastTick = 0;

    const step = (timestamp: number) => {
      if (startTime === null) {
        startTime = timestamp + delay;
      }

      if (timestamp < startTime) {
        rafId = requestAnimationFrame(step);
        return;
      }

      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Throttle glyph swaps to ~45ms for a crisp terminal decode cadence
      const shouldSwap = timestamp - lastTick >= 45 || progress >= 1;
      if (shouldSwap) {
        lastTick = timestamp;
        const resolvedCount = Math.floor(progress * totalChars);

        setChars(
          text.split("").map((ch, index) => {
            if (ch === " " || ch === "\n") {
              return { char: ch, resolved: true };
            }
            if (index < resolvedCount || progress >= 1) {
              return { char: ch, resolved: true };
            }
            const randomChar =
              SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
            return { char: randomChar, resolved: false };
          })
        );
      }

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [text, duration, delay, active]);

  return (
    <span className={className} aria-label={text}>
      {chars.map((item, idx) => {
        if (item.char === "\n") {
          return <br key={idx} />;
        }
        return (
          <Fragment key={idx}>
            <span
              aria-hidden="true"
              className={item.resolved ? resolvedClassName : scrambledClassName}
            >
              {item.char}
            </span>
          </Fragment>
        );
      })}
    </span>
  );
}
