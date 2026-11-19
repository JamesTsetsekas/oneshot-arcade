import { clamp, distance, lerp, random, TAU, type Point } from "./content.ts";

export type Site = Point & { name: string; code: string; color: string };
export const sites: Site[] = [
  { name: "Aerie Market", code: "AM", x: -75, z: -65, color: "#cf7751" },
  { name: "Orchard Steps", code: "OS", x: -128, z: 58, color: "#c1a15b" },
  { name: "Wind Abbey", code: "WA", x: -13, z: 140, color: "#9b89b8" },
  { name: "Sunken Array", code: "SA", x: 125, z: 65, color: "#6fabb0" },
  { name: "Kilnworks", code: "KW", x: 111, z: -63, color: "#c37658" },
  { name: "Breaker Docks", code: "BD", x: 24, z: -151, color: "#689291" },
];
export const landmarks = [
  { name: "Kestrel Relay", x: -17, z: 3 }, { name: "Copper Span", x: 55, z: 50 },
  { name: "Pilot's Rest", x: -110, z: -117 }, { name: "Glass Quarry", x: 159, z: -17 },
  { name: "The Sundial", x: 38, z: 104 }, { name: "Signal Wreck", x: -164, z: -27 },
  { name: "Juniper Camp", x: -63, z: 93 }, { name: "Vane Station", x: 39, z: -57 },
];
export const path = { start: { x: -197, z: -151 }, end: { x: 209, z: 119 } };
export const mapExtent = 235;

export function coast(x: number, z: number) {
  const a = Math.atan2(z / 185, x / 218);
  return Math.hypot(x / 218, z / 185) / (1 + .063 * Math.sin(a * 5 + .8) + .035 * Math.cos(a * 9));
}

export function rawHeight(x: number, z: number) {
  const edge = coast(x, z);
  const abbey = 15 * Math.exp(-((x + 19) ** 2 + (z - 131) ** 2) / 2350);
  const orchard = 11 * Math.exp(-((x + 131) ** 2 + (z - 64) ** 2) / 3700);
  const ridge = 7 * Math.exp(-((x - 47) ** 2 + (z - 42) ** 2) / 8900);
  const waves = 1.7 * Math.sin(x / 29 + z / 26) + 1.35 * Math.cos(z / 19 - x / 33) + .52 * Math.sin(x / 9 + z / 13);
  return 3 + abbey + orchard + ridge + waves - 22 * clamp((edge - .83) / .36, 0, 1) ** 1.7;
}

export function height(x: number, z: number) {
  let y = rawHeight(x, z);
  for (const site of sites) {
    const r = Math.hypot(x - site.x, z - site.z);
    if (r < 37) y = lerp(rawHeight(site.x, site.z) + .25, y, clamp((r - 22) / 15, 0, 1));
  }
  return y;
}

export type Prop = Point & { id: number; type: "house" | "tree" | "rock" | "wall" | "tower" | "stall" | "dish" | "vent" | "grass"; w: number; d: number; h: number; yaw: number; palette: number; solid: boolean };
export const props: Prop[] = [];
const rng = random(51287);
function add(type: Prop["type"], x: number, z: number, w: number, d: number, h: number, palette: number, solid = true, yaw = 0) {
  props.push({ id: props.length, type, x, z, w, d, h, palette, solid, yaw });
}
for (const [i, s] of sites.entries()) {
  for (const [dx, dz, w, d, h] of [[-15,7,9,9,5],[11,10,10,7,5],[-11,-11,8,8,4],[13,-9,8,8,4],[0,18,8,6,6]]) {
    add("house", s.x + dx, s.z + dz, w, d, h + (i === 2 ? 1.5 : 0), i);
  }
  for (const [dx, dz] of [[-5,3],[6,-2],[0,-14]]) add("stall", s.x + dx, s.z + dz, 4.7, 4, 3.1, i, false);
  add(i === 3 ? "dish" : "tower", s.x, s.z + 2, 4.2, 4.2, i === 2 ? 19 : 12, i);
  for (const [dx, dz] of [[-25,-6],[24,3],[-4,25]]) add("wall", s.x + dx, s.z + dz, 7, 1.4, 1.5, i);
}
add("tower", -19, 5, 5, 5, 19, 2);
add("dish", 41, 98, 5, 5, 16, 3);
add("vent", 9, 128, 5, 5, 1, 2, false);
add("vent", -38, -55, 5, 5, 1, 0, false);
add("vent", 103, -100, 5, 5, 1, 4, false);
for (const [i, point] of landmarks.entries()) {
  add("wall", point.x + 5, point.z + 4, 6, 1.6, 1.7, i % 6);
  add("wall", point.x - 4, point.z - 4, 7, 1.4, 1.4, i % 6);
  if (i % 2) add("stall", point.x, point.z + 2, 4, 4, 3, i % 6, false);
}
for (let i = 0; i < 1190; i++) {
  const x = (rng() - .5) * 436, z = (rng() - .5) * 366;
  if (coast(x, z) > .97 || height(x, z) < -.2 || sites.some(s => distance(s, { x,z }) < 27) || landmarks.some(s => distance(s, {x,z}) < 10)) continue;
  const roll = rng(), size = rng();
  if (roll < .24) add("tree", x, z, 1.05, 1.05, 3.6 + 4 * size, i % 4, true, rng() * TAU);
  else if (roll < .42) add("rock", x, z, 1.8 + size * 3.7, 1.5 + size * 3, 1.05 + size * 2.65, i % 4, true, rng() * TAU);
  else add("grass", x, z, 1 + size * 1.7, 1, .35 + .72 * size, i % 4, false, rng() * TAU);
}
// Cover near the chain of authored late-field anchors.
for (let x = -54; x <= 55; x += 13) {
  for (let z = -32; z <= 45; z += 15) {
    const px = x + rng() * 5, pz = z + rng() * 7;
    if (distance({ x:px,z:pz }, landmarks[0]) > 6) add("rock", px, pz, 3.2, 2.8, 1.55 + rng(), 1, true, rng() * TAU);
  }
}

const cellSize = 16;
const cells = new Map<string, Prop[]>();
for (const p of props.filter(p => p.solid)) {
  for (let x = Math.floor((p.x - p.w / 2) / cellSize); x <= Math.floor((p.x + p.w / 2) / cellSize); x++) {
    for (let z = Math.floor((p.z - p.d / 2) / cellSize); z <= Math.floor((p.z + p.d / 2) / cellSize); z++) {
      const key = x + "," + z;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key)!.push(p);
    }
  }
}

export function obstacle(x: number, z: number, y: number, radius = 0) {
  const x0 = Math.floor((x - radius) / cellSize), x1 = Math.floor((x + radius) / cellSize);
  const z0 = Math.floor((z - radius) / cellSize), z1 = Math.floor((z + radius) / cellSize);
  for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
    for (const p of cells.get(cx + "," + cz) ?? []) {
      if (Math.abs(x - p.x) < p.w * .5 + radius && Math.abs(z - p.z) < p.d * .5 + radius &&
        y < height(p.x, p.z) + p.h && y >= height(p.x, p.z) - .9) return p;
    }
  }
  return undefined;
}

export function clearPoint(x: number, z: number): Point {
  if (!obstacle(x, z, height(x, z), .8)) return { x, z };
  for (let r = 2; r <= 14; r += 2) for (let i = 0; i < 12; i++) {
    const px = x + r * Math.cos(i * TAU / 12), pz = z + r * Math.sin(i * TAU / 12);
    if (!obstacle(px, pz, height(px, pz), .8)) return { x: px, z: pz };
  }
  return { x, z };
}

export type Vec3 = Point & { y: number };
export function trace(from: Vec3, direction: Vec3, max: number, step = .7) {
  for (let d = .25; d < max; d += step) {
    const x = from.x + direction.x * d, y = from.y + direction.y * d, z = from.z + direction.z * d;
    if (y < Math.max(-1.5, height(x, z)) + .08 || obstacle(x, z, y)) return d;
  }
  return max;
}

export function ground(x: number, z: number) {
  const base = Math.max(-1.3, height(x, z));
  const prop = obstacle(x, z, height(x, z) + .2);
  return prop ? Math.max(base, height(prop.x, prop.z) + prop.h) : base;
}
