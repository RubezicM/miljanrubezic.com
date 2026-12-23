"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Content } from "@/lib/strapi";
import { useTick } from "@/lib/useTick";
import { clamp, damp, pointerFresh, smooth } from "@/lib/world";
import ServiceArt from "./ServiceArt";
import { useSunClaim } from "./useSunClaim";

const MIN = 320;
const SIZES = [
  { name: "Phone", width: 390 },
  { name: "Tablet", width: 820 },
  { name: "Desktop", width: Infinity },
];
/** Index into SIZES. The limits are the container breakpoints in globals.css. */
const sizeOf = (width: number) => (width < 660 ? 0 : width < 1040 ? 1 : 2);

/** A page inside the page. Drag its edge and the services reflow like a real responsive layout. */
export default function Services({ services, skills }: Pick<Content, "services" | "skills">) {
  const root = useRef<HTMLElement>(null);
  const bay = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLButtonElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const tools = useRef<HTMLUListElement>(null);
  const share = useRef(1); // 0 = phone, 1 = full width
  const goal = useRef(1);
  const owned = useRef(false); // true once the visitor has taken the handle
  const seen = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [dragging, setDragging] = useState(false);
  const [size, setSize] = useState(2);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  /** Runs one picture from "before" to "after". They all rest on "after". */
  const play = (i: number, wait = 420) => {
    const card = frame.current!.querySelectorAll<HTMLElement>("article")[i];
    clearTimeout(timers.current[i]);
    delete card.dataset.on;
    timers.current[i] = setTimeout(() => (card.dataset.on = ""), wait);
  };

  const space = () => bay.current!.clientWidth;
  const resizable = () => space() > 700;

  useTick((w) => {
    const r = bay.current!.getBoundingClientRect();
    if (r.top > w.h || r.bottom < 0) return;
    const full = space();
    if (!seen.current && r.top < w.h * 0.6) {
      seen.current = true;
      services.forEach((_, i) => play(i, 250 + i * 380));
    }
    if (!resizable()) {
      frame.current!.style.width = "";
      return;
    }
    // Until someone grabs it, scrolling opens the frame from phone to desktop.
    if (!owned.current) goal.current = w.reduced ? 1 : smooth((w.h * 0.72 - r.top) / (w.h * 0.4));
    share.current = w.reduced ? goal.current : damp(share.current, goal.current, dragging ? 40 : 12, w.dt);
    const width = Math.round(MIN + (full - MIN) * share.current);
    frame.current!.style.width = `${width}px`;
    readout.current!.textContent = `${width} px`;
    if (sizeOf(width) !== size) setSize(sizeOf(width));
    const max = String(full);
    if (handle.current!.getAttribute("aria-valuemax") !== max) handle.current!.setAttribute("aria-valuemax", max);
    const now = String(width);
    if (handle.current!.getAttribute("aria-valuenow") !== now) handle.current!.setAttribute("aria-valuenow", now);
  });

  useSunClaim(root, (w) => {
    // past the frame, the sun drifts behind the tools
    const s = tools.current!.getBoundingClientRect();
    if (s.top < w.h * 0.62) {
      const look = { size: Math.min(w.w * 0.32, 300), color: "#ff6a3d", layer: "mid", pull: 40 } as const;
      if (pointerFresh(w, 2500) && w.pointer.y > s.top - 60 && w.pointer.y < s.bottom + 60) return { ...look, x: w.pointer.x, y: w.pointer.y };
      const t = w.reduced ? 0 : w.t * 0.7;
      return { ...look, x: s.left + s.width * (0.45 + Math.sin(t) * 0.4), y: clamp(w.h * 0.5, s.top, Math.max(s.top, s.bottom)) + Math.cos(t * 1.3) * 40 };
    }
    if (!resizable()) {
      const r = bay.current!.getBoundingClientRect();
      return { x: r.left, y: clamp(w.h * 0.5, r.top, Math.max(r.top, r.bottom)), size: 26, color: "#ff6a3d", layer: "front" };
    }
    const r = handle.current!.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: dragging ? 58 : 46, color: "#ff5a36", layer: "front" };
  });

  const drag = (e: PointerEvent<HTMLButtonElement>) => {
    if (!dragging) return;
    const left = bay.current!.getBoundingClientRect().left;
    goal.current = clamp((e.clientX - left - MIN) / (space() - MIN));
  };
  const snap = (width: number) => {
    owned.current = true;
    goal.current = clamp((width - MIN) / (space() - MIN));
    services.forEach((_, i) => play(i, 450 + i * 130));
  };
  const key = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -0.08, ArrowRight: 0.08, Home: -1, End: 1 }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    owned.current = true;
    goal.current = clamp(goal.current + step);
  };

  return (
    <section id="services" className="services" ref={root}>
      <h2>Services</h2>
      <div className="services-bar">
        <p>Drag the sun. The page inside should behave at every width.</p>
        <div className="sizes" role="group" aria-label="Preview size">
          {SIZES.map((s, i) => (
            <button key={s.name} type="button" aria-pressed={size === i} onClick={() => snap(s.width)}>
              {s.name}
            </button>
          ))}
        </div>
      </div>
      <div className="bay" ref={bay}>
        <div className={`frame${dragging ? " dragging" : ""}`} ref={frame}>
          <div className="frame-page">
            {services.map((s, i) => (
              <article key={s.title} onPointerEnter={() => !dragging && play(i)}>
                <h3>{s.title}</h3>
                <ServiceArt title={s.title} index={i} />
                <p>{s.text}</p>
              </article>
            ))}
          </div>
          <button
            ref={handle}
            type="button"
            className="handle"
            role="slider"
            aria-label="Preview width"
            aria-valuemin={MIN}
            aria-valuemax={1400}
            aria-valuenow={1400}
            onKeyDown={key}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              owned.current = true;
              setDragging(true);
            }}
            onPointerMove={drag}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
          >
            <span ref={readout} />
          </button>
        </div>
      </div>
      <h3 className="sr">Tools I work with</h3>
      <ul className="skills" ref={tools}>
        {skills.map((s) => (
          <li key={s}>
            {s}
          </li>
        ))}
      </ul>
    </section>
  );
}
