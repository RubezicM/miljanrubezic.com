"use client";
import { useRef } from "react";
import type { Content } from "@/lib/strapi";
import { useTick } from "@/lib/useTick";
import { clamp } from "@/lib/world";
import Rich from "./Rich";
import { useSunClaim } from "./useSunClaim";

export default function Experience({ jobs }: Pick<Content, "jobs">) {
  const root = useRef<HTMLElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  const sunY = (h: number) => {
    const r = line.current!.getBoundingClientRect();
    return clamp(h * 0.5, r.top, Math.max(r.top, r.bottom));
  };

  useTick((w) => {
    const r = root.current!.getBoundingClientRect();
    if (r.top > w.h || r.bottom < 0) return;
    const l = line.current!.getBoundingClientRect();
    const y = sunY(w.h);
    line.current!.style.setProperty("--done", `${clamp((y - l.top) / l.height).toFixed(4)}`);
    const boxes = items.current.map((n) => n!.getBoundingClientRect());
    items.current.forEach((n, i) => n!.classList.toggle("on", y >= boxes[i].top - 4 && y < (boxes[i + 1]?.top ?? Infinity) - 4));
  });

  useSunClaim(root, (w) => ({ x: line.current!.getBoundingClientRect().left + 1, y: sunY(w.h), size: 34, color: "#ff7a1a", layer: "front" }));

  return (
    <section id="experience" className="experience" ref={root}>
      <h2>Experience</h2>
      <div className="jobs">
        <div className="timeline" id="timeline" ref={line} aria-hidden="true" />
        <ol>
          {jobs.map((job, i) => (
            <li
              key={`${job.company} ${job.years} ${job.position}`}
              ref={(n) => {
                items.current[i] = n;
              }}
            >
              <p className="job-years">{job.years}</p>
              <div>
                <h3>{job.company}</h3>
                <p className="job-position">{job.position}</p>
                <ul>
                  {job.bullets.map((b) => (
                    <li key={b}>
                      <Rich text={b} />
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
