"use client";

import type { ReactNode } from "react";
import { AtmosphereOverlay, type AtmosphereOverlayProps } from "./AtmosphereOverlay";
import { CursorRing, type CursorRingProps } from "./CursorRing";
import { ParticleField, type ParticleFieldHandle, type ParticleFieldProps } from "./ParticleField";
import { forwardRef } from "react";

export interface BackgroundSceneProps {
  children?: ReactNode;
  className?: string;
  /** Render the custom cursor ring. */
  cursor?: boolean | CursorRingProps;
  particles?: ParticleFieldProps;
  atmosphere?: AtmosphereOverlayProps;
}

/**
 * Full-viewport generative background. The effect layer is fixed and sits
 * behind `children`, so page content scrolls over it.
 */
export const BackgroundScene = forwardRef<ParticleFieldHandle, BackgroundSceneProps>(
  function BackgroundScene({ children, className = "", cursor = true, particles, atmosphere }, ref) {
    return (
      <div className={`relative isolate min-h-dvh bg-[#050505] text-white ${className}`}>
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <ParticleField ref={ref} {...particles} />
          <AtmosphereOverlay {...atmosphere} />
        </div>
        {children}
        {cursor ? <CursorRing {...(cursor === true ? {} : cursor)} /> : null}
      </div>
    );
  },
);
