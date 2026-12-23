"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { stories } from "@/content/site";
import { DotMatrix } from "@/lib/matrix";
import { useTick } from "@/lib/useTick";
import { clamp, pointerFresh } from "@/lib/world";
import { useSunClaim } from "./useSunClaim";

export default function Work() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const matrix = useRef<DotMatrix | null>(null);
  const [index, setIndex] = useState(0);
  const story = stories[index];

  useEffect(() => {
    matrix.current = new DotMatrix(canvas.current!);
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty("--story", story.color); // for the menu
  }, [story.color]);

  useTick((w) => {
    const r = canvas.current!.getBoundingClientRect();
    const seen = r.top < w.h && r.bottom > 0;
    w.stream.wanted = seen && story.scene === "stream";
    if (!seen) return;
    // the dots only exist where the sun is, so they arrive with it
    const away = Math.hypot(w.sun.x - (r.left + r.width / 2), w.sun.y - (r.top + r.height / 2)) / r.width;
    canvas.current!.style.opacity = clamp(1.25 - away * 2.5 - Math.abs(1 - w.sun.size / r.width)).toFixed(3);
    matrix.current!.show(story.scene, w.t);
    matrix.current!.draw(
      w.t,
      w.dt,
      pointerFresh(w, 3000) ? { x: ((w.pointer.x - r.left) / r.width) * 2 - 1, y: ((w.pointer.y - r.top) / r.height) * 2 - 1 } : null,
      w.reduced,
    );
  });

  // Here the sun is the disc the pictures are drawn on.
  useSunClaim(root, () => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: r.width, color: story.color, layer: "mid", pull: 60 };
  }, 0.72);

  return (
    <section id="work" className="work" ref={root} aria-labelledby="work-title">
      <h2 id="work-title">Things I've built</h2>
      <ul className="work-list">
        {stories.map((s, i) => (
          <li key={s.scene}>
            <button
              type="button"
              style={{ "--tint": s.color } as CSSProperties}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              onFocus={() => setIndex(i)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setIndex(i)}
            >
              <span>{s.title}</span>
            </button>
          </li>
        ))}
      </ul>
      <canvas ref={canvas} className="matrix" aria-hidden="true" />
      <div className="work-detail" aria-live="polite">
        {stories.map((s, i) => (
          <div key={s.scene} hidden={i !== index}>
            <p className="story-text">{s.text}</p>
            <p className="story-meta">
              {s.company}, {s.years}. {s.tools.join(", ")}.
            </p>
            {s.link && (
              <a href={s.link.href} target="_blank" rel="noopener noreferrer">
                {s.link.label}
              </a>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
