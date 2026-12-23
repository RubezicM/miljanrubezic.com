"use client";
import { useMemo, useRef } from "react";
import type { Content } from "@/lib/strapi";
import { useTick } from "@/lib/useTick";
import { clamp, lerp } from "@/lib/world";
import { useSunClaim } from "./useSunClaim";

export default function About({ about }: Pick<Content, "about">) {
  const words = useMemo(() => about.split(" "), [about]);
  const root = useRef<HTMLElement>(null);
  const text = useRef<HTMLParagraphElement>(null);
  const spans = useRef<(HTMLSpanElement | null)[]>([]);
  const read = useRef(0);

  // Words ink in as the paragraph crosses the screen; nothing is pinned.
  useTick((w) => {
    const r = text.current!.getBoundingClientRect();
    if (r.top > w.h || r.bottom < 0) return;
    const p = w.reduced ? 1 : clamp((w.h * 0.78 - r.top) / (r.height + w.h * 0.12));
    read.current = p * words.length;
    spans.current.forEach((n, i) => n!.classList.toggle("on", i < read.current));
    w.mood = p > 0.93 ? "smile" : "idle";
  });

  useSunClaim(root, () => {
    const at = clamp(read.current, 0, words.length - 0.001);
    const r = spans.current[Math.floor(at)]!.getBoundingClientRect();
    return { x: lerp(r.left, r.right, at % 1), y: r.top + r.height * 0.52, size: r.height * 1.35, color: "#ffc42e", layer: "mid", pull: 140 };
  });

  return (
    <section id="about" className="about" ref={root}>
      <h2 className="sr">About me</h2>
      <p ref={text}>
        {words.map((word, i) => (
          <span
            key={i}
            className="word"
            ref={(n) => {
              spans.current[i] = n;
            }}
          >
            {word}{" "}
          </span>
        ))}
      </p>
    </section>
  );
}
