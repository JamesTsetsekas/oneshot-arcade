/** Development viewer: static cameras, posed viewmodels and characters. Never bundled into production. */
import { Stage } from './render/stage';
import { PRESETS } from './render/quality';
import { ViewModel } from './render/viewmodel';
import { DEFAULT_LOADOUTS, type Loadout } from '../shared/content/loadout';
import { WEAPONS, type AttachmentId, type WeaponId } from '../shared/content/weapons';
import { prims } from '../shared/content/map';
import { CharacterLib } from './render/character';
import { PF } from '../shared/net/protocol';
import { World } from '../shared/sim/world';
import { makeKit, PlayerState } from '../shared/sim/player';

export async function dev(canvas: HTMLCanvasElement) {
  const st = new Stage(canvas); await st.load(() => {}, PRESETS.high); const q = new URLSearchParams(location.search), n = (k: string, d: number) => Number(q.get(k) ?? d);
  st.camera.position.set(n('x', 0), n('y', 2), n('z', -20)); st.camera.rotation.set(n('p', 0), n('r', 0), 0); const fov = n('fov', 90); st.setFov(fov); let vm: ViewModel | null = null; const world = new World(prims);
  if (q.has('chars')) { const lib = new CharacterLib(st, [[0.1, 0.75, 0.85], [1, 0.42, 0.08]], 9); console.log('tris', lib.tris.join()); const F = PF, base = { pitch: 0, crouch: 0, vx: 0, vz: 0, vy: 0, health: 100, fresh: true }; const cx = n('cx', -10), cz = n('cz', -12), yaw = n('cyaw', 3.7); const vs = [{ flags: F.GROUND, weapon: 0 }, { flags: F.GROUND | F.SPRINT, weapon: 1, vz: 7 }, { flags: F.GROUND | F.ADS, weapon: 5, crouch: 1 }, { flags: F.GROUND, weapon: 3, vx: 4 }, { flags: F.GROUND | F.RELOAD, weapon: 4 }, { flags: 0, weapon: 6, pitch: 0.4 }, { flags: F.GROUND | F.ADS, weapon: 2, pitch: -0.4 }].flatMap((o, i) => [0, 1].map((t) => { const r = lib.acquire(t as 0 | 1, i)!; const sy = Math.sin(yaw), cy = Math.cos(yaw), a = (o as { vx?: number }).vx ?? 0, b = (o as { vz?: number }).vz ?? 0; return { r, v: { ...base, ...o, id: i, x: cx + i * 1.3 - 3, y: 0, z: cz + t * 2.2, yaw, vx: a * cy + b * sy, vz: -a * sy + b * cy } }; }));
    if (q.has('die')) setTimeout(() => vs.forEach((e, i) => e.r.die(Math.sin(i), Math.cos(i), 0, 0)), 100); st.engine.runRenderLoop(() => { for (const e of vs) e.r.update(0.016, e.r.dead ? null : e.v); st.sky.update(0.016); st.render(); }); setTimeout(() => { (window as unknown as { ready: boolean }).ready = true; }, n('wait', 1500)); return; }
  const s = new PlayerState(); const gun = q.get('gun') as WeaponId | null; const lo: Loadout = structuredClone(DEFAULT_LOADOUTS[0]!); const atts = (q.get('atts') ?? '').split(',').filter(Boolean) as AttachmentId[];
  if (gun) { if (WEAPONS[gun].slot) { lo.sidearm = gun; lo.sideAttachments = atts; s.slot = 1; } else { lo.primary = gun; lo.attachments = atts; } lo.lethal = (q.get('lethal') as Loadout['lethal']) ?? 'frag'; vm = new ViewModel(st, [0.1, 0.7, 0.8]); const kit = makeKit(lo); s.ads = n('ads', 0); s.ws = n('ws', 0); s.wDur = 1; s.wt = 1 - n('t', 0); s.stage = n('stage', 0); s.cook = n('cook', 0); s.ammo0 = s.ammo1 = n('ammo', 10); s.sprint = n('sprint', 0); if (s.sprint) s.vz = 7; const shot = n('shot', -1); let sh = false;
    st.engine.runRenderLoop(() => { if (s.ads) st.setFov(fov + (kit.weapons[s.slot]!.zoomFov - fov) * s.ads); vm!.update({ dt: 0.016, state: s, prev: s, alpha: 1, kit, lookX: 0, lookY: 0, world, hFov: fov, vmFov: 64, visible: true, bob: 1, inspect: q.has('inspect') }); if (shot >= 0 && !sh && st.scene.getFrameId() > 60) { (vm as unknown as { shotAt: number }).shotAt = shot; } st.sky.update(0.016); st.render(); }); }
  else st.engine.runRenderLoop(() => { st.sky.update(0.016); st.render(); });
  setTimeout(() => { (window as unknown as { ready: boolean }).ready = true; }, n('wait', 900));
}
