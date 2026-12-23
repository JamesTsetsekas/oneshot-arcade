/** Headless balance run. Build: npx rolldown tools/simulate.ts --format esm --platform node --file .tmp/simulate.js. Run: node .tmp/simulate.js <class> <seed> [veteran] [human] [--trace] */
import { GameSession } from '../src/session/game';
import { Bot } from '../src/session/bot';
import { buildZone } from '../src/world/index';
import { createCharacter, type Character } from '../src/progression/character';

const [cls = 'cinder', seedArg = '1', ...flags] = process.argv.slice(2);
const trace = flags.includes('--trace'), vet = flags.includes('veteran');
const c: Character = createCharacter('Bot', cls as 'cinder' | 'veil', 0, 0, Number(seedArg));
const s = new GameSession(c, (id, sd, v) => buildZone(id, sd, v));
await s.enter('refuge');
const bot = new Bot(s); if (flags.includes('human')) bot.skill = 0.45; const deaths: string[] = [], zones: string[] = []; const boss: Record<string, number> = {}; let pots = 0, lowest = 1; const lows: string[] = []; let zone = '', t = 0, last = 0, key = '', stall = 0;
async function act(limitMin: number) {
  const end = t + limitMin * 60;
  while (t < end && (c.quests.main ?? 0) < 6) {
    if (s.dialogue) s.finishDialogue(); if (s.panels.size) s.closeAll();
    if (s.death) { deaths.push(`${zone} L${c.level} ${s.death.cause}`); if (deaths.length > 25) break; await s.respawn(); }
    while (s.loading) await new Promise((r) => setTimeout(r, 0));
    const w = s.world;
    if (w.plan.id !== zone) { if (zone) zones.push(`${zone} ${(t - last).toFixed(0)}s`); zones.push(`[L${c.level} g${c.gold} w${w.d.weapon} hp${w.d.maxHp} ar${w.d.armor}]`); zone = w.plan.id; last = t; }
    bot.think(); if (w.intent.potion === 0) pots++; s.tick(); t += 1 / 30; s.takeEvents(); if (w.bossActive) boss[w.bossActive.def!.id + c.difficulty[0]] = (boss[w.bossActive.def!.id + c.difficulty[0]] ?? 0) + 1 / 30; lowest = Math.min(lowest, w.player.hp / w.d.maxHp); if (w.tick % 1800 === 0) { lows.push(`${Math.round(lowest * 100)}`); lowest = 1; } if (w.tick % 30 === 0) await null;
    const k = `${zone}${Math.round(w.player.x / 3)},${Math.round(w.player.z / 3)},${c.stats.kills},${Math.round(c.stats.damageDealt)}`; stall = k === key ? stall + 1 : 0; key = k;
    if (stall > 30 * 40) { const p = w.player; console.log('STALL', JSON.stringify(w.actors.filter((a) => a.id === w.intent.hover).map((a) => [a.x, a.z, a.hp, a.maxHp, a.spawnT, w.nav.solidAt(a.x, a.z)])), 'act', w.player.action?.id, 'focus', w.focus, 'proj', JSON.stringify(w.projectiles.map((q) => [q.x, q.z, q.look])), zone, p.x.toFixed(1), p.z.toFixed(1), 'order', JSON.stringify(w.order), 'intent', JSON.stringify(w.intent), 'q', c.quests.main, 'near', w.actors.filter((a) => !a.dead && Math.hypot(a.x - p.x, a.z - p.z) < 12).map((a) => `${a.def!.id}:${a.state}:${a.alert}`).join(' '), 'obj', w.objects.filter((o) => Math.hypot(o.x - p.x, o.z - p.z) < 6).map((o) => `${o.plan.type}:${o.state}`).join(' '), 'pass', w.nav.walkable(p.x, p.z), 'hp', p.hp | 0, 'goal', JSON.stringify(s.objective(), (k2, v) => (k2 === 'plan' || k2 === 'cells' ? undefined : v))); break; }
  }
  zones.push(`${zone} ${(t - last).toFixed(0)}s`);
}
await act(60);
if (vet && c.veteranUnlocked) { console.log('normal done', (t / 60).toFixed(1), 'L', c.level); await s.newExpedition('veteran'); zone = ''; await act(60); }
console.log(`== ${cls} seed ${seedArg} main ${c.quests.main} L${c.level} ${(t / 60).toFixed(1)} min, kills ${c.stats.kills}, deaths ${deaths.length}, reds ${pots}, bosses ${JSON.stringify(boss, (_, v) => (typeof v === 'number' ? Math.round(v) : v))}, min hp%/min ${lows.join(' ')}`);
if (trace || deaths.length) console.log(zones.join(' '), '\n  deaths:', deaths.join(' | '), '\n ', c.hotbar.join(','), '|', Object.values(c.equipment).map((i) => `${i!.name}(${i!.rarity[0]}${i!.ilvl})`).join(', '), '\n ', Object.entries(c.stats.bySkill).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${Math.round(v)}`).join(' '), 'items', c.stats.itemsFound, 'relics', c.stats.relicsFound, 'glyphs', JSON.stringify(c.glyphs));
