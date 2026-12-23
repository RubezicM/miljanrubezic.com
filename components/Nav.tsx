"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useTick } from "@/lib/useTick";
import Logo from "./Logo";

/** Label, section, and the underline while that section is on screen: its colour, strong enough to see on its own background. */
const links = [
  // ["Work", "#work", "var(--story)"], // the chosen project's colour, set in Work.tsx
  ["Experience", "#experience", "#f2a200"],
  ["Services", "#services", "#ff5a2b"],
  ["Contact", "#contact", "#6540dc"],
];

export default function Nav() {
  const root = useRef<HTMLElement>(null);
  const last = useRef(0);
  const sections = useRef<Element[]>([]);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    sections.current = links.map(([, href]) => document.querySelector(href)!);
  }, []);

  useTick((w) => {
    const now = sections.current.findLastIndex((s) => s.getBoundingClientRect().top < w.h * 0.45);
    if (now !== active) setActive(now);
  });

  // Steps aside while you read down, comes back when you scroll up.
  useTick((w) => {
    const d = w.scroll - last.current;
    if (Math.abs(d) < 6) return;
    last.current = w.scroll;
    root.current!.classList.toggle("away", d > 0 && w.scroll > 80);
    root.current!.classList.toggle("over", w.scroll > 80);
  });

  return (
    <header className="nav" ref={root}>
      <a href="#top" className="logo" aria-label="rwd, back to top">
        <Logo />
        <span>rwd</span>
      </a>
      <nav aria-label="Main">
        {links.map(([label, href, tint], i) => (
          <a key={href} href={href} aria-current={i === active ? "location" : undefined} style={{ "--tint": tint } as CSSProperties}>
            {label}
          </a>
        ))}
      </nav>
    </header>
  );
}
