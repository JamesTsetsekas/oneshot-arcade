import { Geo, MAT, type Hex, type Style } from './geo';
import { HUMAN, RigDef, type HumanStyle } from './rig';
import { BASES, KINDS } from '../content/items';
import type { Equipment } from '../items/inventory';
import type { ClassId } from '../content/stats';

export interface Model { geo: Geo; rig: RigDef; anim: 'human' | 'insect' | 'quad' | 'mite' | 'swarm' | 'static' | 'engine' | 'float'; style: HumanStyle; tip?: [string, [number, number, number]] }
const C = { iron: 0x4a4a52, steel: 0x7d828c, brass: 0xa8803c, oxid: 0x4f7f72, bone: 0xcfc4a8, cloth: 0x37323a, red: 0x7a2420, leather: 0x4b3526, dark: 0x1d1a20, ember: 0xff6a1f, cyan: 0x58e6ee, violet: 0xa04dff, skin: 0x9a7560, ash: 0x5d5654, wood: 0x5c4330 };
const cloth = (c: Hex, o: Partial<Style> = {}): Style => ({ c, m: MAT.cloth, ...o });
const metal = (c: Hex, o: Partial<Style> = {}): Style => ({ c, m: MAT.metal, ...o });
const wood = (c: Hex = C.wood): Style => ({ c, m: MAT.wood });
const flesh = (c: Hex, o: Partial<Style> = {}): Style => ({ c, m: MAT.flesh, ...o });
const glow = (c: Hex, g = 1): Style => ({ c, glow: g, jitter: 0 });
const B = HUMAN.index as { [k: string]: number };
const human = () => { const g = new Geo(); g.joints = HUMAN.abs; return g; };

/** Shared body: limbs, torso and boots with thickness and palette controls. */
function body(g: Geo, o: { torso: Style; legs: Style; arms: Style; boots: Style; hands: Style; bulk?: number; robe?: Style; legless?: boolean }) {
  const k = o.bulk ?? 1;
  g.at(B.hips!, () => { g.box(0, 0, 0, 0.34 * k, 0.2, 0.24 * k, o.legs, 0.95, 0.95); if (o.robe) { g.lathe(0, -0.42, 0, [[0.4 * k, -0.5], [0.36 * k, -0.3], [0.27 * k, 0.1], [0.2 * k, 0.5]], 9, o.robe, false, [0, 0, 0], [1, 0.86]); } });
  g.at(B.spine!, () => g.box(0, 0.1, 0, 0.34 * k, 0.26, 0.24 * k, o.torso, 1.12, 1.05));
  g.at(B.chest!, () => { g.box(0, 0.1, 0, 0.44 * k, 0.3, 0.29 * k, o.torso, 0.92, 0.86); g.cyl(0, 0.29, 0, 0.08, 0.07, 0.1, o.arms, 6); });
  for (const s of ['R', 'L'] as const) {
    const x = s === 'R' ? 1 : -1;
    g.at(B[`arm${s}`]!, () => g.cyl(0.015 * x, -0.14, 0, 0.068 * k, 0.088 * k, 0.32, o.arms, 7)); g.at(B[`fore${s}`]!, () => g.cyl(0, -0.13, 0, 0.056 * k, 0.074 * k, 0.28, o.arms, 7)); g.at(B[`hand${s}`]!, () => g.box(0, -0.04, 0, 0.1 * k, 0.12, 0.1 * k, o.hands, 0.9, 0.9));
    if (!o.legless) { g.at(B[`leg${s}`]!, () => g.cyl(0, -0.21, 0, 0.082 * k, 0.115 * k, 0.46, o.legs, 7)); g.at(B[`shin${s}`]!, () => { g.cyl(0, -0.2, 0, 0.066 * k, 0.088 * k, 0.42, o.boots, 7); g.box(0, -0.42, 0.055, 0.13 * k, 0.12, 0.29 * k, o.boots, 0.85, 0.7, [0, -0.03]); }); }
  }
}
function pauldron(g: Geo, side: 'R' | 'L', s: Style, trim: Style, k = 1) {
  const x = side === 'R' ? 1 : -1;
  g.at(B[`arm${side}`]!, () => { g.push(0.03 * x, 0.06, 0, 0, 0, -0.35 * x); g.ball(0, 0, 0, 0.17 * k, s, 8, [1.1, 0.72, 1.15]); g.lathe(0, -0.07 * k, 0, [[0.19 * k, 0], [0.2 * k, 0.03], [0.17 * k, 0.05]], 9, trim); g.box(0.02 * x, 0.12 * k, 0, 0.05, 0.1 * k, 0.26 * k, trim, 0.5, 0.6); g.pop(); });
}
function cloakGeo(g: Geo, s: Style, w = 0.5, len = 1.1, ragged = true) {
  g.at(B.cloak!, () => { g.poly([[-w * 0.5, 0.05, 0.03], [w * 0.5, 0.05, 0.03], [w * 0.66, -0.47, -0.05], [-w * 0.66, -0.47, -0.05]], s, [1, 1, 0.85, 0.85]); g.poly([[w * 0.5, 0.05, 0.03], [w * 0.56, 0, 0.14], [w * 0.78, -0.47, 0.06], [w * 0.66, -0.47, -0.05]], s, 0.85); g.poly([[-w * 0.56, 0, 0.14], [-w * 0.5, 0.05, 0.03], [-w * 0.66, -0.47, -0.05], [-w * 0.78, -0.47, 0.06]], s, 0.85); });
  g.at(B.cloak2!, () => { const n = 5, l = len - 0.45; for (let i = 0; i < n; i++) { const a = -w * 0.72 + (w * 1.44 * i) / n, b = a + (w * 1.44) / n, d = ragged ? (i % 2 ? 0.12 : 0) + (i === 2 ? 0.05 : 0) : 0; g.poly([[a, 0, 0], [b, 0, 0], [b * 1.1, -l + d, -0.04], [(a + b) * 0.55, -l - 0.06 + d, -0.05], [a * 1.1, -l + d, -0.04]], s, [0.85, 0.85, 0.5, 0.45, 0.5]); } });
}
function hood(g: Geo, s: Style, face: Style, eyes?: Style) {
  g.at(B.head!, () => { g.lathe(0, 0.1, -0.015, [[0.19, -0.16], [0.185, -0.02], [0.17, 0.1], [0.1, 0.2], [0, 0.24]], 9, s, true, [0.12, 0, 0], [0.95, 1.12]); g.box(0, 0.07, 0.115, 0.2, 0.24, 0.12, face, 0.8, 0.9); g.box(0, 0.21, 0.15, 0.27, 0.07, 0.1, s, 0.7, 0.7, [0, 0], [0.35, 0, 0]); if (eyes) { g.box(0.045, 0.1, 0.18, 0.04, 0.02, 0.02, eyes); g.box(-0.045, 0.1, 0.18, 0.04, 0.02, 0.02, eyes); } });
}

/* ---------- weapons (grip at origin, business end toward +Y) ---------- */
export function weaponGeo(g: Geo, kind: string, look: number, relic = false) {
  const trim = metal(look > 3 ? C.brass : C.iron), head = metal([0x5a5652, 0x5f5146, 0x8a7440, 0x9a6a34, 0x86888f, 0x4f7f72, 0x3b4656][look] ?? 0x86888f), fire = glow(relic ? 0xff8a3a : look >= 5 ? C.cyan : C.ember, relic || look >= 2 ? 0.8 : 0);
  if (kind === 'mace') {
    g.cyl(0, 0.2, 0, 0.026, 0.03, 0.78, wood(), 6); g.cyl(0, -0.2, 0, 0.045, 0.035, 0.07, trim, 6);
    g.cyl(0, 0.62, 0, 0.09, 0.1, 0.22, head, 6, [0, 0, 0], false); const n = look % 2 ? 4 : 6; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; g.push(0, 0.62, 0, 0, a, 0); g.slab([[0.06, -0.12], [0.2, -0.04], [0.2, 0.06], [0.06, 0.14]], 0.035, head, 0, 0, 0, [0, 0, 0], 0.15); g.pop(); }
    g.cyl(0, 0.78, 0, 0.05, 0.015, 0.12, trim, 6); if (fire.glow) g.cyl(0, 0.62, 0, 0.105, 0.105, 0.05, fire, 6);
  } else if (kind === 'maul') {
    g.cyl(0, 0.3, 0, 0.032, 0.036, 1.4, wood(), 6); g.push(0, 1.02, 0, 0, 0, Math.PI / 2); g.cyl(0, 0, 0, 0.17, 0.17, 0.32, head, 8, [0, 0, 0], false); g.cyl(0, 0.2, 0, 0.21, 0.19, 0.1, trim, 8, [0, 0, 0], false); g.cyl(0, -0.2, 0, 0.19, 0.21, 0.1, trim, 8, [0, 0, 0], false); if (fire.glow) { g.cyl(0, 0.255, 0, 0.12, 0.12, 0.02, fire, 8); g.cyl(0, -0.255, 0, 0.12, 0.12, 0.02, fire, 8); } g.pop(); g.cyl(0, 1.22, 0, 0.05, 0.01, 0.14, trim, 6);
  } else if (kind === 'bow') {
    const wd = look > 4 ? metal(C.steel) : wood(look === 3 ? C.bone : C.wood); const k = 0.95 + look * 0.03, P: [number, number, number][] = [[0, -0.72 * k, -0.2], [0, -0.58 * k, -0.02], [0, -0.28 * k, 0.1], [0, 0, 0.05], [0, 0.28 * k, 0.1], [0, 0.58 * k, -0.02], [0, 0.72 * k, -0.2]];
    g.tube(P.slice(0, 4), 0.02, 0.036, wd, 6); g.tube(P.slice(3), 0.036, 0.02, wd, 6); g.box(0, 0, 0.05, 0.055, 0.16, 0.07, cloth(C.leather)); g.tube([P[0]!, [0, 0, -0.2], P[6]!], 0.006, 0.006, look > 4 || relic ? glow(C.cyan, 0.6) : cloth(0xcabfa5), 3); if (look > 2 || relic) { g.box(0, 0.58 * k, 0, 0.05, 0.1, 0.06, trim); g.box(0, -0.58 * k, 0, 0.05, 0.1, 0.06, trim); }
  } else if (kind === 'crossbow') {
    g.box(0, 0.22, 0, 0.07, 0.85, 0.09, wood(), 0.8, 0.8); g.tube([[-0.44, 0.34, 0], [-0.24, 0.52, 0], [0, 0.56, 0], [0.24, 0.52, 0], [0.44, 0.34, 0]], 0.028, 0.028, head, 6); g.tube([[-0.44, 0.34, 0], [0, 0.18, 0.03], [0.44, 0.34, 0]], 0.007, 0.007, cloth(0xcabfa5), 3); g.box(0, 0.45, 0.06, 0.03, 0.3, 0.03, fire.glow ? fire : trim);
  } else if (kind === 'halberd') { g.cyl(0, 0.25, 0, 0.03, 0.03, 2.1, wood(), 6); g.slab([[0, 0.95], [0.3, 1.02], [0.36, 1.25], [0.02, 1.35]], 0.04, head, 0, 0, 0, [0, Math.PI / 2, 0], 0.2); g.cyl(0, 1.5, 0, 0.05, 0.005, 0.42, head, 4); }
  else if (kind === 'quill') { g.cyl(0, 0.2, 0, 0.03, 0.01, 0.8, cloth(C.bone), 5); g.slab([[-0.09, 0.2], [0.09, 0.3], [0.03, 0.85], [-0.05, 0.7]], 0.015, cloth(0x3a2f4e)); }
}
export function shieldGeo(g: Geo, look: number) {
  const face = [wood(0x4d3a2a), wood(0x5a4430), metal(0x9a7738), metal(0x596069), metal(C.oxid), metal(0x3b4656)][look] ?? metal(C.steel), rim = metal(look > 3 ? C.brass : C.iron);
  const pts: [number, number][] = look === 0 ? [[-0.2, -0.5], [0.2, -0.5], [0.29, 0.18], [0.18, 0.46], [-0.18, 0.46], [-0.29, 0.18]] : look === 2 || look === 4 ? Array.from({ length: 10 }, (_, i) => [Math.sin((i / 10) * 6.283) * 0.4, -Math.cos((i / 10) * 6.283) * 0.4] as [number, number]) : [[0, -0.56], [0.27, -0.28], [0.32, 0.36], [0, 0.45], [-0.32, 0.36], [-0.27, -0.28]];
  g.slab(pts.map(([a, b]) => [a * 1.08, b * 1.08]), 0.05, rim, 0, 0, 0); g.slab(pts, 0.1, face, 0, 0, 0.02, [0, 0, 0], 0.2); g.ball(0, 0, 0.08, 0.09, rim, 8, [1, 1, 0.7]); g.box(0, 0.05, 0.075, 0.05, 0.62, 0.025, rim); if (look > 1) g.box(0, 0.05, 0.095, 0.02, 0.4, 0.02, glow(look > 3 ? C.cyan : C.ember, 0.7));
}

/** The Warden, rebuilt whenever equipment changes so gear is always visible. */
export function playerModel(cls: ClassId, tone: number, eq: Equipment): Model {
  const g = human(), chest = eq.chest ? BASES[eq.chest.base]!.look : -1, helm = eq.head ? BASES[eq.head.base]!.look : -1, cinder = cls === 'cinder';
  const skins = [0xb08468, 0x8a5f45, 0x5e4030, 0xc9a084], skin = flesh(skins[tone % 4]!); const plateC = [0x5b5560, 0x5b5560, 0x4a3f3c, 0x676d78, 0x6d747e, 0x7c4f36, 0x3f4a4c, 0x8a8c92, 0x59707c][chest] ?? 0x56505a;
  const trim = metal(chest >= 5 ? C.brass : 0x9b7a45), plate = metal(plateC, { gloss: 0.6 }), wornCloth = cloth(cinder ? 0x5a2a24 : 0x2f4a4c), legs = cloth(cinder ? 0x3a343c : 0x36302b), boots = cloth(eq.boots ? 0x4a3828 : 0x3d3028);
  const armored = chest >= 3, bulk = cinder ? 1.1 : 0.94;
  body(g, { torso: armored || cinder ? plate : cloth(chest >= 2 ? 0x54402c : 0x4a4238), legs, arms: cinder ? metal(plateC, { gloss: 0.4 }) : cloth(0x3d4844), boots, hands: eq.gloves ? cloth(0x5a4630) : skin, bulk });
  // belt, tabard and buckle
  g.at(B.hips!, () => { g.box(0, 0.09, 0, 0.4 * bulk, 0.07, 0.29 * bulk, cloth(C.leather)); g.box(0, 0.09, 0.15 * bulk, 0.09, 0.08, 0.03, trim); g.box(0, -0.2, 0.135, 0.2, 0.46, 0.02, wornCloth, 0.8, 1); g.box(0, -0.2, -0.135, 0.24, 0.46, 0.02, wornCloth, 0.8, 1); for (const x of [-1, 1]) g.box(0.2 * x, -0.08, 0.02, 0.05, 0.26, 0.22, armored || cinder ? plate : cloth(C.leather), 0.9, 0.9, [0, 0], [0, 0, 0.16 * x]); });
  g.at(B.chest!, () => { g.box(0, 0.1, 0.135 * bulk, 0.3 * bulk, 0.24, 0.05, armored || cinder ? plate : cloth(C.leather), 1.1, 1); if (cinder) { g.box(0, 0.11, 0.17 * bulk, 0.05, 0.16, 0.02, glow(C.ember, 0.95)); for (const x of [-1, 1]) g.box(0.085 * x, 0.09, 0.168 * bulk, 0.025, 0.1, 0.02, glow(C.ember, 0.75)); } else { g.box(-0.02, 0.06, 0.165 * bulk, 0.07, 0.42, 0.03, cloth(0x6a4c30), 1, 1, [0, 0], [0, 0, 0.65]); } g.lathe(0, 0.25, 0, [[0.17, -0.03], [0.19, 0.02], [0.13, 0.08]], 9, cinder ? trim : wornCloth); });
  if (cinder) { pauldron(g, 'R', plate, trim, 1.2); pauldron(g, 'L', plate, trim, 1.35); cloakGeo(g, wornCloth, 0.44, 0.95); for (const s of ['R', 'L']) { g.at(B[`fore${s}`]!, () => g.cyl(0, -0.12, 0, 0.09, 0.105, 0.2, plate, 7)); g.at(B[`shin${s}`]!, () => { g.cyl(0, -0.14, 0.01, 0.095, 0.11, 0.26, plate, 7); g.ball(0, 0.02, 0.06, 0.075, trim, 6); }); } }
  else { pauldron(g, 'L', cloth(0x54402c), trim, 0.95); if (armored) pauldron(g, 'R', plate, trim, 0.85); cloakGeo(g, cloth(0x27454a), 0.52, 1.18); g.at(B.chest!, () => g.lathe(0, 0.22, 0, [[0.27, -0.08], [0.25, 0.02], [0.14, 0.12]], 10, cloth(0x2d4f54), true, [0, 0, 0], [1, 0.8])); }
  // head
  if (helm < 0 && cinder) g.at(B.head!, () => { g.ball(0, 0.1, 0.01, 0.135, skin, 9, [0.92, 1.14, 1]); g.ball(0, 0.15, -0.02, 0.148, cloth([0x2a2220, 0x15120f, 0x8a8078, 0x6a3a20][tone % 4]!), 8, [0.98, 0.95, 1.02]); g.box(0, 0.05, 0.14, 0.05, 0.05, 0.04, skin); });
  else if (cinder || helm === 1 || helm === 3 || helm >= 6) g.at(B.head!, () => { const m = metal([0x6b6670, 0x7a7f88, 0x57504b, 0x9a7738, 0x565b66, 0x8a6a3a, C.oxid, 0x4a4248][Math.max(0, helm)]!); g.lathe(0, 0.08, 0, [[0.14, -0.13], [0.165, -0.02], [0.16, 0.1], [0.1, 0.2], [0, 0.24]], 9, m, true, [0, 0, 0], [0.95, 1.08]); g.box(0, 0.09, 0.15, 0.22, 0.035, 0.06, cloth(C.dark)); g.box(0.05, 0.09, 0.178, 0.05, 0.016, 0.02, glow(cinder ? C.ember : C.cyan, 0.9)); g.box(-0.05, 0.09, 0.178, 0.05, 0.016, 0.02, glow(cinder ? C.ember : C.cyan, 0.9)); g.box(0, 0, 0.16, 0.05, 0.16, 0.05, m, 1.2, 1); g.box(0, 0.25, -0.03, 0.035, 0.16, 0.3, trim, 0.8, 0.55); if (helm === 7) for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; g.cyl(Math.sin(a) * 0.18, 0.26, Math.cos(a) * 0.18, 0.02, 0.004, 0.16, glow(C.ember, 0.6), 4); } });
  else hood(g, cloth(helm < 0 ? 0x27454a : [0x3a3238, 0, 0x4b4442, 0, 0x2a2733, 0x7a5a30][helm] || 0x27454a), helm === 2 ? cloth(0xb8ab94) : cloth(C.dark), glow(C.cyan, 0.7));
  // weapons
  const mk = eq.main ? BASES[eq.main.base]!.kind : null, two = !!mk && !!KINDS[mk].twoHand, bow = mk === 'bow' || mk === 'crossbow';
  if (mk && !bow) g.at(B.handR!, () => { g.push(0, -0.05, 0.02, 1.15, 0, 0, 1.18); weaponGeo(g, mk, BASES[eq.main!.base]!.look, eq.main!.rarity === 'relic'); g.pop(); });
  if (mk === 'bow') g.at(B.handL!, () => { g.push(0, -0.05, 0.03, 0.1, 0, 0, 1.12); weaponGeo(g, 'bow', BASES[eq.main!.base]!.look, eq.main!.rarity === 'relic'); g.pop(); });
  if (mk === 'crossbow') g.at(B.handL!, () => { g.push(0, -0.05, 0.05, 1.57, 0, 0, 1.1); weaponGeo(g, 'crossbow', BASES[eq.main!.base]!.look, eq.main!.rarity === 'relic'); g.pop(); });
  if (eq.off && BASES[eq.off.base]!.kind === 'shield') g.at(B.foreL!, () => { g.push(-0.1, -0.16, 0.06, -1.45, -0.55, 0, 1.02); shieldGeo(g, BASES[eq.off!.base]!.look); g.pop(); });
  if (!cinder) g.at(B.chest!, () => { g.push(0.1, 0.02, -0.22, 0.12, 0, 0.45); g.cyl(0, 0, 0, 0.065, 0.085, 0.52, cloth(0x5a4128), 7); for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.026; g.cyl(x, 0.34, (i % 2) * 0.03, 0.007, 0.007, 0.2, wood(0xb39a72), 3); g.box(x, 0.43, (i % 2) * 0.03, 0.03, 0.07, 0.008, cloth(i % 2 ? 0xc6402c : 0xd8cdb4)); } g.pop(); });
  return { geo: g, rig: HUMAN, anim: 'human', style: { twoHand: two && !bow, bow, shield: !!eq.off && !bow, hunch: bow ? 0.12 : 0.05 }, tip: mk && !bow ? ['handR', two ? [0, 0.5, 1.15] : [0, 0.33, 0.78]] : ['handL', [0, 0, 0.3]] };
}

/* ---------- townsfolk ---------- */
export function npcModel(id: string): Model {
  const g = human(); const skin = flesh(id === 'artificer' ? 0x6b4a38 : id === 'healer' ? 0xb58a70 : id === 'prioress' ? 0x9a7258 : 0xa87a5c);
  const pal = ({ prioress: [0x6e2f26, 0x8b8073], quartermaster: [0x4c4a3a, 0x6b5434], healer: [0xa39a86, 0x5b6a62], artificer: [0x3e4a52, 0x7a5a34] } as Record<string, [number, number]>)[id]!;
  const robe = id === 'prioress' || id === 'healer';
  body(g, { torso: cloth(pal[0]), legs: cloth(0x3a3430), arms: cloth(pal[0]), boots: cloth(0x3a2c22), hands: skin, bulk: id === 'quartermaster' ? 1.25 : 1, ...(robe ? { robe: cloth(pal[0]), legless: true } : {}) });
  g.at(B.head!, () => { g.ball(0, 0.1, 0.01, 0.135, skin, 9, [0.92, 1.14, 1]); g.box(0, 0.06, 0.14, 0.045, 0.05, 0.04, skin); });
  if (id === 'prioress') { g.at(B.head!, () => { g.lathe(0, 0.1, -0.03, [[0.2, -0.22], [0.19, 0], [0.16, 0.14], [0, 0.24]], 9, cloth(pal[1]), true, [0.25, 0, 0]); g.lathe(0, 0.2, 0, [[0.17, 0], [0.19, 0.03], [0.17, 0.06]], 9, metal(C.brass)); }); g.at(B.chest!, () => { g.lathe(0, 0.2, 0, [[0.3, -0.12], [0.26, 0], [0.12, 0.12]], 10, cloth(pal[1]), true, [0, 0, 0], [1, 0.8]); g.box(0, 0.02, 0.17, 0.05, 0.18, 0.02, metal(C.brass)); g.box(0, 0.05, 0.17, 0.13, 0.04, 0.02, metal(C.brass)); }); g.at(B.handR!, () => { g.cyl(0, 0.1, 0.02, 0.025, 0.025, 1.9, wood(), 6); g.lathe(0, 1.12, 0.02, [[0.05, -0.1], [0.12, 0], [0.12, 0.1], [0.04, 0.2]], 6, metal(C.brass), false); g.ball(0, 1.17, 0.02, 0.075, glow(C.ember, 1), 7); }); cloakGeo(g, cloth(0x4a1f1b), 0.5, 1.2, false); }
  if (id === 'quartermaster') { g.at(B.head!, () => { g.ball(0, 0.0, 0.08, 0.12, cloth(0x7a6a58), 7, [1, 1.1, 0.7]); g.lathe(0, 0.2, 0, [[0.24, -0.02], [0.24, 0.01], [0.14, 0.03], [0.13, 0.14], [0, 0.15]], 10, cloth(0x4b3526)); }); g.at(B.chest!, () => { g.box(0, -0.05, 0.19, 0.42, 0.5, 0.05, cloth(pal[1]), 0.9, 1); g.box(0.24, -0.2, 0.1, 0.16, 0.2, 0.16, cloth(C.leather)); }); }
  if (id === 'healer') { g.at(B.head!, () => g.lathe(0, 0.09, -0.02, [[0.19, -0.2], [0.18, 0], [0.15, 0.15], [0, 0.21]], 9, cloth(0xd8cfbc), true, [0.2, 0, 0])); g.at(B.hips!, () => { g.box(0, -0.35, 0.3, 0.3, 0.75, 0.02, cloth(0xd8cfbc), 0.7, 1, [0, -0.1]); g.box(0, -0.05, 0.27, 0.12, 0.04, 0.02, cloth(C.red)); g.box(0, -0.05, 0.27, 0.04, 0.12, 0.02, cloth(C.red)); }); }
  if (id === 'artificer') { g.at(B.head!, () => { g.ball(0, 0.16, -0.02, 0.148, cloth(0x1b1614), 8, [0.98, 0.85, 1.02]); for (const x of [-1, 1]) { g.cyl(0.055 * x, 0.12, 0.145, 0.045, 0.045, 0.05, metal(C.brass), 8, [1.57, 0, 0]); g.cyl(0.055 * x, 0.12, 0.172, 0.032, 0.032, 0.01, glow(C.cyan, 0.9), 8, [1.57, 0, 0]); } g.box(0, 0.12, 0, 0.29, 0.03, 0.28, cloth(C.leather)); }); g.at(B.chest!, () => g.box(0, -0.12, 0.16, 0.34, 0.6, 0.03, cloth(pal[1]), 0.8, 1)); g.at(B.handR!, () => { g.push(0, -0.04, 0, 1.2, 0, 0, 0.7); weaponGeo(g, 'mace', 2); g.pop(); }); g.at(B.armL!, () => g.cyl(0, -0.14, 0, 0.1, 0.12, 0.2, metal(C.brass), 7)); }
  return { geo: g, rig: HUMAN, anim: 'human', style: { robe, hunch: id === 'prioress' ? 0.15 : 0.05, ...(id === 'prioress' ? {} : {}) } };
}

/* ---------- enemies ---------- */
const INSECT = new RigDef([{ name: 'body', parent: -1, at: [0, 0.34, 0] }, { name: 'head', parent: 0, at: [0, 0.03, 0.26] }, { name: 'tail', parent: 0, at: [0, 0.03, -0.22] }, ...[0, 1, 2, 3, 4, 5].map((i) => ({ name: `leg${i}`, parent: 0, at: [(i % 2 ? -1 : 1) * 0.16, 0, 0.16 - Math.floor(i / 2) * 0.16] as [number, number, number] })), { name: 'jawR', parent: 1, at: [0.06, -0.03, 0.12] as [number, number, number] }, { name: 'jawL', parent: 1, at: [-0.06, -0.03, 0.12] as [number, number, number] }]);
const QUAD = new RigDef([{ name: 'body', parent: -1, at: [0, 0.68, 0] }, { name: 'chest', parent: 0, at: [0, 0.03, 0.3] }, { name: 'head', parent: 1, at: [0, 0.12, 0.3] }, { name: 'jaw', parent: 2, at: [0, -0.06, 0.08] }, { name: 'tail', parent: 0, at: [0, 0.05, -0.4] }, ...(['FR', 'FL', 'BR', 'BL'] as const).flatMap((k, i) => [{ name: `leg${k}`, parent: i < 2 ? 1 : 0, at: [(i % 2 ? -1 : 1) * 0.15, -0.04, i < 2 ? 0.02 : -0.3] as [number, number, number] }, { name: `paw${k}`, parent: 5 + i * 2, at: [0, -0.3, 0.02] as [number, number, number] }])]);
const FLOAT = new RigDef([{ name: 'body', parent: -1, at: [0, 0.75, 0] }, { name: 'a', parent: 0, at: [0, 0, 0] }, { name: 'b', parent: 0, at: [0, 0, 0] }, { name: 'c', parent: 0, at: [0, 0, 0] }, { name: 'd', parent: 0, at: [0, 0, 0] }, { name: 'e', parent: 0, at: [0, 0, 0] }, { name: 'f', parent: 0, at: [0, 0, 0] }]);
const ENGINE = new RigDef([{ name: 'base', parent: -1, at: [0, 0, 0] }, { name: 'core', parent: 0, at: [0, 3.1, 0] }, { name: 'ring1', parent: 0, at: [0, 3.1, 0] }, { name: 'ring2', parent: 0, at: [0, 3.1, 0] }, { name: 'crown', parent: 0, at: [0, 5, 0] }, ...[0, 1, 2, 3, 4, 5].map((i) => ({ name: `rib${i}`, parent: 0, at: [Math.sin((i / 6) * 6.283) * 1.35, 1.5, Math.cos((i / 6) * 6.283) * 1.35] as [number, number, number] }))]);

function enemyBody(id: string): Model {
  switch (id) {
    case 'crawler': {
      const g = new Geo(); g.joints = INSECT.abs; const J = INSECT.index as Record<string, number>, sh: Style = { c: 0x4a3f3d, m: MAT.stone, gloss: 0.4 }, un: Style = { c: 0x6b3b2a, m: MAT.flesh };
      g.at(J.body!, () => { g.ball(0, 0.02, 0, 0.25, un, 8, [0.9, 0.6, 1.1]); g.rock(0, 0.1, -0.02, [0.27, 0.15, 0.3], 3, sh, 7); g.box(0, 0.17, 0, 0.05, 0.04, 0.3, glow(C.ember, 0.75), 0.5, 0.8); });
      g.at(J.head!, () => { g.rock(0, 0, 0.05, [0.15, 0.11, 0.17], 9, sh, 6); for (const x of [-1, 1]) g.ball(0.07 * x, 0.05, 0.15, 0.03, glow(C.ember, 1), 5); });
      g.at(J.tail!, () => { g.rock(0, 0.04, -0.14, [0.21, 0.16, 0.25], 5, sh, 7); g.cyl(0, 0.1, -0.4, 0.05, 0.005, 0.22, sh, 5, [-1.2, 0, 0]); });
      for (let i = 0; i < 6; i++) { const x = i % 2 ? -1 : 1; g.at(J[`leg${i}`]!, () => g.tube([[0, 0, 0], [0.2 * x, 0.16, 0], [0.36 * x, -0.06, 0], [0.42 * x, -0.34, 0]], 0.035, 0.012, sh, 5)); }
      for (const [k, x] of [['jawR', 1], ['jawL', -1]] as const) g.at(J[k]!, () => g.tube([[0, 0, 0], [0.05 * x, -0.01, 0.09], [0, -0.02, 0.18]], 0.028, 0.008, { c: C.bone, m: MAT.flesh }, 5));
      return { geo: g, rig: INSECT, anim: 'insect', style: {} };
    }
    case 'husk': {
      const g = human(), rag = cloth(0x3f3833), sk = flesh(0x6f6257); body(g, { torso: rag, legs: rag, arms: sk, boots: cloth(0x2c2622), hands: sk, bulk: 1.35 });
      g.at(B.chest!, () => { g.box(0, 0.05, 0.02, 0.66, 0.42, 0.44, rag, 0.85, 0.85); g.tube([[-0.3, 0.28, -0.1], [-0.36, 0.05, 0.22], [0, -0.1, 0.27], [0.36, 0.05, 0.22], [0.3, 0.28, -0.1]], 0.035, 0.035, metal(C.iron), 5); });
      g.at(B.head!, () => { g.lathe(0, 0.1, 0.05, [[0.36, -0.36], [0.33, -0.28], [0.27, -0.1], [0.22, 0.12], [0.12, 0.24], [0, 0.27]], 12, metal(0x86683a, { shade: 0.45 }), true, [0.18, 0, 0]); g.lathe(0, 0.38, 0.0, [[0.05, 0], [0.08, 0.04], [0.04, 0.1]], 8, metal(C.brass)); g.ball(0, -0.2, 0.09, 0.09, glow(C.ember, 0.55), 6); g.box(0, 0.02, 0.32, 0.04, 0.3, 0.02, { c: C.dark }, 1, 1, [0, 0], [-0.15, 0, 0.15]); });
      g.at(B.handR!, () => { g.push(0, 0, 0, 1.2, 0, 0, 1.3); g.cyl(0, 0.3, 0, 0.035, 0.035, 0.9, metal(C.iron), 6); g.ball(0, 0.85, 0, 0.18, metal(0x5a4a34), 8, [1, 1.25, 1]); g.pop(); });
      return { geo: g, rig: HUMAN, anim: 'human', style: { hunch: 0.45, heavy: true, stride: 0.5, armRest: 0.1 }, tip: ['handR', [0, 0.45, 1.1]] };
    }
    case 'archer': {
      const g = human(), rag = cloth(0x3b3a40), bn = flesh(0xa89c84); body(g, { torso: rag, legs: rag, arms: bn, boots: cloth(0x2e2925), hands: bn, bulk: 0.8 });
      hood(g, cloth(0x2a2a31), { c: 0x0c0a0e }, glow(0xffb24a, 1)); cloakGeo(g, cloth(0x2a2a31), 0.42, 0.95);
      g.at(B.chest!, () => { for (let i = 0; i < 3; i++) g.box(0, 0.16 - i * 0.09, 0.13, 0.3, 0.028, 0.04, bn); g.push(0.08, 0, -0.2, 0.1, 0, 0.5); g.cyl(0, 0, 0, 0.05, 0.06, 0.45, cloth(C.leather), 6); g.pop(); });
      g.at(B.handL!, () => { g.push(0, -0.05, 0.03, 0.1, 0, 0, 1.15); weaponGeo(g, 'bow', 3); g.pop(); });
      return { geo: g, rig: HUMAN, anim: 'human', style: { bow: true, hunch: 0.3 } };
    }
    case 'scribe': {
      const g = human(), r = cloth(0x3d3052), t = cloth(0x8b7a4e); body(g, { torso: r, legs: r, arms: r, boots: r, hands: flesh(0x9b8f7e), robe: r, legless: true, bulk: 0.92 });
      g.at(B.head!, () => { g.lathe(0, 0.12, 0, [[0.16, -0.18], [0.17, 0], [0.19, 0.2], [0.05, 0.46], [0, 0.5]], 6, r, false); g.box(0, 0.06, 0.14, 0.2, 0.2, 0.05, flesh(0xb9ae98), 0.8, 1); g.box(0, 0.08, 0.17, 0.15, 0.03, 0.02, glow(C.violet, 1)); g.box(0, 0.32, 0.15, 0.08, 0.2, 0.02, t); });
      g.at(B.chest!, () => { g.box(0, -0.2, 0.17, 0.16, 0.85, 0.02, t, 0.8, 1); g.lathe(0, 0.2, 0, [[0.3, -0.08], [0.27, 0.02], [0.12, 0.1]], 9, cloth(0x2c2240), true, [0, 0, 0], [1, 0.8]); });
      g.at(B.handL!, () => { g.box(-0.02, 0.0, 0.12, 0.34, 0.05, 0.26, cloth(0x2a1d18)); g.box(-0.02, 0.035, 0.12, 0.3, 0.03, 0.23, glow(0xcbb8f0, 0.25)); }); g.at(B.handR!, () => { g.push(0, 0, 0, 0.6, 0, 0, 0.9); weaponGeo(g, 'quill', 0); g.pop(); });
      return { geo: g, rig: HUMAN, anim: 'human', style: { robe: true, hunch: 0.22, armRest: 0.5 } };
    }
    case 'pilgrim': {
      const g = human(), sk = flesh(0x7f6a5a), rg = cloth(0x4a3a2c), ch = metal(0x5b5a60); body(g, { torso: sk, legs: rg, arms: sk, boots: cloth(0x2e241c), hands: sk, bulk: 1.28 });
      g.at(B.hips!, () => { g.lathe(0, -0.2, 0, [[0.32, -0.28], [0.27, 0], [0.24, 0.3]], 8, rg, false); });
      g.at(B.head!, () => { g.lathe(0, 0.08, 0, [[0.12, -0.2], [0.18, -0.08], [0.18, 0.1], [0.08, 0.22], [0, 0.23]], 7, cloth(0x8f7f62), false); g.lathe(0, -0.06, 0, [[0.15, -0.03], [0.17, 0], [0.15, 0.03]], 8, ch); g.box(0, 0.09, 0.17, 0.05, 0.1, 0.02, { c: C.dark }); });
      g.at(B.chest!, () => { for (const a of [0.7, -0.7]) { g.push(0, 0.05, 0, 0, 0, a); g.lathe(0, 0, 0, [[0.31, -0.035], [0.34, 0], [0.31, 0.035]], 10, ch, false, [0, 0, 0], [1, 0.72]); g.pop(); } for (let i = 0; i < 4; i++) g.box(-0.2 + i * 0.13, 0.34, -0.17, 0.06, 0.3, 0.05, wood(0x3f2f22), 0.4, 0.4, [0, 0], [-0.5, 0, (i - 1.5) * 0.2]); });
      g.at(B.handR!, () => { g.push(0, 0, 0, 0.5, 0, 0); for (let i = 0; i < 7; i++) g.lathe(0, 0.12 + i * 0.13, 0, [[0.03, -0.05], [0.05, 0], [0.03, 0.05]], 5, ch, false, [i % 2 ? 1.57 : 0, 0, 0]); g.tube([[0, 1.02, 0], [0, 1.2, 0.02], [0, 1.28, 0.16], [0, 1.14, 0.28], [0, 1.0, 0.22]], 0.05, 0.012, metal(0x7d746a), 6); g.pop(); });
      return { geo: g, rig: HUMAN, anim: 'human', style: { hunch: 0.4, heavy: true, stride: 0.45 }, tip: ['handR', [0, 0.9, 0.7]] };
    }
    case 'warden': {
      const g = human(), pl = metal(0x57706a), br = metal(C.brass); body(g, { torso: pl, legs: metal(0x3d4746), arms: metal(0x3d4746), boots: pl, hands: br, bulk: 1.28 }); pauldron(g, 'R', pl, br, 1.5); pauldron(g, 'L', pl, br, 1.5);
      g.at(B.chest!, () => { g.box(0, 0.08, 0.17, 0.42, 0.34, 0.08, pl, 0.85, 1); g.cyl(0, 0.1, 0.22, 0.1, 0.1, 0.05, br, 10, [1.57, 0, 0]); g.cyl(0, 0.1, 0.245, 0.06, 0.06, 0.03, glow(C.cyan, 1), 10, [1.57, 0, 0]); g.cyl(-0.13, 0.3, -0.2, 0.06, 0.05, 0.42, br, 7); g.cyl(0.13, 0.3, -0.2, 0.06, 0.05, 0.42, br, 7); });
      g.at(B.head!, () => { g.box(0, 0.08, 0, 0.27, 0.3, 0.29, pl, 0.75, 0.8); g.box(0, 0.09, 0.14, 0.2, 0.03, 0.04, glow(C.cyan, 1)); g.box(0, 0.28, -0.02, 0.05, 0.16, 0.26, br, 0.7, 0.6); });
      g.at(B.handR!, () => { g.push(0, 0, 0, 1.0, 0, 0, 1.05); weaponGeo(g, 'halberd', 4); g.pop(); });
      g.at(B.foreL!, () => { g.push(-0.12, -0.2, 0.12, -1.45, -0.5, 0, 1); g.slab([[-0.38, -0.8], [0.38, -0.8], [0.42, 0.5], [0, 0.72], [-0.42, 0.5]], 0.08, br); g.slab([[-0.33, -0.74], [0.33, -0.74], [0.36, 0.45], [0, 0.63], [-0.36, 0.45]], 0.14, pl, 0, 0, 0.02, [0, 0, 0], 0.15); g.cyl(0, 0.05, 0.1, 0.15, 0.13, 0.06, br, 10, [1.57, 0, 0]); g.box(0, 0.05, 0.13, 0.035, 0.7, 0.02, glow(C.cyan, 0.5)); g.pop(); });
      return { geo: g, rig: HUMAN, anim: 'human', style: { shield: true, heavy: true, stride: 0.5 }, tip: ['handR', [0, 0.8, 1.3]] };
    }
    case 'adept': {
      const g = human(), r = cloth(0x6b241c), t = cloth(0x2d1c1a); body(g, { torso: r, legs: r, arms: t, boots: r, hands: flesh(0x9b7a66), robe: r, legless: true, bulk: 0.98 }); hood(g, r, { c: 0x0c0808 }, glow(C.ember, 1));
      g.at(B.head!, () => { for (const x of [-1, 1]) g.tube([[0.12 * x, 0.2, 0], [0.24 * x, 0.34, -0.02], [0.2 * x, 0.52, 0.03]], 0.035, 0.008, metal(C.brass), 5); });
      g.at(B.chest!, () => { g.lathe(0, 0.2, 0, [[0.3, -0.1], [0.27, 0.02], [0.13, 0.1]], 9, t, true, [0, 0, 0], [1, 0.8]); g.box(0, -0.15, 0.17, 0.12, 0.8, 0.02, t); });
      g.at(B.handR!, () => { g.tube([[0, 0, 0], [0.01, -0.2, 0.03], [0, -0.42, 0.04]], 0.012, 0.012, metal(C.brass), 4); g.lathe(0, -0.55, 0.04, [[0.03, -0.14], [0.13, -0.05], [0.14, 0.04], [0.06, 0.15]], 8, metal(C.brass), false); g.lathe(0, -0.55, 0.04, [[0.142, -0.035], [0.15, 0], [0.145, 0.03]], 8, glow(C.ember, 1)); });
      return { geo: g, rig: HUMAN, anim: 'human', style: { robe: true, hunch: 0.15, armRest: 0.35 } };
    }
    case 'hound': {
      const g = new Geo(); g.joints = QUAD.abs; const J = QUAD.index as Record<string, number>, f: Style = { c: 0x3d423c, m: MAT.flesh, gloss: 0.35 }, d: Style = { c: 0x2a2d2b, m: MAT.flesh }, v = glow(0xb05cff, 0.8);
      g.at(J.body!, () => { g.ball(0, 0, -0.12, 0.23, f, 8, [0.85, 0.95, 1.5]); for (let i = 0; i < 4; i++) g.cyl(0, 0.24 - i * 0.015, 0.1 - i * 0.15, 0.035, 0.005, 0.2, d, 4, [-0.5, 0, 0]); g.ball(0.15, 0.08, -0.2, 0.06, v, 5); g.ball(-0.13, 0.11, -0.02, 0.05, v, 5); });
      g.at(J.chest!, () => { g.ball(0, 0, 0, 0.25, f, 8, [0.95, 1.05, 1]); g.cyl(0, 0.09, 0.18, 0.16, 0.12, 0.3, f, 7, [1.1, 0, 0]); g.ball(0.14, 0.12, -0.04, 0.055, v, 5); });
      g.at(J.head!, () => { g.box(0, 0.03, 0.03, 0.2, 0.19, 0.22, f, 0.85, 0.85); g.box(0, 0, 0.21, 0.12, 0.1, 0.22, f, 0.85, 0.85); for (const x of [-1, 1]) { g.cyl(0.08 * x, 0.18, -0.03, 0.045, 0.005, 0.18, d, 4, [-0.4, 0, -0.3 * x]); g.box(0.07 * x, 0.07, 0.14, 0.035, 0.025, 0.03, v); for (let i = 0; i < 3; i++) g.cyl(0.045 * x, -0.06, 0.16 + i * 0.06, 0.012, 0.002, 0.05, { c: C.bone }, 3, [Math.PI, 0, 0]); } });
      g.at(J.jaw!, () => g.box(0, -0.03, 0.12, 0.1, 0.05, 0.22, d, 0.9, 0.9)); g.at(J.tail!, () => g.tube([[0, 0, 0], [0, 0.06, -0.2], [0, 0.18, -0.38]], 0.05, 0.01, d, 5));
      for (const k of ['FR', 'FL', 'BR', 'BL']) { g.at(J[`leg${k}`]!, () => g.cyl(0, -0.14, 0, 0.05, 0.09, 0.34, f, 6)); g.at(J[`paw${k}`]!, () => { g.cyl(0, -0.14, 0, 0.035, 0.05, 0.3, d, 6); g.box(0, -0.29, 0.04, 0.1, 0.07, 0.16, d); }); }
      return { geo: g, rig: QUAD, anim: 'quad', style: {} };
    }
    case 'mite': {
      const g = new Geo(); g.joints = FLOAT.abs; const J = FLOAT.index as Record<string, number>, br = metal(0x6a5230);
      g.at(J.body!, () => { g.ball(0, 0, 0, 0.2, glow(0xff7a22, 1), 9, [1, 1.1, 1]); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; g.tube([[Math.sin(a) * 0.08, 0.27, Math.cos(a) * 0.08], [Math.sin(a) * 0.25, 0.06, Math.cos(a) * 0.25], [Math.sin(a) * 0.23, -0.12, Math.cos(a) * 0.23], [Math.sin(a) * 0.07, -0.25, Math.cos(a) * 0.07]], 0.018, 0.018, br, 4); } g.lathe(0, 0.27, 0, [[0.13, -0.02], [0.12, 0.05], [0.02, 0.13]], 7, br, false); g.lathe(0, -0.26, 0, [[0.03, -0.09], [0.11, 0], [0.09, 0.04]], 7, br, false); g.box(0, 0.05, 0.25, 0.09, 0.05, 0.05, { c: C.dark }); });
      for (const [k, x] of [['a', 1], ['b', -1]] as const) g.at(J[k]!, () => g.poly([[0.1 * x, 0.16, -0.05], [0.42 * x, 0.36, -0.14], [0.56 * x, 0.2, -0.16], [0.4 * x, 0.06, -0.1]], cloth(0x8b6b4a), [1, 0.8, 0.6, 0.8]));
      for (let i = 0; i < 4; i++) g.at(J[['c', 'd', 'e', 'f'][i]!]!, () => { const a = (i / 4) * 6.283 + 0.78; g.tube([[Math.sin(a) * 0.1, -0.2, Math.cos(a) * 0.1], [Math.sin(a) * 0.22, -0.36, Math.cos(a) * 0.22], [Math.sin(a) * 0.17, -0.56, Math.cos(a) * 0.17]], 0.02, 0.008, br, 4); });
      return { geo: g, rig: FLOAT, anim: 'mite', style: {} };
    }
    case 'swarm': {
      const g = new Geo(); g.joints = FLOAT.abs; const J = FLOAT.index as Record<string, number>; let n = 0;
      for (const k of ['a', 'b', 'c', 'd', 'e', 'f']) g.at(J[k]!, () => { for (let i = 0; i < 6; i++) { const a = n * 2.4, y = ((n * 0.37) % 1) * 0.95 - 0.42, r = 0.24 + ((n * 0.61) % 1) * 0.36; n++; g.push(Math.sin(a) * r, y, Math.cos(a) * r, 1.2 + ((n * 0.3) % 1), a + 1.57, 0, 1); g.cyl(0, 0.16, 0, 0.01, 0.006, 0.4, { c: C.bone }, 3); g.slab([[-0.045, 0.02], [0.045, 0.1], [0.02, 0.36], [-0.03, 0.28]], 0.008, cloth(n % 3 ? 0xd8ceb6 : 0x3c3340)); g.pop(); } });
      g.at(J.body!, () => { g.rock(0, 0, 0, [0.15, 0.19, 0.15], 21, { c: 0x2a2433, m: MAT.flesh }); g.ball(0, 0.02, 0, 0.11, glow(0xff8a4a, 0.9), 6); });
      return { geo: g, rig: FLOAT, anim: 'swarm', style: {} };
    }
    case 'ward': { const g = new Geo(); g.joints = FLOAT.abs; const J = FLOAT.index as Record<string, number>; g.at(J.body!, () => { g.slab([[-0.2, -0.42], [0.2, -0.42], [0.27, 0.2], [0, 0.55], [-0.27, 0.2]], 0.12, { c: 0x4d4560, m: MAT.stone }, 0, 0, 0, [0, 0, 0], 0.15); g.box(0, 0.05, 0.08, 0.06, 0.5, 0.02, glow(C.violet, 1)); g.box(0, 0.05, -0.08, 0.06, 0.5, 0.02, glow(C.violet, 1)); g.box(0, 0.12, 0.08, 0.24, 0.05, 0.02, glow(C.violet, 1)); }); for (let i = 0; i < 4; i++) g.at(J[['a', 'b', 'c', 'd'][i]!]!, () => { const a = (i / 4) * 6.283; g.rock(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5, [0.07, 0.12, 0.07], i + 2, glow(C.violet, 0.7), 5); }); return { geo: g, rig: FLOAT, anim: 'float', style: {} }; }
    case 'conduit': { const g = new Geo(); g.joints = FLOAT.abs; const J = FLOAT.index as Record<string, number>, br = metal(C.brass); g.at(J.body!, () => { g.push(0, -0.75, 0); g.lathe(0, 0, 0, [[0.85, 0], [0.8, 0.18], [0.5, 0.3], [0.42, 0.7]], 8, metal(0x4a4d50), false); g.lathe(0, 0.7, 0, [[0.5, 0], [0.55, 0.08], [0.4, 0.14]], 8, br, false); g.cyl(0, 1.25, 0, 0.2, 0.28, 0.95, glow(0xc06aff, 0.9), 7); for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283; g.tube([[Math.sin(a) * 0.5, 0.7, Math.cos(a) * 0.5], [Math.sin(a) * 0.55, 1.3, Math.cos(a) * 0.55], [Math.sin(a) * 0.2, 1.95, Math.cos(a) * 0.2]], 0.07, 0.05, br, 5); } g.ball(0, 1.95, 0, 0.2, br, 7); g.pop(); }); return { geo: g, rig: FLOAT, anim: 'static', style: {} }; }
    case 'dummy': { const g = new Geo(); g.joints = FLOAT.abs; const J = FLOAT.index as Record<string, number>; g.at(J.body!, () => { g.push(0, -0.75, 0); g.cyl(0, 0.75, 0, 0.07, 0.06, 1.5, wood(), 6); g.lathe(0, 0, 0, [[0.4, 0], [0.38, 0.1], [0.1, 0.16]], 7, wood(0x4a3626), false); g.lathe(0, 1.05, 0, [[0.2, -0.32], [0.3, -0.1], [0.28, 0.2], [0.12, 0.34]], 8, cloth(0x9a8258)); g.ball(0, 1.6, 0, 0.18, cloth(0xa8905f), 7); g.box(0, 1.22, 0, 1.2, 0.08, 0.08, wood()); g.lathe(0, 1.06, 0, [[0.3, -0.02], [0.315, 0], [0.3, 0.02]], 8, cloth(C.red)); g.pop(); }); return { geo: g, rig: FLOAT, anim: 'static', style: {} }; }
    case 'tollkeeper': {
      const g = human(), coat = cloth(0x2e2a30), pl = metal(0x6d5a34), ch = metal(0x65646c), sk = flesh(0x6d5f58); body(g, { torso: coat, legs: coat, arms: sk, boots: cloth(0x1f1b1e), hands: sk, bulk: 1.38 });
      g.at(B.hips!, () => { g.lathe(0, -0.32, -0.02, [[0.42, -0.42], [0.34, -0.1], [0.27, 0.4]], 9, coat, false, [0, 0, 0], [1, 0.85]); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; g.cyl(Math.sin(a) * 0.36, -0.12 - (i % 3) * 0.12, Math.cos(a) * 0.31, 0.05, 0.05, 0.02, metal(C.brass), 7, [1.45, a, 0]); } g.box(0.32, -0.05, 0.12, 0.18, 0.26, 0.16, cloth(C.leather)); });
      g.at(B.chest!, () => { g.box(0, 0.08, 0.02, 0.62, 0.42, 0.42, pl, 0.9, 0.85); for (let i = 0; i < 3; i++) g.box(0, 0.22 - i * 0.12, 0.225, 0.5 - i * 0.06, 0.09, 0.05, metal(0x86703e), 0.95, 1); g.box(0, 0.4, -0.3, 1.15, 0.1, 0.1, wood()); g.box(-0.1, 0.2, -0.36, 0.1, 0.9, 0.06, metal(C.brass), 1, 1, [0, 0], [0, 0, 0.4]); g.lathe(-0.32, 0.62, -0.36, [[0.13, -0.03], [0.16, 0], [0.13, 0.03]], 9, metal(C.brass), false, [1.57, 0, 0]); for (const x of [-1, 1]) { g.tube([[0.52 * x, 0.36, -0.3], [0.54 * x, 0.18, -0.28]], 0.012, 0.012, ch, 4); g.lathe(0.54 * x, 0.05, -0.28, [[0.03, -0.12], [0.09, -0.08], [0.09, 0.08], [0.02, 0.14]], 6, metal(C.iron), false); g.ball(0.54 * x, 0.05, -0.28, 0.075, glow(C.ember, 1), 6); } });
      pauldron(g, 'R', pl, metal(C.brass), 1.75); pauldron(g, 'L', pl, metal(C.brass), 1.75);
      g.at(B.head!, () => { g.lathe(0, -0.1, 0.04, [[0.1, 0], [0.17, 0.04], [0.19, 0.3], [0.13, 0.37], [0.03, 0.47]], 6, metal(0x3c3a40), false); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; g.box(Math.sin(a) * 0.175, 0.07, 0.04 + Math.cos(a) * 0.175, 0.025, 0.28, 0.025, metal(C.brass)); } g.ball(0, 0.07, 0.04, 0.155, glow(0xff8a2c, 1), 8); g.lathe(0, 0.28, 0.04, [[0.36, -0.02], [0.34, 0.02], [0.13, 0.06]], 10, cloth(0x1c191d)); });
      g.at(B.handR!, () => { g.push(0, 0, 0, 0.9, 0, 0); g.cyl(0, 0.1, 0, 0.04, 0.04, 0.6, wood(), 6); for (let i = 0; i < 8; i++) g.lathe(0, 0.44 + i * 0.13, 0, [[0.035, -0.055], [0.06, 0], [0.035, 0.055]], 5, ch, false, [i % 2 ? 1.57 : 0, 0, 0]); g.rock(0, 1.62, 0, [0.21, 0.21, 0.21], 4, metal(0x4d4b52), 7); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; g.cyl(Math.sin(a) * 0.23, 1.62, Math.cos(a) * 0.23, 0.05, 0.004, 0.18, metal(C.brass), 4, [Math.PI / 2, a, 0]); } g.pop(); });
      return { geo: g, rig: HUMAN, anim: 'human', style: { hunch: 0.32, heavy: true, stride: 0.55 }, tip: ['handR', [0, 1.0, 1.27]] };
    }
    case 'engine': {
      const g = new Geo(); g.joints = ENGINE.abs; const J = ENGINE.index as Record<string, number>, br = metal(C.brass), ox = metal(C.oxid), ir = metal(0x3a3d44), st: Style = { c: 0x8e8678, m: MAT.stone };
      g.at(J.base!, () => { g.lathe(0, 0, 0, [[2.3, 0], [2.3, 0.3], [2, 0.42], [1.95, 0.7], [1.5, 0.95], [1.25, 1.5]], 12, st, false); g.lathe(0, 1.35, 0, [[1.35, 0], [1.42, 0.12], [1.2, 0.24]], 12, br, false); g.lathe(0, 1.6, 0, [[1.05, 0], [0.75, 0.6], [0.55, 1]], 10, ir, false); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.box(Math.sin(a) * 1.72, 0.84, Math.cos(a) * 1.72, 0.18, 0.05, 0.4, glow(C.ember, i % 2 ? 0.8 : 0.45), 1, 1, [0, 0], [0.5, a, 0]); } for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.39, h = 1.5 + (i % 3) * 0.5; g.cyl(Math.sin(a) * 1.05, 1.4 + h / 2, Math.cos(a) * 1.05, 0.13, 0.13, h, i % 2 ? br : ox, 7); g.lathe(Math.sin(a) * 1.05, 1.4 + h, Math.cos(a) * 1.05, [[0.13, 0], [0.19, 0.12], [0.15, 0.14]], 7, br, false); } });
      g.at(J.core!, () => { g.rock(0, 0, 0, [0.72, 0.82, 0.72], 12, glow(0x6ff0f4, 0.95), 8); g.rock(0, 0, 0, [0.8, 0.45, 0.8], 5, { c: 0x2b3038, m: MAT.stone, gloss: 0.7 }, 7); });
      for (const [k, r, w] of [['ring1', 1.35, 0.15], ['ring2', 1.75, 0.13]] as const) g.at(J[k]!, () => { const n = 20; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; g.box(Math.sin(a) * r, 0, Math.cos(a) * r, (r * 6.283) / n + 0.03, w, w * 1.4, i % 5 === 0 ? glow(k === 'ring1' ? C.ember : C.cyan, 0.9) : k === 'ring1' ? br : ox, 1, 1, [0, 0], [0, a, 0]); if (i % 5 === 0) g.cyl(Math.sin(a) * (r + 0.16), 0, Math.cos(a) * (r + 0.16), 0.09, 0.01, 0.34, br, 5, [1.57, a, 0]); } });
      g.at(J.crown!, () => { g.lathe(0, 0, 0, [[0.2, -0.5], [0.45, 0], [0.3, 0.2], [0.05, 0.9]], 8, br, false); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; g.tube([[Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3], [Math.sin(a) * 0.9, 0.45, Math.cos(a) * 0.9], [Math.sin(a) * 1.05, 1.1, Math.cos(a) * 1.05]], 0.09, 0.02, ox, 5); } });
      for (let i = 0; i < 6; i++) g.at(J[`rib${i}`]!, () => { const a = (i / 6) * 6.283, S = Math.sin(a), K = Math.cos(a); g.tube([[0, 0, 0], [S * 0.75, 0.7, K * 0.75], [S * 0.9, 1.8, K * 0.9], [S * 0.35, 2.7, K * 0.35]], 0.17, 0.06, { c: 0xb5a98e, m: MAT.stone }, 6); g.box(S * 0.9, 1.4, K * 0.9, 0.16, 0.5, 0.1, br, 0.8, 1, [0, 0], [0, a, 0]); });
      return { geo: g, rig: ENGINE, anim: 'engine', style: {} };
    }
  }
  throw new Error(`no model for ${id}`);
}
const cache = new Map<string, Model>();
export const enemyModel = (id: string): Model => { let m = cache.get(id); if (!m) cache.set(id, (m = enemyBody(id))); return m; };
