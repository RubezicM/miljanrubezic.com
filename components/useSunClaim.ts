"use client";
import { useEffect, useRef, type RefObject } from "react";
import { claims, type SunClaim } from "@/lib/world";

/** While this section is the current one, it decides where the sun goes. */
export function useSunClaim(el: RefObject<HTMLElement | null>, aim: SunClaim["aim"], from = 0.55) {
  const latest = useRef(aim);
  useEffect(() => {
    latest.current = aim;
  });
  useEffect(() => {
    const claim: SunClaim = { el: el.current!, aim: (w) => latest.current(w), from };
    claims.add(claim);
    return () => {
      claims.delete(claim);
    };
  }, [el, from]);
}
