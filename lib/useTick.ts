"use client";
import { useEffect, useRef } from "react";
import { addTick, type World } from "./world";

export function useTick(fn: (w: World) => void, order = 0) {
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  });
  useEffect(() => addTick((w) => latest.current(w), order), [order]);
}
