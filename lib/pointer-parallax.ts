/**
 * One shared, smoothed pointer for every effect (particles, 3D tilt, warp text...).
 * Listeners attach on first acquire and detach on last release.
 */
export interface PointerState {
  /** Smoothed, -1..1 (x right, y up). Eases back to 0 when the pointer leaves. */
  x: number;
  y: number;
  /** Raw viewport position in CSS px. */
  clientX: number;
  clientY: number;
  inside: boolean;
  /** 0-1, eases in when the pointer is over the page and out when it leaves. */
  presence: number;
  /** 0-1, eases up while the primary button is held ("breathe in"). */
  hold: number;
  /** 0-1, set on release ("breathe out"), then decays. Strength follows how long you held. */
  burst: number;
  /** Viewport position where the last release happened. */
  relX: number;
  relY: number;
}

export const pointer: PointerState = {
  x: 0,
  y: 0,
  clientX: 0,
  clientY: 0,
  inside: false,
  presence: 0,
  hold: 0,
  burst: 0,
  relX: 0,
  relY: 0,
};

const INTERACTIVE = "a,button,input,textarea,select,[role=button]";

let refs = 0;
let raf = 0;
let last = 0;
let tx = 0;
let ty = 0;
let holding = false;

function onMove(e: PointerEvent) {
  pointer.clientX = e.clientX;
  pointer.clientY = e.clientY;
  pointer.inside = true;
  tx = (e.clientX / window.innerWidth) * 2 - 1;
  ty = -((e.clientY / window.innerHeight) * 2 - 1);
}

function release() {
  if (!holding) return;
  holding = false;
  pointer.relX = pointer.clientX;
  pointer.relY = pointer.clientY;
  pointer.burst = Math.max(pointer.burst, 0.35 + 0.65 * pointer.hold);
}

function onLeave() {
  release();
  pointer.inside = false;
  tx = 0;
  ty = 0;
}

function onDown(e: PointerEvent) {
  if (!e.isPrimary || (e.target as Element | null)?.closest(INTERACTIVE)) return;
  pointer.clientX = e.clientX;
  pointer.clientY = e.clientY;
  pointer.inside = true;
  holding = true;
}

function onUp(e: PointerEvent) {
  if (!e.isPrimary) return;
  release();
  if (e.pointerType === "touch") onLeave();
}

function tick(now: number) {
  raf = requestAnimationFrame(tick);
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const k = 1 - Math.exp(-dt * 4.5);
  pointer.x += (tx - pointer.x) * k;
  pointer.y += (ty - pointer.y) * k;
  pointer.presence += ((pointer.inside ? 1 : 0) - pointer.presence) * (1 - Math.exp(-dt * 6));
  // rates match the 2D particle field so text and cloud breathe together
  pointer.hold += ((holding ? 1 : 0) - pointer.hold) * (1 - Math.exp(-dt * (holding ? 2.1 : 7.7)));
  pointer.burst *= Math.exp(-dt * 3);
  if (pointer.burst < 0.001) pointer.burst = 0;
  if (pointer.hold < 0.001 && !holding) pointer.hold = 0;
}

/** Start tracking. Returns a release function. */
export function acquirePointer(): () => void {
  if (refs++ === 0) {
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onUp, { passive: true });
    window.addEventListener("blur", onLeave);
    document.documentElement.addEventListener("pointerleave", onLeave);
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--refs === 0) {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("blur", onLeave);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      holding = false;
      pointer.presence = pointer.hold = pointer.burst = 0;
    }
  };
}