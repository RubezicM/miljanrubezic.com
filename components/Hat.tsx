"use client";
import { useRef, useState } from "react";
import { useTick } from "@/lib/useTick";
import { LANDING, world, type World } from "@/lib/world";

const COLORS = ["#ffc42e", "#ff6433", "#6bd08f", "#ffffff", "#ff9175", "#17233a"];

/** Dots fly out from behind him and fall. */
function burst(box: HTMLElement, w: World) {
  for (let i = 0; i < 46; i++) {
    const dot = document.createElement("i");
    const size = 8 + Math.random() ** 2 * 26;
    const a = (i / 46) * Math.PI * 2 + Math.random() * 0.3;
    const far = Math.min(w.w, w.h) * (0.3 + Math.random() * 0.38);
    const x = Math.cos(a) * far;
    const y = Math.sin(a) * far - w.h * 0.08;
    dot.style.cssText = `left:${w.head.x}px;top:${w.head.y}px;width:${size}px;height:${size}px;background:${COLORS[i % COLORS.length]}`;
    box.append(dot);
    dot.animate(
      [
        { transform: "translate(-50%, -50%) scale(0.2)", easing: "cubic-bezier(0.1, 0.8, 0.3, 1)" },
        { transform: `translate(${x}px, ${y}px) scale(1)`, offset: 0.4, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
        { transform: `translate(${x * 1.12}px, ${y + w.h * 0.6}px) scale(0.5)`, opacity: 1, offset: 0.97 },
        { transform: `translate(${x * 1.12}px, ${y + w.h * 0.62}px) scale(0)`, opacity: 0 },
      ],
      { duration: 1900 + Math.random() * 900 },
    ).onfinish = () => dot.remove();
  }
}

/** The outline of a hat above his head. Click it and he wears it from then on. */
export default function Hat() {
  const button = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const since = useRef(Infinity); // when the outline appeared
  const landed = useRef(false);
  const [worn, setWorn] = useState(false);

  useTick((w) => {
    const hat = w.hat;
    if (hat.on && !landed.current && w.t - hat.at >= LANDING) {
      landed.current = true;
      document.documentElement.dataset.hat = "";
      if (!w.reduced) burst(box.current!, w);
    }
    const node = button.current;
    if (!node) return;
    // not 0: with the address bar hidden a phone screen is taller than the section, so its top never gets there
    const here = hat.ready && node.parentElement!.getBoundingClientRect().top < w.h * 0.25;
    if (!here) since.current = Infinity;
    else if (since.current === Infinity) since.current = w.t + 1.2;
    const t = w.t - since.current;
    // every few seconds he glances up at it
    hat.glance = !w.reduced && !hat.wait && t > 0 && (t + 5) % 8 < 1.1;
    node.classList.toggle("show", t > 0);
    node.classList.toggle("glance", hat.glance);
    if (!here) return;
    node.style.width = `${(hat.size * 0.34).toFixed(1)}px`;
    node.style.transform = `translate(${hat.x.toFixed(1)}px, ${hat.y.toFixed(1)}px) translate(-50%, -75%) rotate(${hat.roll.toFixed(4)}rad)`;
  }, 80);

  const wear = () => {
    Object.assign(world.hat, { on: true, at: world.t, hover: false, glance: false });
    setWorn(true);
  };

  return (
    <>
      <div className="burst" ref={box} aria-hidden="true" />
      {!worn && (
        <button
          type="button"
          className="hat"
          ref={button}
          aria-label="Give Miljan a hat"
          onClick={wear}
          onPointerEnter={() => (world.hat.hover = true)}
          onPointerLeave={() => (world.hat.hover = false)}
        >
          {/* millimetres, seen from the front; the shape matches lib/hat.ts */}
          <svg viewBox="-170 -150 340 200" aria-hidden="true">
            <path d="M-83 0C-82-32-78-72-68-96-60-116-34-122 0-102 34-122 60-116 68-96 78-72 82-32 83 0 108-4 134-16 152-32 146 2 84 24 0 24S-146 2-152-32C-134-16-108-4-83 0Z" />
            <path d="M-83 0C-50 10 50 10 83 0" />
          </svg>
        </button>
      )}
      <p className="sr" role="status">
        {worn ? "Miljan puts the hat on and gives you a thumbs up." : ""}
      </p>
    </>
  );
}
