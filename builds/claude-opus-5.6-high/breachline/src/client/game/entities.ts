/** Visuals and sound for replicated entities: equipment, smoke, drones, pods, mortar and flight markers. */
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { EQUIP_IDS, EQUIPMENT, type EquipId } from '../../shared/content/loadout';
import { clamp, lerp, lerpAngle } from '../../shared/math';
import type { NetEntity } from '../../shared/net/protocol';
import { newHit, type World } from '../../shared/sim/world';
import type { Audio } from '../audio/audio';
import { FR, type Fx } from '../render/fx';
import { KIT, type Geo, type Rgb } from '../render/geo';
import { buildDrone, buildEquip, buildJet, buildPod, buildShell } from '../render/guns';
import { toMesh, type Stage } from '../render/stage';

interface View { mesh: Mesh | null; rotor: Mesh | null; x: number; y: number; z: number; yaw: number; spin: number; seen: boolean; e: NetEntity; key: string; beep: number; t: number }
export class Entities {
  private readonly views = new Map<number, View>(); private readonly pool = new Map<string, Mesh[]>(); private readonly mat: PBRMaterial; private readonly amb = new Float32Array(18); private jets: { m: Mesh; x: number; z: number; yaw: number; t: number }[] = []; private shells: { m: Mesh; x: number; y: number; z: number; t: number }[] = []; private readonly hit = newHit(); private time = 0; cloudInside = 0;
  constructor(private readonly stage: Stage, private readonly fx: Fx, private readonly audio: Audio, private world: World) { this.mat = stage.mats.kit('ents', 'cube'); }
  setWorld(w: World) { this.world = w; }
  private take(key: string, make: () => Geo): Mesh { const p = this.pool.get(key); const had = p?.pop(); if (had) { had.setEnabled(true); return had; } const m = toMesh(key, make().parts.get(KIT)!, this.stage.scene, this.mat); m.receiveShadows = true; this.stage.addCaster(m); return m; }
  private give(key: string, m: Mesh | null) { if (!m) return; m.setEnabled(false); const p = this.pool.get(key) ?? []; p.push(m); this.pool.set(key, p); }
  clear() { for (const [id, v] of this.views) this.drop(id, v); for (const j of this.jets) this.give('jet', j.m); for (const s of this.shells) this.give('shell', s.m); this.jets = []; this.shells = []; this.cloudInside = 0; }
  private drop(id: number, v: View) { this.give(v.key, v.mesh); this.give('rotor' + v.key, v.rotor); this.audio.endLoop(`e${id}`); this.views.delete(id); }
  /** Builds one of everything ahead of time so the first grenade, drone or pod of a match costs nothing. */
  warm(x: number, y: number, z: number) { const all: [string, () => Geo][] = [['jet', () => buildJet([0.9, 0.3, 0.08])], ...EQUIP_IDS.map((k): [string, () => Geo] => [k, () => buildEquip(k)])]; const made = all.map(([k, f]) => { const m = this.take(k, f); m.position.set(x, y, z); return [k, m] as const; }); return () => { for (const [k, m] of made) this.give(k, m); }; }
  jet(x: number, z: number, yaw: number) { const m = this.take('jet', () => buildJet([0.9, 0.3, 0.08])); m.setEnabled(false); this.jets.push({ m, x, z, yaw, t: 0 }); }

  update(dt: number, ents: readonly NetEntity[], team: 0 | 1, friend: Rgb, foe: Rgb, quality: number) {
    this.time += dt; const c = this.stage.camera.position, fx = this.fx; this.stage.probes.sample(c.x, c.y, c.z, this.amb); for (let i = 0; i < 18; i++) this.amb[i] = Math.max(0.12, this.amb[i]!); this.stage.mats.plugin(this.mat).cube = this.amb; for (const v of this.views.values()) v.seen = false; this.cloudInside = 0;
    for (const e of ents) {
      let v = this.views.get(e.id); const foeE = e.team !== team, col = foeE ? foe : friend; if (!v) { const key = e.kind === 'pod' || e.kind === 'drone' ? `${e.kind}${foeE ? 1 : 0}` : e.kind; let mesh: Mesh | null = null, rotor: Mesh | null = null; if (e.kind === 'pod') mesh = this.take(key, () => buildPod(col)); else if (e.kind === 'drone') { mesh = this.take(key, () => buildDrone(col).body); rotor = this.take('rotor' + key, () => buildDrone(col).rotor); } else if (e.kind in EQUIPMENT) mesh = this.take(key, () => buildEquip(e.kind as EquipId)); v = { mesh, rotor, x: e.x, y: e.y, z: e.z, yaw: e.yaw, spin: Math.random() * 6, seen: true, e, key, beep: 0, t: 0 }; this.views.set(e.id, v); if (e.kind === 'pod') this.audio.at('arm', e.x, e.y, e.z, { gain: 0.7 }); }
      v.seen = true; v.e = e; v.t += dt; const k = 1 - Math.exp(-18 * dt), far = Math.hypot(e.x - v.x, e.y - v.y, e.z - v.z); if (far > 6) { v.x = e.x; v.y = e.y; v.z = e.z; } else { v.x = lerp(v.x, e.x, k); v.y = lerp(v.y, e.y, k); v.z = lerp(v.z, e.z, k); } v.yaw = lerpAngle(v.yaw, e.yaw, 1 - Math.exp(-6 * dt)); const m = v.mesh, moving = far > 0.02; if (m) m.position.set(v.x, v.y, v.z);
      switch (e.kind) {
        case 'frag': case 'flash': case 'smoke': if (moving) v.spin += dt * 13; m!.rotation.set(v.spin, v.spin * 0.4, 1.3); if (e.kind === 'frag') { fx.sprite(v.x, v.y + 0.04, v.z, 0.05, FR.GLOW, foeE ? foe : friend, 0.8); v.beep -= dt; if (v.beep <= 0 && e.left < 1.5) { v.beep = 0.16; this.audio.at('beep', v.x, v.y, v.z, { gain: 0.6, max: 30, priority: 3 }); } } break;
        case 'sticky': m!.rotation.set(moving ? (v.spin += dt * 12) : 1.2, 0, 0); fx.sprite(v.x, v.y, v.z, Math.floor(e.age * 8) % 2 ? 0.16 : 0.05, FR.GLOW, [2, 0.3, 0.1]); v.beep -= dt; if (v.beep <= 0) { v.beep = 0.13; this.audio.at('beep', v.x, v.y, v.z, { gain: 0.6, rate: 1.2, max: 30, priority: 3 }); } break;
        case 'dart': m!.rotation.set(0.2, 0, 0); if (Math.floor(e.age * 1.4) !== Math.floor((e.age - dt) * 1.4)) this.audio.at('ping', v.x, v.y, v.z, { gain: 0.35, max: 28 }); { const r = (e.age * 1.4) % 1; fx.flat(v.x, v.y + 0.03, v.z, r * 9, 0, FR.RING, col, (1 - r) * 0.35); fx.sprite(v.x, v.y, v.z, 0.1, FR.GLOW, col); } break;
        case 'mine': m!.position.y = v.y + 0.1; m!.rotation.set(0, v.yaw, 0); if (e.armed) { const dx = Math.sin(e.yaw), dz = Math.cos(e.yaw); this.world.raycast(v.x, v.y + 0.1, v.z, dx, 0, dz, 4, this.hit); const L = this.hit.hit ? this.hit.t : 4; fx.line(v.x + dx * 0.03, v.y + 0.15, v.z + dz * 0.03, v.x + dx * L, v.y + 0.12, v.z + dz * L, 0.012, [3, 0.25, 0.12]); fx.sprite(v.x + dx * 0.03, v.y + 0.15, v.z + dz * 0.03, 0.06, FR.GLOW, [3, 0.3, 0.1]); } break;
        case 'pod': { m!.rotation.set(0, v.yaw, 0); const s = clamp(v.t / 0.25, 0, 1); m!.position.y = v.y + (1 - s) * 1.5; fx.flat(v.x, v.y + 0.02, v.z, 1.5 + Math.sin(this.time * 3) * 0.06, 0, FR.RING, col, 0.16); break; }
        case 'drone': { const vx = e.x - v.x, vz = e.z - v.z, sy = Math.sin(v.yaw), cy = Math.cos(v.yaw); m!.position.y = v.y + Math.sin(this.time * 2.3) * 0.06; m!.rotation.set(clamp((vx * sy + vz * cy) * 0.8, -0.35, 0.35), v.yaw, clamp(-(vx * cy - vz * sy) * 0.8, -0.35, 0.35)); v.rotor!.position.copyFrom(m!.position); v.rotor!.rotation.copyFrom(m!.rotation); fx.sprite(v.x, v.y - 0.05, v.z, 0.16 + 0.05 * Math.sin(this.time * 9), FR.GLOW, col); this.audio.loop(`e${e.id}`, 'drone', v.x, v.y, v.z, 0.5); break; }
        case 'cloud': { const r = EQUIPMENT.smoke.radius, g = clamp(e.age / 0.7, 0, 1), a = clamp(e.left, 0, 1), d = Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z); this.cloudInside = Math.max(this.cloudInside, clamp((r * 0.9 * g - d) / 1.4, 0, 1) * a); fx.smoke(e.id, e.x, e.y - 1.1, e.z, r * (0.25 + 0.75 * g), a, this.time, () => true); void quality; break; }
        case 'mortarmark': { const p = 0.5 + 0.5 * Math.sin(this.time * 14); fx.flat(e.x, e.y + 0.05, e.z, 5.8, this.time * 0.7, FR.MARK, foeE ? foe : friend, 0.5 + p * 0.4); fx.line(e.x, e.y, e.z, e.x, e.y + 24, e.z, 0.06, foeE ? foe : friend, 0.35 + 0.3 * p); if (e.left < 1.5 && v.beep <= 0) { v.beep = 1.3; this.audio.at('whistle', e.x, e.y + 6, e.z, { gain: 0.9, max: 80, priority: 4, rate: 1.05 }); this.shells.push({ m: this.take('shell', buildShell), x: e.x, y: e.y, z: e.z, t: e.left }); } v.beep -= dt; break; }
        case 'flightmark': { const p = 0.5 + 0.5 * Math.sin(this.time * 12), sx = Math.sin(e.yaw), cz = Math.cos(e.yaw); for (let i = -4; i <= 4; i++) { const x = e.x + sx * i * 5.2, z = e.z + cz * i * 5.2, y = this.world.groundHeight(x, z, 40, 0.1); if (y > -10 && e.age < 5.2) fx.flat(x, y + 0.06, z, 2.1, e.yaw, FR.MARK, foeE ? foe : friend, (0.35 + p * 0.4) * (i === Math.floor(this.time * 9) % 9 - 4 ? 1.5 : 1)); } break; }
      }
    }
    for (const [id, v] of [...this.views]) if (!v.seen) this.drop(id, v);
    for (const s of [...this.shells]) { s.t -= dt; s.m.position.set(s.x, s.y + Math.max(0, s.t) * 60, s.z); s.m.setEnabled(s.t < 0.9); if (s.t <= 0) { this.give('shell', s.m); this.shells.splice(this.shells.indexOf(s), 1); } }
    for (const j of [...this.jets]) { j.t += dt; const f = (j.t - 3) * 78, x = j.x + Math.sin(j.yaw) * f, z = j.z + Math.cos(j.yaw) * f; j.m.setEnabled(j.t > 0.4 && j.t < 6); j.m.position.set(x, 27 + Math.abs(f) * 0.03, z); j.m.rotation.set(0, j.yaw, Math.sin(j.t * 1.3) * 0.12); if (j.t > 0.4) for (const s of [-1, 1]) { const ex = x - Math.sin(j.yaw) * 5 + Math.cos(j.yaw) * s, ez = z - Math.cos(j.yaw) * 5 - Math.sin(j.yaw) * s; fx.sprite(ex, j.m.position.y - 0.3, ez, 1.1, FR.GLOW, [3, 1.5, 0.6]); } if (j.t > 6.2) { this.give('jet', j.m); this.jets.splice(this.jets.indexOf(j), 1); } }
  }
  get count() { return this.views.size; }
}
