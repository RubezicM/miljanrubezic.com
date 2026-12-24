"use client";
import { useRef } from "react";
import type { Content } from "@/lib/strapi";
import { useTick } from "@/lib/useTick";
import { lerp, pointerFresh, stacked } from "@/lib/world";
import { useSunClaim } from "./useSunClaim";

export default function Hero({ person }: Pick<Content, "person">) {
  const words = person.name.split(" ");
  const root = useRef<HTMLElement>(null);
  const last = useRef({ t: 0, scroll: 0 });

  useTick((w) => {
    if (w.scroll < w.h) w.mood = "smile";
  });

  // The sun hangs behind him and leans toward the cursor.
  useSunClaim(root, (w) => {
    const narrow = stacked(w);
    const h = narrow ? root.current!.offsetHeight : w.h; // the screen grows when a phone hides its address bar, the hero doesn't
    const size = narrow ? Math.min(w.w * 0.86, h * 0.46) : Math.min(w.h * 0.74, w.w * 0.46);
    const drift = w.reduced ? 0 : Math.sin(w.t * 0.5) * 14;
    const rest = narrow ? { x: w.w * 0.5, y: h * 0.66 } : { x: w.w * 0.735, y: w.h * 0.46 };
    const follow = pointerFresh(w) ? 0.3 : 0;
    // on phones he and the sun are part of the page: move it by exactly what was scrolled, so it can't lag behind him
    const up = narrow ? w.scroll : 0;
    if (narrow && w.t - last.current.t < 0.1) w.sun.y -= w.scroll - last.current.scroll;
    last.current = { t: w.t, scroll: w.scroll };
    return {
      x: lerp(rest.x, w.pointer.x, follow),
      y: lerp(rest.y, w.pointer.y, follow) + drift - up,
      size,
      color: "#ffc42e",
      layer: "back",
      inPage: narrow,
      pull: 22,
      look: follow ? w.pointer : { x: w.w * (0.5 + Math.sin(w.t * 0.45) * 0.3), y: w.h * 0.45 },
    };
  });

  return (
    <section id="top" className="hero" ref={root}>
      <p className="hero-greeting">{person.greeting}</p>
      <h1>
        {words.map((word) => (
          <span key={word} data-cast>
            {word}{" "}
          </span>
        ))}
      </h1>
      <p className="hero-headline">{person.headline}</p>
    </section>
  );
}
