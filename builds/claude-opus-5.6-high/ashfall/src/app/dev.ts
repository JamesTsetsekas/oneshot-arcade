import type { Runtime } from './runtime';
import { createCharacter } from '../progression/character';
import { NORMAL_ENEMIES } from '../content/enemies';
import { Bot } from '../session/bot';

export interface BenchResult { seconds: number; frames: number; medianFps: number; low1Fps: number; worstMs: number; cpuMedianMs: number; cpuP99Ms: number; enemies: number; quality: string; width: number; height: number }

/**
 * `?dev` exposes a handle for automated browser checks. `?bench` runs the stress scene: 45 live enemies around a hero who
 * casts without pause, medium quality, fixed resolution. Neither is reachable from the game's own interface.
 */
export function attachDev(rt: Runtime, bench: boolean) {
  const start = (cls: 'cinder' | 'veil', seed = 11) => rt.play(createCharacter('Tester', cls, 0, 0, seed, Date.now()));
  const bot = (on = true, skill = 1) => { rt.bot = on && rt.session ? new Bot(rt.session) : null; if (rt.bot) rt.bot.skill = skill; };
  const run = async (seconds = 20, cls: 'cinder' | 'veil' = 'cinder', quality: 'low' | 'medium' | 'high' | 'ultra' = 'medium'): Promise<BenchResult> => {
    const keep = rt.settings; rt.settings = { ...keep, quality, dynamicRes: false, showFps: true }; rt.view!.apply(rt.settings);
    await start(cls); const s = rt.session!, c = s.char; c.level = 14; c.skillPts = 20; await s.enter('march'); s.hint = null; const w = s.world; w.invulnerable = true; bot();
    const near = () => w.actors.filter((a) => !a.dead && Math.hypot(a.x - w.player.x, a.z - w.player.z) < 14).length;
    let i = 0; const off = rt.onFrame(() => { w.focus = w.d.maxFocus; w.heat = Math.max(w.heat, 60); for (let k = near(); k < 45; k++, i++) { const a = i * 2.4, r = 4 + (i % 9), at = w.nav.nearest(w.player.x + Math.sin(a) * r, w.player.z + Math.cos(a) * r, w.nav.compNear(w.player.x, w.player.z)); if (at) { const e = w.spawnEnemy(NORMAL_ENEMIES[i % 10]!, at.x, at.z, 'bench', { spawnT: 0, summoned: true }); e.alert = true; e.hp = e.maxHp *= 3; } } });
    await new Promise((q) => setTimeout(q, 3000)); const ms: number[] = [], cpu: number[] = []; let last = performance.now(), low = 1e9;
    await new Promise<void>((done) => { const t0 = last; const f = (now: number) => { ms.push(now - last); last = now; cpu.push(rt.lastMs); low = Math.min(low, near()); if (now - t0 > seconds * 1000) done(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
    off(); bot(false); const at = (v: number[], p: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * p))]!, round = (v: number) => Math.round(v * 10) / 10; ms.shift();
    const slow = [...ms].sort((a, b) => b - a).slice(0, Math.max(1, Math.floor(ms.length / 100))), res: BenchResult = { seconds, frames: ms.length, medianFps: round(1000 / at(ms, 0.5)), low1Fps: round(1000 / (slow.reduce((a, b) => a + b, 0) / slow.length)), worstMs: round(slow[0]!), cpuMedianMs: round(at(cpu, 0.5)), cpuP99Ms: round(at(cpu, 0.99)), enemies: low, quality, width: innerWidth, height: innerHeight };
    rt.settings = keep; rt.view!.apply(keep); rt.toast(`Median ${res.medianFps} fps, 1% low ${res.low1Fps} fps, CPU ${res.cpuMedianMs} ms`, 'good'); console.info('bench', JSON.stringify(res)); return res;
  };
  Object.assign(window, { __ashfall: { rt, start, bot, bench: run } });
  if (bench) { const t = setInterval(() => { if (rt.screen === 'menu') { clearInterval(t); void run(); } }, 200); }
}
