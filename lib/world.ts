/**
 * One clock, one pointer, one sun.
 * Sections read from and write to this object inside `useTick`; React never re-renders per frame.
 */

export type RGB = [number, number, number];
export type Mood = "idle" | "smile" | "happy";

export const world = {
  w: 1,
  h: 1,
  t: 0,
  dt: 0.016,
  scroll: 0,
  reduced: false,
  /** true once the avatar is ready (or we gave up waiting): the sun may rise */
  started: false,
  startedAt: 0,
  pointer: { x: 0, y: 0, lastMove: -1e9 },
  sun: { x: 0, y: 0, vx: 0, vy: 0, size: 0, rgb: [255, 196, 46] as RGB },
  /** where the avatar looks and where the light comes from */
  look: { x: 0, y: 0 },
  mood: "idle" as Mood,
  /** middle of his face on screen, in CSS pixels */
  head: { x: 0, y: 0 },
  /** the hat: where it sits on screen (size = pixels per metre), and whether he wears it. No glances at it while `wait` */
  hat: { ready: false, on: false, at: -1e9, x: 0, y: 0, size: 0, roll: 0, hover: false, glance: false, wait: false },
  /** live luminance grid of the avatar, for the pixel-streaming story */
  stream: { wanted: false, size: 48, data: null as Uint8Array | null },
};

export type World = typeof world;
type Tick = (w: World) => void;

const ticks = new Set<{ fn: Tick; order: number }>();
let sorted: { fn: Tick; order: number }[] = [];

export function addTick(fn: Tick, order = 0) {
  const entry = { fn, order };
  ticks.add(entry);
  sorted = [...ticks].sort((a, b) => a.order - b.order);
  return () => {
    ticks.delete(entry);
    sorted = [...ticks].sort((a, b) => a.order - b.order);
  };
}

export const runTicks = () => {
  for (const t of sorted) t.fn(world);
};

/** Phones and portrait tablets: avatar below the text instead of beside it. Mirrors the media query in globals.css. */
export const stacked = (w: World) => w.w < 820 || w.w <= w.h;

/** Seconds from the click until the hat touches his head. */
export const LANDING = 0.5;
/** The few seconds after he gets the hat: sun behind him, thumb up. */
export const celebrating = (w: World) => w.hat.on && w.t - w.hat.at < 3.1;

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
};
export const damp = (a: number, b: number, lambda: number, dt: number) => lerp(a, b, 1 - Math.exp(-lambda * dt));

/** Reads #rrggbb and #rgb; the build shortens colours in the CSS when it can. */
export const rgb = (hex: string): RGB => {
  const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, "$&$&") : hex;
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
};

/** How recently the visitor moved the mouse, for things that follow it. */
export const pointerFresh = (w: World, ms = 4500) => !w.reduced && performance.now() - w.pointer.lastMove < ms;

export type SunAim = {
  x: number;
  y: number;
  /** diameter in px */
  size: number;
  color: string;
  /** back: behind everything. mid: above section backgrounds, below their content. front: on top. */
  layer: "back" | "mid" | "front";
  /** spring stiffness; a big sun moves slower */
  pull?: number;
  /** damping ratio: 1 settles without overshoot, lower swings past and back */
  calm?: number;
  look?: { x: number; y: number };
  /** the page scrolls it, like the text around it; x and y are still where it is on screen */
  inPage?: boolean;
};

/** Sections claim the sun in page order; the last one whose top has passed the trigger line wins. */
export type SunClaim = {
  el: HTMLElement;
  aim: (w: World) => SunAim;
  /** how far up the screen the section must be before it takes the sun (1 = as soon as it appears) */
  from: number;
};
export const claims = new Set<SunClaim>();
