import * as THREE from "three";

/**
 * A felt hat, built from rings of [half width, half depth, height] in metres.
 * The origin is the middle of the opening, where it rests on the head. Outline twin: components/Hat.tsx
 */
type Ring = [number, number, number];
const SIDES = 72;

const BRIM: Ring[] = [
  [0.151, 0.166, -0.002],
  [0.153, 0.168, 0.001],
  [0.15, 0.165, 0.004],
  [0.132, 0.148, 0.004],
  [0.11, 0.127, 0.003],
  [0.087, 0.105, 0.004],
];
const CROWN: Ring[] = [
  [0.084, 0.102, 0.006],
  [0.083, 0.101, 0.03],
  [0.08, 0.098, 0.055],
  [0.076, 0.093, 0.08],
  [0.07, 0.086, 0.098],
  [0.06, 0.074, 0.109],
  [0.045, 0.056, 0.114],
  [0.028, 0.035, 0.115],
  [0.012, 0.015, 0.115],
  [0.0005, 0.0005, 0.115],
];
const BAND: Ring[] = [
  [0.0845, 0.1025, 0.005],
  [0.0862, 0.1042, 0.007],
  [0.0852, 0.1032, 0.031],
  [0.0825, 0.1005, 0.0325],
];

const ease = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

function shell(rings: Ring[]) {
  const pos: number[] = [];
  const index: number[] = [];
  rings.forEach(([rx, rz, y], j) => {
    for (let i = 0; i < SIDES; i++) {
      const a = (i / SIDES) * Math.PI * 2;
      const cx = Math.sin(a);
      const cz = Math.cos(a);
      // brim: sides curl up, front dips
      const out = ease((rx - 0.087) / 0.066);
      const lift = out * (0.03 * cx * cx - 0.016 * Math.max(0, cz) ** 2);
      // crown: pinched at the front, creased along the top
      const high = ease((y - 0.045) / 0.06);
      const x = cx * rx * (1 - 0.24 * high * ease((cz * rz) / 0.07));
      const crease = 0.026 * high * Math.exp(-((x / 0.026) ** 2)) * (1 - 0.5 * ease((-cz * rz) / 0.09));
      pos.push(x, y + lift - crease, cz * rz);
      if (j < rings.length - 1) {
        const k = (i + 1) % SIDES;
        const [p, q, r, s] = [j * SIDES + i, j * SIDES + k, (j + 1) * SIDES + i, (j + 1) * SIDES + k];
        index.push(p, q, r, q, s, r);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function buildHat() {
  const felt = new THREE.MeshStandardMaterial({ color: "#26365a", roughness: 0.92, side: THREE.DoubleSide });
  const ribbon = new THREE.MeshStandardMaterial({ color: "#ff6433", roughness: 0.6 });
  const hat = new THREE.Group();
  for (const [rings, mat] of [[[...BRIM, ...CROWN], felt], [BAND, ribbon]] as const) {
    const mesh = new THREE.Mesh(shell(rings as Ring[]), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false; // so the warm-up render in avatar.ts reaches it
    hat.add(mesh);
  }
  return hat;
}
