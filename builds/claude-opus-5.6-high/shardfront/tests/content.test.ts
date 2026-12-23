import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { missingFor, weaponStats } from '../src/app-shell/hud-model';
import { ABILITIES, DEFS, faction, TECHS, UPGRADE_ARMOR, UPGRADE_ATTACK, validateContent } from '../src/faction-data';
import { buildGlassRavine } from '../src/world/glassRavine';
import { mapReport } from '../src/world/mapReport';

describe('faction data', () => {
  it('passes schema validation', () => expect(validateContent()).toEqual([]));
  it('has both complete rosters from the brief', () => {
    const names = (f: string, k: string) => DEFS.filter((d) => d.faction === f && d.kind === k).map((d) => d.name).sort();
    expect(names('helix', 'unit')).toEqual(['Aegis Frame', 'Arc Lancer', 'Bulwark', 'Fabricator', 'Kestrel', 'Mender Rig', 'Mortar Crawler']);
    expect(names('chorus', 'unit')).toEqual(['Bloom Sage', 'Carapace Guard', 'Crownbeast', 'Glimmerwing', 'Rift Stag', 'Sporecaster', 'Tender', 'Thornling']);
    expect(names('helix', 'structure')).toEqual(['Assembly Bay', 'Core Relay', 'Flux Tap', 'Grid Pylon', 'Sentry Arc', 'Signal Foundry']);
    expect(names('chorus', 'structure')).toEqual(['Brood Hollow', 'Flux Root', 'Heartgrove', 'Memory Bloom', 'Needle Pod', 'Root Node']);
  });
  it('gives every entry a purpose, a counter and reachable requirements', () => {
    for (const d of DEFS) {
      expect(d.desc.length).toBeGreaterThan(20);
      if (d.kind === 'unit') { expect(d.strong).not.toBe(''); expect(d.weak).not.toBe(''); expect(DEFS.some((q) => q.produces.includes(d.id))).toBe(true); }
      for (const a of d.abilities) expect(ABILITIES.some((q) => q.id === a)).toBe(true);
    }
  });
  it('keeps upgrades within the 12% cap, three attack and three armor per side', () => {
    expect(UPGRADE_ATTACK).toBeLessThanOrEqual(0.12);
    expect(UPGRADE_ARMOR).toBeLessThanOrEqual(0.12);
    for (const f of ['helix', 'chorus'] as const) {
      expect(TECHS.filter((t) => t.faction === f && t.effect?.attack)).toHaveLength(3);
      expect(TECHS.filter((t) => t.faction === f && t.effect?.armor)).toHaveLength(3);
    }
  });
  it('explains missing requirements and lists damage bonuses for tooltips', () => {
    const h = { built: ['corerelay'], techs: [], faction: 'helix' } as never;
    expect(missingFor('arclancer', h)).toEqual(['Signal Foundry']);
    expect(missingFor('h.atk2', h)).toEqual(['Coil Tuning I', 'a Doctrine']);
    expect(weaponStats(DEFS.find((d) => d.id === 'arclancer')!)).toContainEqual(['vs Armored', '+24']);
    expect(faction('helix').hq).toBe('corerelay');
  });
});

describe('map', () => {
  it('is fair within 3% on every measured axis', () => {
    const r = mapReport(buildGlassRavine());
    expect(r.problems).toEqual([]);
    expect(r.metrics.length).toBeGreaterThanOrEqual(8);
    for (const m of r.metrics) expect(parseFloat(m.diff), m.metric).toBeLessThanOrEqual(3);
  });
});

describe('module boundaries', () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : [p]; });
  const imports = (dir: string) => files(join('src', dir)).flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/from '([^']+)'/g)].map((m) => `${f} -> ${m[1]}`));
  it('keeps the simulation free of client code', () => {
    for (const d of ['simulation-core', 'navigation', 'world', 'faction-data', 'ai', 'host', 'network-protocol']) expect(imports(d).filter((i) => /three|react|\/renderer\/|\/ui\/|\/audio\/|app-shell|input-camera/.test(i.split('->')[1]))).toEqual([]);
  });
  it('lets the AI see the match only through its fogged view', () => {
    const direct = imports('ai').filter((i) => /brain\.ts/.test(i) && /perception|visibility|movement|combat/.test(i.split('->')[1]));
    expect(direct).toEqual([]);
    expect(readFileSync('src/ai/brain.ts', 'utf8')).not.toMatch(/sim\.e\b|\.players\[1 -/);
  });
  it('makes no network calls and evaluates no strings', () => {
    for (const f of files('src')) expect(readFileSync(f, 'utf8'), f).not.toMatch(/\bfetch\(|XMLHttpRequest|new WebSocket|sendBeacon|\beval\(|new Function/);
  });
});
