"use client";
import Lenis from "lenis";
import { useEffect, useRef, useState } from "react";
import type { AvatarStage, Pose } from "@/lib/avatar";
import { addTick, claims, clamp, damp, lerp, rgb, runTicks, smooth, stacked, world, type RGB, type SunAim, type World } from "@/lib/world";

const MAX_WAIT = 4500; // the sun rises anyway on slow connections

const LAYERS = { back: "0", mid: "3", front: "8" };
const DISC = 600; // must match .sun in globals.css

/** The page starts in the morning; each of these sections brings its own time of day (colours in globals.css). */
const DAY = [
  ["work", "--noon"],
  ["experience", "--afternoon"],
  ["services", "--golden"],
  ["contact", "--dusk"],
];

/** Where he stands when he is on stage. */
function placeFor(w: World, dusk: boolean, h = w.h): Pose {
  const rest = { dusk: +dusk, ahead: false, top: 0, cut: null };
  if (!stacked(w)) return { ...rest, x: w.w * 0.765, y: w.h * 0.42, head: Math.min(w.h * 0.36, w.w * 0.25), yaw: -0.12 };
  const short = dusk && h < 720;
  const ahead = !w.hat.glance; // on phones he looks at you, not at the dot
  return { ...rest, ahead, x: w.w * 0.5, y: h * (short ? 0.73 : dusk ? 0.7 : 0.64), head: Math.min(h * (short ? 0.19 : 0.23), w.w * 0.42), yaw: 0 };
}

/**
 * He stands beside the hero and about text, sinks out of frame before the next section arrives
 * (on phones he is part of the hero and the page scrolls him away),
 * and rises again for contact (later on phones, where the contact links pass through his spot first).
 */
function poseFor(w: World, hero: HTMLElement, next: HTMLElement, contact: HTMLElement): Pose | null {
  const c = contact.getBoundingClientRect().top / w.h;
  if (c < 1) {
    const place = placeFor(w, true);
    return { ...place, y: place.y + (1 - smooth(stacked(w) ? (0.65 - c) / 0.65 : 1 - c)) * w.h * 0.95 };
  }
  if (stacked(w)) {
    const h = hero.offsetHeight; // not the screen: that grows when the address bar hides
    if (w.scroll >= h) return null;
    // his shirt dissolves where the hero ends, so it never sits behind the about text
    return { ...placeFor(w, false, h), top: -w.scroll, cut: { edge: h, fade: clamp(w.scroll, 1, h * 0.11) } };
  }
  const place = placeFor(w, false);
  const leave = smooth((1.02 - next.getBoundingClientRect().top / w.h) / 0.5);
  return leave < 1 ? { ...place, y: place.y + leave * w.h * 0.95 } : null;
}

/** Without WebGL, the pixel-streaming story draws the still portrait instead of the live one. */
async function streamStill() {
  const img = new Image();
  img.src = "/avatar/still.webp";
  await img.decode();
  const n = world.stream.size;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const ctx = c.getContext("2d")!;
  const side = img.width;
  ctx.setTransform(1, 0, 0, -1, 0, n); // WebGL buffers start at the bottom row
  ctx.filter = "brightness(0.75) contrast(1.2)";
  ctx.drawImage(img, 0, img.height * 0.12, side, side, 0, 0, n, n);
  world.stream.data = new Uint8Array(ctx.getImageData(0, 0, n, n).data);
}

export default function Stage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const disc = useRef<HTMLDivElement>(null);
  const still = useRef<HTMLImageElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const w = world;
    const el = canvas.current!;
    const lenis = new Lenis({ lerp: 0.11, anchors: true });
    const hero = document.getElementById("top")!;
    const next = (document.getElementById("work") ?? document.getElementById("experience"))!; // the work section can be hidden
    const contact = document.getElementById("contact")!;
    const casting = [...document.querySelectorAll<HTMLElement>("[data-cast]")];
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let avatar: AvatarStage | null = null;
    let alive = true;
    let frame = 0;
    let painted = "";
    const nav = document.querySelector<HTMLElement>(".nav")!;
    const css = getComputedStyle(document.documentElement);
    const morning = rgb(css.getPropertyValue("--morning").trim());
    const day = DAY.flatMap(([id, name]) => {
      const el = document.getElementById(id);
      return el ? [{ el, color: rgb(css.getPropertyValue(name).trim()) }] : [];
    });
    const born = performance.now();

    const resize = () => {
      w.w = document.documentElement.clientWidth;
      w.h = window.innerHeight;
      avatar?.resize(el.clientWidth, el.clientHeight);
    };
    const setMotion = () => {
      w.reduced = motion.matches;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return; // a finger taps and scrolls, it isn't a cursor to follow
      w.pointer.x = e.clientX;
      w.pointer.y = e.clientY;
      w.pointer.lastMove = performance.now();
    };
    const press = (e: PointerEvent) => {
      move(e);
      if ((e.target as Element).closest?.("a, button")) return;
      if (!w.reduced) w.sun.size *= 1.12;
    };

    w.started = false;
    resize();
    setMotion();
    // before sunrise: below the horizon
    Object.assign(w.sun, { x: w.w * 0.62, y: w.h * 1.5, vx: 0, vy: 0, size: w.h * 0.5 });
    Object.assign(w.look, { x: w.w * 0.6, y: w.h * 0.4 });

    import("@/lib/avatar")
      .then(async ({ AvatarStage }) => {
        if (!alive) return;
        if (!document.createElement("canvas").getContext("webgl2")) throw new Error("no WebGL");
        avatar = new AvatarStage(el);
        avatar.resize(el.clientWidth, el.clientHeight);
        await avatar.load();
      })
      .catch(() => {
        avatar?.dispose();
        avatar = null;
        if (!alive) return;
        setFallback(true);
        streamStill().catch(() => {});
      })
      .finally(() => {
        // a short beat, so the sunrise isn't lost in the page load
        const wait = Math.max(0, 350 - (performance.now() - born));
        setTimeout(() => alive && begin(), wait);
      });
    const begin = () => {
      if (w.started) return;
      w.started = true;
      w.startedAt = w.t;
      document.documentElement.classList.add("started");
    };
    const giveUp = setTimeout(begin, MAX_WAIT);

    let inPage = false;
    const removeSun = addTick(() => {
      const sun = w.sun;
      const node = disc.current!;
      if (w.started) {
        // the lowest section that has arrived; by position, because sections can register in any order
        let current = null;
        let lowest = -Infinity;
        for (const c of claims) {
          const top = c.el.getBoundingClientRect().top;
          if (top <= w.h * c.from && top > lowest) {
            current = c;
            lowest = top;
          }
        }
        const aim: SunAim | undefined = current?.aim(w);
        if (aim) {
          if (w.reduced) {
            sun.x = aim.x;
            sun.y = aim.y;
            sun.size = aim.size;
          } else {
            // spring, in small steps so it stays stable on slow frames
            const k = aim.pull ?? 95;
            const c = 2 * Math.sqrt(k) * (aim.calm ?? 0.82);
            const steps = Math.ceil(w.dt / 0.008);
            const s = w.dt / steps;
            for (let i = 0; i < steps; i++) {
              sun.vx += ((aim.x - sun.x) * k - sun.vx * c) * s;
              sun.vy += ((aim.y - sun.y) * k - sun.vy * c) * s;
              sun.x += sun.vx * s;
              sun.y += sun.vy * s;
            }
            sun.size = damp(sun.size, aim.size, 8, w.dt);
          }
          const to = rgb(aim.color);
          sun.rgb = sun.rgb.map((v, i) => damp(v, to[i], w.reduced ? 1000 : 9, w.dt)) as typeof sun.rgb;
          node.style.zIndex = LAYERS[aim.layer];
          inPage = !!aim.inPage;
          const look = aim.look ?? aim;
          w.look.x = damp(w.look.x, look.x, 12, w.dt);
          w.look.y = damp(w.look.y, look.y, 12, w.dt);
        }
      }
      node.style.backgroundColor = `rgb(${sun.rgb.map(Math.round).join(" ")})`;
      node.style.position = inPage ? "absolute" : "";
      node.style.transform = `translate3d(${sun.x.toFixed(2)}px,${(sun.y + (inPage ? w.scroll : 0)).toFixed(2)}px,0) scale(${(sun.size / DISC).toFixed(4)})`;
    }, 50);

    // Big type casts a soft shadow away from the light.
    const removeShadows = addTick(() => {
      const near = casting
        .map((n) => ({ n, r: n.getBoundingClientRect() }))
        .filter(({ r }) => r.bottom > 0 && r.top < w.h);
      for (const { n, r } of near) {
        n.style.setProperty("--sx", clamp((r.left + r.width / 2 - w.look.x) / (w.w * 0.5), -1, 1).toFixed(3));
        n.style.setProperty("--sy", clamp((r.top + r.height / 2 - w.look.y) / (w.h * 0.5) + 0.35, -1, 1).toFixed(3));
      }
    }, 60);

    const removeAvatar = addTick(() => {
      const pose = poseFor(w, hero, next, contact);
      if (avatar?.ready && pose && w.started) pace(avatar); // before drawing: a resize wipes the canvas
      if (pose) el.classList.toggle("in-page", !!pose.cut);
      avatar?.render(w, pose);
      if (still.current) {
        const style = still.current.style;
        style.visibility = pose ? "visible" : "hidden";
        if (pose) {
          still.current.classList.toggle("in-page", !!pose.cut);
          style.transform = pose.cut ? "" : `translateY(${(pose.y - placeFor(w, !!pose.dusk).y).toFixed(1)}px)`;
          // the still picture ends exactly at the edge
          style.maskImage = pose.cut ? `linear-gradient(#000 calc(100% - ${pose.cut.fade.toFixed()}px), transparent)` : "";
        }
      }
      // one background for the whole page: each colour melts into the next as its section comes up, so there are no edges
      let sky = morning;
      for (const { el, color } of day) {
        const t = smooth((1 - el.getBoundingClientRect().top / w.h) / 0.75);
        if (t > 0) sky = sky.map((v, i) => lerp(v, color[i], t)) as RGB;
      }
      const page = sky.map(Math.round).join(" ");
      if (page !== painted) {
        painted = page;
        document.documentElement.style.backgroundColor = `rgb(${page})`;
        nav.style.setProperty("--page", `rgb(${page})`);
      }
    }, 70);

    // If he is on screen and frames are slow, draw him less sharp. If that doesn't help, put it back and stop trying.
    let gap = 0;
    let slow = { sum: 0, n: 0, before: 0, done: false };
    const pace = (a: AvatarStage) => {
      if (slow.done || gap > 250) return;
      slow.sum += gap;
      if (++slow.n < 90) return;
      const average = slow.sum / slow.n;
      const ratio = Math.min(window.devicePixelRatio, a.sharpness);
      if (slow.before && average > slow.before * 0.9) {
        a.sharpness = Math.min(2, a.sharpness / 0.75);
        a.resize(el.clientWidth, el.clientHeight);
        slow.done = true;
      } else if (average > 22 && ratio > 1) {
        a.sharpness = Math.max(1, ratio * 0.75);
        a.resize(el.clientWidth, el.clientHeight);
        slow = { sum: 0, n: 0, before: average, done: false };
      } else slow = { sum: 0, n: 0, before: 0, done: false };
    };

    let last = performance.now();
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      gap = now - last;
      w.dt = clamp((now - last) / 1000, 0.001, 0.05);
      w.t += w.dt;
      last = now;
      lenis.raf(now);
      w.scroll = window.scrollY;
      runTicks();
    };
    frame = requestAnimationFrame(loop);

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", press, { passive: true });
    motion.addEventListener("change", setMotion);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      clearTimeout(giveUp);
      removeSun();
      removeShadows();
      removeAvatar();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", press);
      motion.removeEventListener("change", setMotion);
      lenis.destroy();
      avatar?.dispose();
      document.documentElement.classList.remove("started");
    };
  }, []);

  return (
    <>
      <div ref={disc} className="sun" aria-hidden="true" />
      <canvas ref={canvas} className="avatar" aria-hidden="true" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {fallback && <img ref={still} className="avatar-still" src="/avatar/still.webp" alt="" />}
    </>
  );
}
