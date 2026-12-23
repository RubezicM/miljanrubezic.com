"use client";
import { useRef, useState } from "react";
import { showPreferences } from "vanilla-cookieconsent";
import type { Content } from "@/lib/strapi";
import { useTick } from "@/lib/useTick";
import { celebrating } from "@/lib/world";
import Hat from "./Hat";
import { useSunClaim } from "./useSunClaim";

/** Seconds he keeps watching the dot when nothing happens to it. */
const ATTENTION = 2;

export default function Contact({ person }: Pick<Content, "person">) {
  const root = useRef<HTMLElement>(null);
  const stop = useRef<HTMLSpanElement>(null);
  const ring = useRef<HTMLElement>(null);
  const held = useRef<{ x: number; y: number } | null>(null);
  const hovered = useRef(false);
  const found = useRef(false); // someone has dragged the dot, no more hints
  const hintAt = useRef(0);
  const watchUntil = useRef(0);
  const lastRun = useRef(-1);
  const [copied, setCopied] = useState(false);

  useTick((w) => {
    const r = root.current!.getBoundingClientRect();
    if (r.top < w.h * 0.6) w.mood = celebrating(w) ? "happy" : "smile";
  });

  // The full stop. Pick it up and he watches it; let go and it springs home.
  useSunClaim(root, (w) => {
    const r = stop.current!.getBoundingClientRect();
    const home = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const settled = Math.abs(root.current!.getBoundingClientRect().top) < w.h * 0.25;
    const you = { x: w.head.x + (w.w / 2 - w.head.x) * 0.3, y: w.head.y };

    // Arriving, touching the dot or getting the hat makes him watch it; after a while he looks up at you.
    const returned = w.t - lastRun.current > 0.3;
    lastRun.current = w.t;
    if (!settled || returned || held.current || hovered.current || celebrating(w)) watchUntil.current = w.t + ATTENTION;
    const watching = w.t < watchUntil.current;
    w.hat.wait = watching;
    const look = watching || !w.hat.ready ? { x: w.sun.x, y: w.sun.y } : { ...you };

    if (celebrating(w)) {
      // the full stop leaves its sentence to shine behind him; he looks at you
      hintAt.current = w.t + 6;
      if (!w.reduced) return { x: w.head.x, y: w.head.y, size: Math.min(w.h * 0.86, w.w * 0.9), color: "#ffc42e", layer: "back", pull: 60, calm: 0.62, look: you };
    }
    if (!held.current && (w.hat.hover || w.hat.glance)) Object.assign(look, { x: w.hat.x, y: w.hat.y - w.hat.size * 0.25 });
    const base = { color: "#ff6433", layer: "front", look } as const;
    if (held.current) return { ...base, ...held.current, size: r.width * 1.25, pull: 420 };

    if (!settled || w.reduced) hintAt.current = w.t + 1.6;
    let hop = 0;
    if (!found.current && w.t > hintAt.current) {
      hop = 1;
      if (w.t > hintAt.current + 0.13) {
        hintAt.current = w.t + 4.5;
        ring.current!.animate(
          [
            { transform: "scale(1)", opacity: 0.8 },
            { transform: "scale(2.5)", opacity: 0 },
          ],
          { duration: 900, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
        );
      }
    }
    return {
      ...base,
      x: home.x + hop * r.width * 0.2,
      y: home.y - hop * r.width * 0.5,
      size: r.width * (hovered.current ? 1.18 : 1),
      pull: settled ? 130 : 60,
      calm: settled ? 0.3 : 0.82,
    };
  });

  const drop = () => {
    held.current = null;
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(person.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.location.href = `mailto:${person.email}`;
    }
  };

  return (
    <section id="contact" className="contact" ref={root}>
      <h2>
        <span data-cast>Let's</span>
        <span data-cast>
          talk
          <span
            className="full-stop"
            ref={stop}
            aria-hidden="true"
            onPointerEnter={() => (hovered.current = true)}
            onPointerLeave={() => (hovered.current = false)}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              held.current = { x: e.clientX, y: e.clientY };
              found.current = true;
            }}
            onPointerMove={(e) => {
              if (held.current) held.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={drop}
            onPointerCancel={drop}
            onLostPointerCapture={drop}
          >
            <i ref={ring} />
          </span>
        </span>
      </h2>
      <div className="contact-row">
        <div className="contact-mail">
          <a href={`mailto:${person.email}`}>{person.email}</a>
          <button type="button" onClick={copy} aria-live="polite">
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <ul>
          <li>
            <a href={person.github} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
          </li>
          <li>
            <a href={person.linkedin} target="_blank" rel="noopener noreferrer">
              LinkedIn
            </a>
          </li>
        </ul>
        <p>
          © {person.copyright}
          {process.env.NEXT_PUBLIC_GA_ID && (
            <button type="button" className="cookie-settings" onClick={showPreferences}>
              Cookie settings
            </button>
          )}
        </p>
      </div>
      <Hat />
    </section>
  );
}
