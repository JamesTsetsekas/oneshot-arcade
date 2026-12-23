import { writeFileSync } from 'node:fs';
import { ABILITIES, DEFS, TECHS } from '../src/faction-data';
import { buildGlassRavine } from '../src/world/glassRavine';

/** Writes docs/balance.json, docs/balance.md and docs/map-glass-ravine.json from the live game data: npm run data:export */
const clean = (o: object) => Object.fromEntries(Object.entries(o).filter(([, v]) => !(v === 0 || v === '' || v === false || (Array.isArray(v) && !v.length))));
writeFileSync('docs/balance.json', JSON.stringify({ tickRate: 20, entities: DEFS.map(clean), technologies: TECHS.map(clean), abilities: Object.values(ABILITIES).map(clean) }, null, 1) + '\n');

const name = (id: string) => DEFS.find((d) => d.id === id)?.name ?? TECHS.find((t) => t.id === id)?.name ?? id;
const out = ['# Balance data', '', 'Generated from `src/faction-data/content.ts` by `npm run data:export`. The full records are in `balance.json`. Times are seconds, distances are metres.', ''];
for (const [f, title] of [['helix', 'Helix Directorate'], ['chorus', 'Verdant Chorus']] as const) {
  out.push(`## ${title}`, '', '| Unit | Role | Ore | Flux | Supply | Time | HP | Armor | Speed | Damage / period | Range | Bonus damage | Strong against | Weak to | Needs |', '| --- | --- | --: | --: | --: | --: | --: | --: | --: | --- | --: | --- | --- | --- | --- |');
  for (const d of DEFS.filter((q) => q.faction === f && q.kind === 'unit')) {
    const w = d.weapon;
    out.push(`| ${d.name} | ${d.role} | ${d.ore} | ${d.flux || ''} | ${d.supply} | ${d.time} | ${d.hp}${d.shield ? ` + ${d.shield} shield` : ''} | ${d.armor || ''} | ${d.speed} | ${w ? `${w.dmg} / ${w.period}` : ''} | ${w ? w.range : ''} | ${w?.bonus ? Object.entries(w.bonus).map(([k, v]) => `+${v} ${k}`).join(', ') : ''} | ${d.strong} | ${d.weak} | ${d.requires.map(name).join(', ')} |`);
  }
  out.push('', '| Structure | Role | Ore | Flux | Time | HP | Size | Supply | Makes or researches | Needs |', '| --- | --- | --: | --: | --: | --: | --: | --: | --- | --- |');
  for (const d of DEFS.filter((q) => q.faction === f && q.kind === 'structure')) out.push(`| ${d.name} | ${d.role} | ${d.ore} | ${d.flux || ''} | ${d.time} | ${d.hp} | ${d.size}×${d.size} | ${d.supplyGiven || ''} | ${[...d.produces, ...d.researches].map(name).join(', ')} | ${d.requires.map(name).join(', ')} |`);
  out.push('', '| Research | Effect | Ore | Flux | Time | Needs |', '| --- | --- | --: | --: | --: | --- |');
  for (const t of TECHS.filter((q) => q.faction === f)) out.push(`| ${t.name} | ${t.desc} | ${t.ore} | ${t.flux} | ${t.time} | ${[...t.requires.map(name), ...(t.tier2 ? ['a doctrine'] : [])].join(', ')} |`);
  out.push('');
}
writeFileSync('docs/balance.md', out.join('\n'));

const m = buildGlassRavine();
const rows = (pick: (k: number) => string) => Array.from({ length: m.size }, (_, z) => Array.from({ length: m.size }, (_, x) => pick(z * m.size + x)).join(''));
writeFileSync('docs/map-glass-ravine.json', JSON.stringify({
  schema: 1, name: m.name, size: m.size, cell: 1,
  legend: { flags: '. open, # blocked, ~ chasm, b brush, = bridge, / ramp, x no building', level: 'one digit per cell: elevation in half levels, - below zero' },
  flags: rows((k) => { const f = m.flags[k]; return f & 1 ? '#' : f & 2 ? '~' : f & 8 ? '=' : f & 16 ? '/' : f & 4 ? 'b' : f & 32 ? 'x' : '.'; }),
  level: rows((k) => (m.level[k] < 0 ? '-' : String(Math.min(9, Math.round(m.level[k] * 2))))),
  starts: m.starts, bases: m.bases, entities: m.entities,
}) + '\n');
console.log('docs/balance.json, docs/balance.md, docs/map-glass-ravine.json');
