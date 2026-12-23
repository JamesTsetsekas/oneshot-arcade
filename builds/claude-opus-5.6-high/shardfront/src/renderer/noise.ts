/** Cosmetic noise for terrain dressing. Never used by the simulation. */
function hash(x: number, y: number, s: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const hash2 = hash;

/** Tileable value noise with period p. */
export function vnoise(x: number, y: number, p: number, s: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const w = (n: number) => ((n % p) + p) % p;
  const a = hash(w(xi), w(yi), s);
  const b = hash(w(xi + 1), w(yi), s);
  const c = hash(w(xi), w(yi + 1), s);
  const d = hash(w(xi + 1), w(yi + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x: number, y: number, p: number, oct: number, s: number): number {
  let a = 0.5;
  let t = 0;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    t += a * vnoise(x, y, p, s + i);
    n += a;
    a *= 0.5;
    x *= 2;
    y *= 2;
    p *= 2;
  }
  return t / n;
}

/** Tileable Voronoi: distance to the nearest cell border and a random value per cell. */
export function voronoi(x: number, y: number, p: number, s: number): [number, number] {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  let id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = (((xi + i) % p) + p) % p;
    const cy = (((yi + j) % p) + p) % p;
    const px = xi + i + hash(cx, cy, s);
    const py = yi + j + hash(cx, cy, s + 7);
    const d = Math.hypot(px - x, py - y);
    if (d < d1) { d2 = d1; d1 = d; id = hash(cx, cy, s + 13); } else if (d < d2) d2 = d;
  }
  return [d2 - d1, id];
}

/** RGBA detail texture: fbm, crack distance, cell id, grit. */
export function detailTexture(size: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = i / size;
    const v = j / size;
    const k = (j * size + i) * 4;
    const w = fbm(u * 8, v * 8, 8, 3, 90) * 0.7;
    const [edge, id] = voronoi(u * 14 + w, v * 14 + w, 14, 5);
    out[k] = fbm(u * 6, v * 6, 6, 6, 1) * 255;
    out[k + 1] = Math.min(1, edge * 2.4) * 255;
    out[k + 2] = id * 255;
    out[k + 3] = fbm(u * 48, v * 48, 48, 3, 40) * 255;
  }
  return out;
}
