import type { SceneName } from "@/content/site";
import { clamp, damp, world } from "./world";

/**
 * A disc of dots that draws pictures by changing dot size.
 * Each scene is painted (or computed) as a tiny greyscale image; brightness becomes radius.
 */

const N = world.stream.size;
type Paint = { kind: "paint"; draw: (c: CanvasRenderingContext2D, t: number) => void };
type Cell = { kind: "cell"; at: (x: number, y: number, t: number) => number };

const TAU = Math.PI * 2;

const heart = (c: CanvasRenderingContext2D, s: number) => {
  c.beginPath();
  c.moveTo(0, s * 0.9);
  c.bezierCurveTo(-s * 1.5, -s * 0.15, -s * 0.75, -s * 1.15, 0, -s * 0.35);
  c.bezierCurveTo(s * 0.75, -s * 1.15, s * 1.5, -s * 0.15, 0, s * 0.9);
  c.fill();
};

const scenes: Record<SceneName, Paint | Cell> = {
  // A turning planet with something in orbit.
  world: {
    kind: "cell",
    at(x, y, t) {
      const R = 0.54;
      const r2 = x * x + y * y;
      const tilt = 0.38;
      const ox = x * Math.cos(tilt) + y * Math.sin(tilt);
      const oy = (-x * Math.sin(tilt) + y * Math.cos(tilt)) / 0.24;
      const orbit = Math.hypot(ox, oy);
      const inFront = oy > 0;
      // distance to the ring in screen units, so it is equally thick all the way round
      const off = (Math.abs(orbit - 0.82) * orbit) / Math.hypot(ox, oy / 0.24);
      const ring = off < 0.034 ? 0.8 : 0;
      const a = t * 0.9;
      const moon = Math.hypot(ox - Math.cos(a) * 0.82, (oy - Math.sin(a) * 0.82) * 0.24) < 0.1 ? 1 : 0;
      const moonFront = Math.sin(a) > 0;
      if (r2 < R * R) {
        if (moon && moonFront) return 1;
        if (inFront && ring) return ring;
        if (inFront && off < 0.1) return 0; // gap, so the ring reads in front
        const z = Math.sqrt(R * R - r2);
        const lon = Math.atan2(x, z) + t * 0.35;
        const lat = Math.asin(y / R);
        const land = Math.sin(lon * 2 + Math.sin(lat * 3) * 1.4) + Math.sin(lon * 3.0 - lat * 4 + 1) * 0.8 + Math.sin(lat * 5) * 0.35;
        const limb = z / R < 0.36 ? 0.85 : 0; // outline, so it stays a planet when an ocean faces you
        return Math.max(limb, land > 0.45 ? 1 : 0.26);
      }
      return Math.max(ring, moon);
    },
  },

  // The avatar, live, one frame at a time.
  stream: {
    kind: "cell",
    at(x, y) {
      const d = world.stream.data;
      if (!d) return 0;
      const i = Math.floor(((x + 1) / 2) * N);
      const j = Math.floor(((1 - y) / 2) * N);
      const k = (clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)) * 4;
      const l = (d[k] * 0.35 + d[k + 1] * 0.45 + d[k + 2] * 0.2) / 255;
      // dark ink on a light ground: shadow makes big dots, light makes small ones
      return clamp((0.62 - Math.sqrt(l)) * 2.1 + 0.2, 0.16, 1) * (d[k + 3] / 255);
    },
  },

  // A coin with a heart, spinning.
  coin: {
    kind: "paint",
    draw(c, t) {
      const s = Math.cos(t * 1.5);
      const w = Math.max(Math.abs(s), 0.1);
      c.translate(N / 2, N / 2 + Math.sin(t * 1.5) * 1.2);
      // edge thickness
      const depth = Math.sin(t * 1.5) * 3;
      c.fillStyle = "#777";
      c.beginPath();
      c.ellipse(depth, 0, 18 * w, 18, 0, 0, TAU);
      c.fill();
      c.fillStyle = "#fff";
      c.beginPath();
      c.ellipse(0, 0, 18 * w, 18, 0, 0, TAU);
      c.fill();
      if (w > 0.2) {
        c.scale(w, 1);
        c.fillStyle = "#1c1c1c";
        heart(c, 10);
      }
    },
  },

  // One teacher, a full class; attention travels in waves.
  class: {
    kind: "paint",
    draw(c, t) {
      const disc = (x: number, y: number, r: number, v: number) => {
        c.fillStyle = `rgb(${v * 255} ${v * 255} ${v * 255})`;
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
      };
      disc(N / 2, 9.5, 4.8 + Math.sin(t * 3.2) * 0.4, 1);
      [4, 5, 4].forEach((seats, row) => {
        for (let col = 0; col < seats; col++) {
          const x = N / 2 + (col - (seats - 1) / 2) * 8.4;
          const y = 21.5 + row * 8.6;
          const wave = 0.5 + 0.5 * Math.sin(Math.hypot(x - N / 2, y - 8) * 0.3 - t * 3.2);
          disc(x, y, 2.4 + wave * 1.1, 0.5 + 0.5 * wave);
        }
      });
    },
  },

  // A car on a moving road.
  car: {
    kind: "paint",
    draw(c, t) {
      const bob = Math.sin(t * 9) * 0.25;
      c.translate(N / 2, N / 2 - 1);
      c.scale(0.86, 0.86);
      c.translate(-N / 2, -N / 2);
      c.save();
      c.translate(0, 3 + bob);
      c.fillStyle = "#fff";
      c.beginPath();
      c.moveTo(4, 28);
      c.lineTo(4, 23);
      c.quadraticCurveTo(4.5, 20.5, 9, 20);
      c.lineTo(13, 19.4);
      c.quadraticCurveTo(17, 12.5, 21, 12);
      c.lineTo(29, 12);
      c.quadraticCurveTo(33, 12.4, 37, 19.6);
      c.quadraticCurveTo(43.5, 20.5, 44, 23.5);
      c.lineTo(44, 28);
      c.closePath();
      c.fill();
      c.fillStyle = "#1a1a1a";
      c.beginPath();
      c.moveTo(16, 19.4);
      c.quadraticCurveTo(18.6, 14.6, 21.4, 14.4);
      c.lineTo(23.6, 14.4);
      c.lineTo(23.6, 19.4);
      c.closePath();
      c.moveTo(25.6, 14.4);
      c.lineTo(28.8, 14.4);
      c.quadraticCurveTo(31, 14.8, 33.6, 19.4);
      c.lineTo(25.6, 19.4);
      c.closePath();
      c.fill();
      c.restore();
      for (const x of [13, 35]) {
        c.fillStyle = "#000";
        c.beginPath();
        c.arc(x, 31, 5.6, 0, TAU);
        c.fill();
        c.fillStyle = "#fff";
        c.beginPath();
        c.arc(x, 31, 4.3, 0, TAU);
        c.fill();
        c.strokeStyle = "#000";
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(x - Math.cos(t * 7) * 3, 31 - Math.sin(t * 7) * 3);
        c.lineTo(x + Math.cos(t * 7) * 3, 31 + Math.sin(t * 7) * 3);
        c.stroke();
      }
      c.fillStyle = "#aaa";
      for (let i = -2; i < 6; i++) c.fillRect(i * 12 - ((t * 16) % 12) + 6, 38, 7, 1.4);
    },
  },
};

export class DotMatrix {
  private ctx: CanvasRenderingContext2D;
  private small: CanvasRenderingContext2D;
  private target = new Float32Array(N * N);
  private value = new Float32Array(N * N);
  private scene: SceneName = "world";
  private changedAt = -10;
  private size = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    const s = document.createElement("canvas");
    s.width = s.height = N;
    this.small = s.getContext("2d", { willReadFrequently: true })!;
  }

  show(scene: SceneName, t: number) {
    if (scene === this.scene) return;
    this.scene = scene;
    this.changedAt = t;
  }

  resize() {
    const css = this.canvas.clientWidth;
    const px = Math.round(css * Math.min(window.devicePixelRatio, 2));
    if (px === this.size || !px) return;
    this.size = px;
    this.canvas.width = this.canvas.height = px;
  }

  draw(t: number, dt: number, pointer: { x: number; y: number } | null, still: boolean) {
    this.resize();
    if (!this.size) return;
    const time = still ? 0.6 : t;
    const s = scenes[this.scene];
    let img: Uint8ClampedArray | null = null;
    if (s.kind === "paint") {
      const c = this.small;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = "#000";
      c.fillRect(0, 0, N, N);
      s.draw(c, time);
      img = c.getImageData(0, 0, N, N).data;
    }

    // A new picture spreads outward from the middle.
    const reach = still ? 9 : (t - this.changedAt) * 2.6;
    const cell = this.size / N;
    const { ctx } = this;
    ctx.clearRect(0, 0, this.size, this.size);
    ctx.fillStyle = "#17233a";
    ctx.beginPath();
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const k = j * N + i;
        const x = ((i + 0.5) / N) * 2 - 1;
        const y = ((j + 0.5) / N) * 2 - 1;
        const d = Math.hypot(x, y);
        if (d > 0.965) continue;
        if (d < reach) this.target[k] = img ? img[k * 4] / 255 : (s as Cell).at(x, y, time);
        let to = this.target[k];
        const edge = Math.abs(d - reach);
        if (edge < 0.14) to = Math.max(to, 0.85 * (1 - edge / 0.14));
        if (pointer) {
          const q = (x - pointer.x) ** 2 + (y - pointer.y) ** 2;
          to += 0.45 * Math.exp(-q / 0.02);
        }
        const v = (this.value[k] = still ? to : damp(this.value[k], to, 13, dt));
        const r = cell * (0.07 + 0.43 * clamp(v));
        const cx = (i + 0.5) * cell;
        const cy = (j + 0.5) * cell;
        ctx.moveTo(cx + r, cy);
        ctx.arc(cx, cy, r, 0, TAU);
      }
    }
    ctx.fill();
  }
}
