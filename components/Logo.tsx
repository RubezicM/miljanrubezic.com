"use client";
import { useRef } from "react";
import { useTick } from "@/lib/useTick";
import { damp } from "@/lib/world";

/** A dot with a beard. The eyes follow whatever the avatar is looking at. Static twin: public/icon.svg */
export default function Logo() {
  const svg = useRef<SVGSVGElement>(null);
  const eyes = useRef<SVGGElement>(null);
  const at = useRef({ x: 0, y: 0 });

  useTick((w) => {
    const r = svg.current!.getBoundingClientRect();
    const dx = w.look.x - (r.left + r.width / 2);
    const dy = w.look.y - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy) || 1;
    const reach = Math.min(1, d / 120);
    at.current.x = damp(at.current.x, (dx / d) * 3.4 * reach, 10, w.dt);
    at.current.y = damp(at.current.y, (dy / d) * 2.2 * reach, 10, w.dt);
    eyes.current!.setAttribute("transform", `translate(${at.current.x.toFixed(2)} ${at.current.y.toFixed(2)})`);
  }, 80);

  return (
    <svg ref={svg} viewBox="0 0 40 42" aria-hidden="true">
      <circle cx="20" cy="20" r="18" fill="#f4ad88" />
      <path d="M2 18.5c3 .6 5.200 3.900 8.600 3.300C14 21.200 16.500 19.600 20 19.600s6 1.600 9.400 2.200c3.400.6 5.600-2.700 8.600-3.300C38.600 31.500 31 41.500 20 41.500S1.400 31.500 2 18.500Z" fill="#cf5f27" />
      <path d="M15 27.200c2.800 2.700 7.200 2.700 10 0" fill="none" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" />
      <g className="logo-hat">
        <path d="M7.500 6.500C8-2 9.500-7 13.500-7.500c2.500-.3 4 1.700 6.500 1.700s4-2 6.500-1.700C30.500-7 32-2 32.500 6.500Z" fill="#17233a" />
        <path d="M7.300 7.500 7.700 2.500c8 2.200 16.600 2.200 24.600 0l.4 5Z" fill="#ff6433" />
        <path d="M-1.500 3.500C2 6 5 6.500 7.500 6.500c8 1.800 17 1.800 25 0 2.500 0 5.500-.5 9-3C40 9.500 31 11.500 20 11.500S0 9.500-1.500 3.500Z" fill="#17233a" />
      </g>
      <g ref={eyes} fill="#17233a">
        <g className="logo-blink">
          <circle cx="13.500" cy="14" r="2.200" />
          <circle cx="26.500" cy="14" r="2.200" />
        </g>
      </g>
    </svg>
  );
}
