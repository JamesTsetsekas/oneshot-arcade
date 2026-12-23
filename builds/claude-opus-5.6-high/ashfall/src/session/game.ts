import { Rng } from '../core/rng';
import { dist } from '../core/math';
import type { SimEvent } from '../core/events';
import { CLASSES, type AttrId } from '../content/stats';
import { BASES, KINDS, POTIONS, POTION_ORDER, RELICS, type PotionId, type Slot } from '../content/items';
import { HINTS, MAIN_QUEST, talk, type Line } from '../content/story';
import { SKILLS } from '../content/skills';
import { generateItem, itemValue, type Item } from '../items/generate';
import { addItem, canPlace, equipFromGrid, findItem, removeItem, sortGrid, type Grid } from '../items/inventory';
import * as craft from '../items/crafting';
import { learn, nextUid, respec, spendAttr, type Character, type Loadout } from '../progression/character';
import type { WaypointId, ZoneId, ZonePlan } from '../world/plan';
import { World } from '../sim/world';
import { DT, type WorldObj } from '../sim/types';
import { openArena } from '../sim/boss';
import { applyStatus } from '../sim/combat';

const STATIONS: PanelId[] = ['vendor', 'stash', 'artificer', 'healer', 'waypoint', 'training'];
export type PanelId = 'inventory' | 'skills' | 'character' | 'quests' | 'map' | 'vendor' | 'stash' | 'artificer' | 'healer' | 'waypoint' | 'dialogue' | 'pause' | 'settings' | 'training' | 'summary';
export type PlanProvider = (id: ZoneId, seed: number, veteran: boolean) => Promise<ZonePlan> | ZonePlan;
export interface DeathInfo { cause: string; type: string; gold: number }
export interface Summary { boss: string; timeMs: number; kills: number; veteranUnlocked: boolean; hunt: boolean; best: boolean }

const WP_ZONE: Record<WaypointId, ZoneId> = { refuge: 'refuge', ashway: 'march', vault: 'archive2', sanctum: 'archive3' };
export const WP_NAME: Record<WaypointId, string> = { refuge: 'Ember Refuge', ashway: 'The Ashway', vault: 'The Vault Stair', sanctum: 'The Sanctum' };

/** Lifecycle, zones, quests, economy and save checkpoints. UI calls commands here and never mutates state itself. */
export class GameSession {
  worlds = new Map<ZoneId, World>(); world!: World; loading: { name: string; subtitle: string } | null = null; paused = false; version = 0;
  panels = new Set<PanelId>(); dialogue: Line | null = null; death: DeathInfo | null = null; summary: Summary | null = null; vendorStock: Item[] = []; buyback: Item[] = [];
  portal: { zone: ZoneId; x: number; z: number } | null = null; hint: string | null = null; private hintT = 0; private listeners = new Set<() => void>(); private acc = 0; huntStart = 0; pending: SimEvent[] = [];
  onSave: (c: Character) => void = () => {}; onZone: (w: World) => void = () => {}; private saveT = 0; private vendorKey = ''; private echoObj = false; speed = 1;

  constructor(public char: Character, private provider: PlanProvider) {}
  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  bump() { this.version++; for (const f of this.listeners) f(); }
  save() { this.saveT = 0; this.onSave(this.char); }
  flag(k: string) { return !!this.char.flags[`${k}:${this.char.expedition}`]; }
  setFlag(k: string) { this.char.flags[`${k}:${this.char.expedition}`] = true; }

  /* ------------- zones ------------- */
  async enter(id: ZoneId, point = 'start', at?: { x: number; z: number }): Promise<void> {
    const prev = this.world as World | undefined;
    this.closeAll(); this.dialogue = null;
    let w = this.worlds.get(id);
    if (!w || id.startsWith('hunt') || id === 'cell') {
      this.loading = { name: ZONE_NAMES[id], subtitle: '' }; this.bump();
      const seed = id === 'refuge' ? 1 : id.startsWith('hunt') ? (this.char.seed ^ Math.imul(++this.char.lootCounter, 7717)) >>> 0 : this.char.seed;
      const plan = await this.provider(id, seed, this.char.difficulty === 'veteran');
      w = new World(plan, this.char, seed);
      this.wire(w); this.restore(w); this.worlds.set(id, w);
    }
    const p = at ?? w.plan.points[point] ?? w.plan.points.start!;
    const pl = w.player; pl.x = pl.px = p.x; pl.z = pl.pz = p.z; if ('a' in p) pl.a = pl.pa = (p as { a: number }).a;
    pl.dead = false; pl.action = null; w.order = { t: 'none' }; w.path = []; w.dash = null; pl.kx = pl.kz = 0;
    if (prev && prev !== w) { // carry the living state of the Warden across
      w.focus = prev.focus; w.heat = prev.heat; w.cds = { ...prev.cds }; w.buffs = prev.buffs.filter((b) => b.id !== 'steady'); w.evadeN = prev.evadeN; w.refresh();
      pl.hp = Math.max(1, Math.min(w.d.maxHp, prev.player.hp > 0 ? prev.player.hp : w.d.maxHp)); w.nav.computeFlow(pl.x, pl.z, 10);
    } else w.refresh();
    w.projectiles = []; w.pools = []; w.blasts = []; w.telegraphs = [];
    for (const a of w.actors) if (!a.boss && a.alert && !a.dead) { a.alert = false; a.state = 'dormant'; a.x = a.homeX; a.z = a.homeZ; a.action = null; }
    const boss = w.actors.find((a) => a.boss && !a.dead);
    if (boss?.alert) this.resetBoss(w);
    this.world = w; this.syncDynamic(w); this.loading = null;
    if (id === 'refuge') { pl.hp = w.d.maxHp; this.refreshVendor(); }
    if (id.startsWith('hunt')) this.huntStart = w.time;
    w.emit({ e: 'zone', id }); this.onZone(w); this.save(); this.bump();
  }
  private resetBoss(w: World) {
    const pk = w.plan.packs.find((p) => p.tag === 'boss'); openArena(w); const seal = w.objects.find((o) => o.plan.type === 'seal'); if (seal) { seal.state = 'idle'; }
    w.actors = w.actors.filter((a) => a.pack !== pk?.id); w.telegraphs = []; w.blasts = []; w.pools = []; w.bossActive = null;
    if (pk) { const nav = w.nav; void nav; w.spawnPack(pk); }
  }
  /** Re-apply expedition progress to a freshly generated zone. */
  private restore(w: World) {
    for (const o of w.objects) {
      const g = o.plan.gate;
      if (o.plan.type === 'gate' && g && this.flag(`gate:${w.plan.id}:${g}`)) { w.openCells(o); o.state = 'open'; o.t = 9; }
      if (this.flag(`obj:${w.plan.id}:${o.id}`)) { if (o.cells && ['barricade', 'cage'].includes(o.plan.type)) w.openCells(o); o.state = o.plan.type === 'barricade' ? 'broken' : o.plan.type === 'cage' || o.plan.type === 'chest' ? 'open' : 'done'; o.t = 9; }
    }
    if (w.plan.id === 'refuge' && !this.char.flags.artificer) { const a = w.objects.find((o) => o.id === 'npc:artificer'); if (a) a.state = 'broken'; }
  }
  private syncDynamic(w: World) {
    w.objects = w.objects.filter((o) => o.id !== 'townPortal' && o.id !== 'echo');
    if (w.plan.id === 'refuge' && this.portal) w.objects.push({ id: 'townPortal', x: 23, z: 19, state: 'idle', t: 0, plan: { id: 'townPortal', type: 'exit', x: 23, z: 19, rot: 0.6, label: `Gate to ${ZONE_NAMES[this.portal.zone]}`, to: this.portal.zone } });
    if (w.plan.id === 'refuge') { const a = w.objects.find((o) => o.id === 'npc:artificer'); if (a && this.char.flags.artificer) a.state = 'idle'; }
    const e = this.char.echo; this.echoObj = false;
    if (e && e.zone === w.plan.id) { this.echoObj = true; w.objects.push({ id: 'echo', x: e.x, z: e.z, state: 'idle', t: 0, plan: { id: 'echo', type: 'exit', x: e.x, z: e.z, rot: 0, label: `Your Echo (${e.gold} gold)` } }); }
  }
  private wire(w: World) {
    w.onInteract = (o) => this.interact(w, o);
    w.onGate = () => { this.portal = { zone: w.plan.id, x: w.player.x, z: w.player.z }; void this.enter('refuge', 'portal'); };
    w.onDeath = () => this.playerDied(w);
    w.onLevel = () => { this.hintOnce('skill'); this.save(); this.bump(); };
  }

  /* ------------- frame ------------- */
  get frozen() { return this.paused || !!this.loading || this.panels.has('pause') || this.panels.has('settings') || this.panels.has('dialogue') || this.panels.has('summary'); }
  /** Advance by real time; returns interpolation alpha. */
  update(realDt: number): number {
    if (!this.world || this.frozen) { this.flush(); return 1; }
    this.acc = Math.min(this.acc + realDt * this.speed, DT * 5);
    while (this.acc >= DT) { this.acc -= DT; this.tick(); if (this.frozen) break; }
    return this.acc / DT;
  }
  tick() {
    const w = this.world; w.step(); this.flush(); this.saveT += DT; if (this.saveT > 25) this.save();
    const p = w.player, e = this.char.echo;
    if (this.echoObj && e && !p.dead && dist(p.x, p.z, e.x, e.z) < 1.3) { this.char.gold += e.gold; this.char.echo = null; this.syncDynamic(w); w.addPlayerBuff('echo', 180, 'Echo: +8% maximum Health', 'echo', { maxHpPct: 8 }); w.emit({ e: 'toast', text: `Echo reclaimed: ${e.gold} gold and its blessing`, tone: 'good' }); w.emit({ e: 'ui', sound: 'quest' }); }
    if (this.hintT > 0) { this.hintT -= DT; if (this.hintT <= 0) { this.hint = null; this.bump(); } }
    if (w.tick % 15 === 0) { this.checkHints(w); this.leaveStation(); }
  }
  private flush() {
    const w = this.world; if (!w) return;
    const evs = w.drain(); if (!evs.length) return;
    for (const e of evs) this.react(w, e);
    this.pending.push(...evs, ...w.drain());
    if (this.pending.length > 600) this.pending.splice(0, this.pending.length - 600);
  }
  takeEvents() { const e = this.pending; this.pending = []; return e; }
  private react(w: World, e: SimEvent) {
    switch (e.e) {
      case 'kill': {
        const a = w.byId.get(e.id); if (!a) break;
        if (a.tag && !w.actors.some((q) => q.pack === a.pack && !q.dead && q.def!.ai !== 'inert')) { this.setPackCleared(w, a.pack); if (a.tag === 'camp') w.emit({ e: 'toast', text: 'The camp is quiet. Take the cache.', tone: 'good' }); }
        if (a.tag === 'guardian' && a.elite) this.guardianDown(w);
        if (a.boss) this.bossDown(w, a.def!.id);
        break;
      }
      case 'object': if (e.type === 'gate' && e.state === 'open') { const o = w.objects.find((q) => q.id === e.id); if (o?.plan.gate) this.setFlag(`gate:${w.plan.id}:${o.plan.gate}`); } if (['chest', 'lever', 'shrine', 'barricade', 'cage'].includes(e.type)) this.setFlag(`obj:${w.plan.id}:${e.id}`); break;
      case 'pickup': case 'potion': case 'levelUp': this.bump(); break;
      case 'loot': this.hintOnce('loot'); break;
      default:
    }
  }
  private setPackCleared(w: World, pack: string) { this.char.flags[`cleared:${w.plan.id}:${this.char.expedition}:${pack}`] = true; }
  private guardianDown(w: World) {
    w.openGate('guardian'); this.advance(5, 'The Castellan falls. The lower stair is open.', 260);
  }
  private bossDown(w: World, id: string) {
    const c = this.char, hunt = w.plan.id.startsWith('hunt'), t = w.time - (hunt ? this.huntStart : 0);
    openArena(w); w.bossActive = null; for (const a of w.actors) if (a.summoned && !a.dead) { a.dead = true; a.deadT = 0; a.state = 'dead'; }
    w.telegraphs = []; w.pools = w.pools.filter((p) => p.friendly); w.blasts = []; w.projectiles = w.projectiles.filter((p) => p.friendly);
    if (hunt) {
      const k = `${id}:${c.difficulty}`, best = !c.bossTimes[k] || t < c.bossTimes[k]!; if (best) c.bossTimes[k] = t;
      this.summary = { boss: id, timeMs: t * 1000, kills: c.stats.kills, veteranUnlocked: false, hunt: true, best }; this.summaryT = 7; w.emit({ e: 'victory' });
    } else if (id === 'tollkeeper') { w.openGate('toll'); this.advance(3, 'The Toll-Keeper is paid. The road to the archive is open.', 200); }
    else if (id === 'engine') {
      const first = !c.veteranUnlocked; c.veteranUnlocked = true; c.huntUnlocked = true; this.advance(6, 'The Orison Engine falls silent.', 700); c.flags[`act:${c.difficulty}`] = true;
      this.summary = { boss: id, timeMs: c.stats.timeMs, kills: c.stats.kills, veteranUnlocked: first, hunt: false, best: false }; this.summaryT = 8; w.emit({ e: 'victory' });
    }
    this.save(); this.bump();
  }
  /** Drops stay on the ground; the summary waits until the player opens it. */
  summaryT = 0;
  advance(to: number, text: string, xp = 0) {
    const c = this.char; if ((c.quests.main ?? 0) >= to) return;
    c.quests.main = to; this.world.emit({ e: 'quest', text }); if (xp) this.world.gainXp(xp * (c.difficulty === 'veteran' ? 6 : 1)); this.save(); this.bump();
  }

  /* ------------- death ------------- */
  private playerDied(w: World) {
    const c = this.char; if (w.practice) { this.death = { cause: c.stats.lastDeath ?? '', type: '', gold: 0 }; this.bump(); return; }
    c.stats.deaths++;
    // A second death moves the Echo; it never takes a second cut.
    const gold = c.echo ? c.echo.gold : Math.floor(c.gold * 0.1); if (!c.echo) c.gold -= gold;
    c.echo = { zone: w.plan.id, x: w.player.x, z: w.player.z, gold };
    for (const it of Object.values(c.equipment)) if (it) it.dur = Math.max(0, it.dur - Math.ceil(it.maxDur * 0.05));
    const ev = w.events.find((e) => e.e === 'playerDeath'); this.death = { cause: c.stats.lastDeath ?? 'The ash', type: ev && ev.e === 'playerDeath' ? ev.type : 'physical', gold }; this.save(); this.bump();
  }
  async respawn() {
    if (!this.death) return; this.death = null; const c = this.char, w = this.world;
    const wp = w.plan.id === 'cell' || w.plan.id.startsWith('hunt') ? 'refuge' : c.lastWaypoint, zone = WP_ZONE[wp];
    w.player.hp = 0; w.player.dead = false; w.cds = {}; w.focus = w.d.maxFocus * 0.6; await this.enter(zone, wp === 'refuge' ? 'start' : `wp:${wp}`); this.world.player.hp = this.world.d.maxHp; this.bump();
  }

  /* ------------- interaction ------------- */
  private interact(w: World, o: WorldObj) {
    const p = o.plan, c = this.char;
    switch (p.type) {
      case 'exit': {
        if (o.id === 'echo') return;
        if (o.id === 'townPortal' && this.portal) { const t = this.portal; this.portal = null; void this.enter(t.zone, 'start', t); return; }
        if (p.to === 'march' && (c.quests.main ?? 0) === 0) { w.emit({ e: 'toast', text: 'Speak with Prioress Hale first', tone: 'info' }); return; }
        if (w.plan.id === 'cell') w.char.flags.practiced = true;
        w.emit({ e: 'ui', sound: 'stairs' }); void this.enter(p.to!, p.toPoint); return;
      }
      case 'waypoint': {
        const id = p.wp!; if (!c.waypoints.includes(id)) { c.waypoints.push(id); w.emit({ e: 'object', type: 'waypoint', id: o.id, x: o.x, z: o.z, state: 'lit' }); w.emit({ e: 'toast', text: `Waypoint woken: ${WP_NAME[id]}`, tone: 'good' }); if (id === 'ashway') this.advance(2, 'The Ashway remembers you.', 90); }
        c.lastWaypoint = id; this.save(); this.open('waypoint'); return;
      }
      case 'npc': if (o.state === 'broken') return; this.dialogue = { ...talk(p.npc!, c) }; this.dialogueNpc = p.npc!; this.open('dialogue'); w.emit({ e: 'ui', sound: 'talk' }); return;
      case 'stash': this.open('stash'); return;
      case 'dummyConsole': if (w.plan.id === 'cell') this.open('training'); else void this.enter('cell'); return;
      case 'cage': c.flags.artificer = true; w.emit({ e: 'say', who: 'Artificer Ioan', text: 'A month arguing with that lock, and you simply hit things. Fine. The lower door is open. Come and see me at the refuge.' }); w.openGate('artificer'); this.advance(4, 'Artificer Ioan is free, and has gone ahead to the refuge.', 240); this.setFlag(`obj:${w.plan.id}:${o.id}`); return;
      case 'camp': if (!c.flags.hunter) { c.flags.hunter = true; c.quests.hunter = 1; c.potionCap = 6; w.emit({ e: 'quest', text: 'The Hunter’s Cache: belt capacity is now 6' }); this.save(); this.bump(); } return;
      default:
    }
  }
  dialogueNpc = '';
  finishDialogue() {
    const d = this.dialogue, c = this.char; this.dialogue = null; this.panels.delete('dialogue');
    if (d?.give === 'start') { this.advance(1, 'Accepted: The Ashway', 0); }
    if (d?.give === 'forge') { c.flags.forge = true; c.dust += 25; c.gold += 80; this.world.emit({ e: 'quest', text: 'A Lit Forge: 25 dust and 80 gold' }); }
    if (this.dialogueNpc === 'quartermaster') this.panels.add('vendor'); if (this.dialogueNpc === 'healer') { this.panels.add('healer'); } if (this.dialogueNpc === 'artificer') { this.panels.add('artificer'); }
    this.save(); this.bump();
  }
  private station: { x: number; z: number } | null = null;
  open(p: PanelId) { this.panels.add(p); if (STATIONS.includes(p) && this.world) this.station = { x: this.world.player.x, z: this.world.player.z }; this.bump(); }
  /** Walking off from a stall, waypoint or stash closes its panel. */
  private leaveStation() { const q = this.station, p = this.world.player; if (!q || Math.hypot(p.x - q.x, p.z - q.z) < 2.5) return; this.station = null; const open = STATIONS.filter((x) => this.panels.has(x)); if (!open.length) return; for (const x of open) this.panels.delete(x); if (open.some((x) => x === 'vendor' || x === 'stash' || x === 'artificer')) this.panels.delete('inventory'); this.bump(); }
  close(p: PanelId) { this.panels.delete(p); if (p === 'dialogue') this.dialogue = null; this.bump(); }
  closeAll() { if (this.dialogue) this.dialogue = null; this.panels.clear(); this.bump(); }
  toggle(p: PanelId) { if (this.panels.has(p)) this.panels.delete(p); else { const excl: Partial<Record<PanelId, PanelId[]>> = { inventory: ['map', 'skills'], skills: ['inventory', 'character', 'map', 'quests'], character: ['map', 'skills', 'quests'], map: ['inventory', 'skills', 'character', 'quests'], quests: ['character', 'map', 'skills'] }; for (const x of excl[p] ?? []) this.panels.delete(x); this.panels.add(p); } this.world?.emit({ e: 'ui', sound: 'panel' }); this.bump(); }

  /* ------------- travel & modes ------------- */
  travel(id: WaypointId) { if (!this.char.waypoints.includes(id)) return; this.char.lastWaypoint = id; this.world.emit({ e: 'ui', sound: 'waypoint' }); void this.enter(WP_ZONE[id], `wp:${id}`); }
  hunt(b: 'tollkeeper' | 'engine') { if (!this.char.huntUnlocked) return; void this.enter(b === 'engine' ? 'huntEngine' : 'huntToll'); }
  async newExpedition(difficulty: 'normal' | 'veteran', seed?: number) {
    const c = this.char; if (difficulty === 'veteran' && !c.veteranUnlocked) return;
    c.difficulty = difficulty; c.expedition++; c.seed = seed ?? ((c.seed * 1664525 + 1013904223) >>> 0); c.quests.main = 1; c.waypoints = ['refuge']; c.lastWaypoint = 'refuge'; c.echo = null; this.portal = null; this.summary = null; c.stats.timeMs = 0; c.vendorSeed++;
    for (const k in c.flags) if (/^(gate|obj|cleared):/.test(k)) delete c.flags[k];
    this.worlds.clear(); await this.enter('refuge'); this.world.emit({ e: 'toast', text: `${difficulty === 'veteran' ? 'Veteran' : 'Normal'} expedition ${c.expedition} begins`, tone: 'good' });
  }
  showSummary() { this.summaryT = 0; this.open('summary'); }

  /* ------------- items ------------- */
  private done(err: string | null, sound = 'equip') { const w = this.world; if (err) { w.emit({ e: 'toast', text: err, tone: 'bad' }); w.emit({ e: 'ui', sound: 'invalid' }); } else w.emit({ e: 'ui', sound }); w.refresh(); this.flush(); this.bump(); return err; }
  equip(uid: string, slot?: Slot) { return this.done(equipFromGrid(this.char.inventory, this.char.equipment, uid, this.char.cls, this.char.level, slot)); }
  unequip(slot: Slot) { const c = this.char, it = c.equipment[slot]; if (!it) return null; if (!addItem(c.inventory, it)) return this.done('Inventory is full'); delete c.equipment[slot]; return this.done(null); }
  move(from: Grid, to: Grid, uid: string, x: number, y: number) { const p = from.items.find((q) => q.item.uid === uid); if (!p) return null; if (!canPlace(to, p.item, x, y, from === to ? uid : undefined)) return this.done('It does not fit there'); if (from === to) { p.x = x; p.y = y; } else { removeItem(from, uid); to.items.push({ item: p.item, x, y }); } return this.done(null, 'item'); }
  transfer(from: Grid, to: Grid, uid: string) { const it = findItem(from, uid); if (!it) return null; if (!addItem(to, it)) return this.done('No room'); removeItem(from, uid); return this.done(null, 'item'); }
  sort(g: Grid) { sortGrid(g); return this.done(null, 'item'); }
  favorite(it: Item) { it.favorite = !it.favorite; return this.done(null, 'item'); }
  drop(uid: string) { const c = this.char, it = findItem(c.inventory, uid); if (!it) return null; if (it.favorite) return this.done('Favorited items cannot be dropped'); removeItem(c.inventory, uid); const p = this.world.player; this.world.pickups.push({ id: this.world.newId(), kind: 'item', x: p.x + Math.sin(p.a) * 0.9, z: p.z + Math.cos(p.a) * 0.9, ox: p.x, oz: p.z, amount: 1, item: it, t: 0 }); return this.done(null, 'item'); }
  /** `confirmed` is required for Inscribed and Relic items; favourites and worn gear are always refused. */
  salvage(uid: string, confirmed = false): string | null {
    const c = this.char, it = findItem(c.inventory, uid); if (!it) return 'Not in your pack';
    const b = craft.salvageBlock(it); if (b === 'favorite') return this.done('Favorited items are protected'); if (b === 'confirm' && !confirmed) return 'confirm';
    removeItem(c.inventory, uid); for (const g of it.glyphs) c.glyphs[g] = (c.glyphs[g] ?? 0) + 1; const d = craft.salvageYield(it); c.dust += d; this.world.emit({ e: 'toast', text: `Salvaged for ${d} dust`, tone: 'info' }); return this.done(null, 'salvage');
  }
  salvageAll(max: 'worn' | 'tempered') { const c = this.char; let d = 0, n = 0; for (const p of [...c.inventory.items]) { if (p.item.favorite || !(p.item.rarity === 'worn' || (max === 'tempered' && p.item.rarity === 'tempered'))) continue; removeItem(c.inventory, p.item.uid); for (const g of p.item.glyphs) c.glyphs[g] = (c.glyphs[g] ?? 0) + 1; d += craft.salvageYield(p.item); n++; } c.dust += d; this.world.emit({ e: 'toast', text: n ? `Salvaged ${n} items for ${d} dust` : 'Nothing to salvage', tone: 'info' }); return this.done(null, n ? 'salvage' : 'item'); }
  allItems(): Item[] { return [...(Object.values(this.char.equipment).filter(Boolean) as Item[]), ...this.char.inventory.items.map((p) => p.item)]; }
  identify(it: Item) { if (it.identified) return null; const cost = craft.identifyCost(it, !!this.char.flags.artificer); if (!craft.canPay(this.char, cost)) return this.done('Not enough gold'); craft.pay(this.char, cost); it.identified = true; this.world.emit({ e: 'toast', text: it.name, tone: 'good' }); return this.done(null, it.rarity === 'relic' ? 'relic' : 'identify'); }
  reroll(it: Item, idx: number) { return this.done(craft.rerollAffix(it, idx, this.char, this.char.cls, new Rng((this.char.seed ^ Math.imul(++this.char.lootCounter, 40503)) >>> 0)), 'craft'); }
  addSocket(it: Item) { return this.done(craft.addSocket(it, this.char), 'craft'); }
  socket(it: Item, key: string) { return this.done(craft.socketGlyph(it, key, this.char), 'craft'); }
  combine(key: string) { return this.done(craft.combineGlyph(key, this.char), 'craft'); }
  repairAllCost() { return Object.values(this.char.equipment).reduce((s, it) => s + (it ? craft.repairCost(it).gold : 0), 0); }
  repairAll() { const cost = this.repairAllCost(); if (this.char.gold < cost) return this.done('Not enough gold'); this.char.gold -= cost; for (const it of Object.values(this.char.equipment)) if (it) it.dur = it.maxDur; return this.done(null, 'craft'); }

  /* ------------- vendor ------------- */
  refreshVendor() {
    const c = this.char, key = `${c.expedition}:${c.level}:${c.quests.main}`; if (key === this.vendorKey) return; this.vendorKey = key; const rng = new Rng((c.seed ^ Math.imul(++c.vendorSeed, 69069)) >>> 0); this.vendorStock = [];
    for (let i = 0; i < 9; i++) { const it = generateItem({ rng, ilvl: Math.max(1, c.level + (i < 2 ? 1 : 0)), cls: c.cls, magicFind: 0, minRarity: i < 5 ? 'tempered' : 'worn', nextUid: () => nextUid(c) }); if (it.rarity === 'relic') continue; it.identified = true; this.vendorStock.push(it); }
  }
  buyPrice(it: Item) { return Math.round(itemValue(it) * 3.2); }
  sellPrice(it: Item) { return itemValue(it); }
  buy(uid: string) { const i = this.vendorStock.findIndex((q) => q.uid === uid), it = this.vendorStock[i]; if (!it) return null; const price = this.buyPrice(it); if (this.char.gold < price) return this.done('Not enough gold'); if (!addItem(this.char.inventory, it)) return this.done('Inventory is full'); this.char.gold -= price; this.vendorStock.splice(i, 1); return this.done(null, 'gold'); }
  sell(uid: string) { const it = findItem(this.char.inventory, uid); if (!it) return null; if (it.favorite) return this.done('Favorited items are protected'); removeItem(this.char.inventory, uid); this.char.gold += this.sellPrice(it); this.buyback.unshift(it); this.buyback.length = Math.min(this.buyback.length, 4); return this.done(null, 'gold'); }
  buyBack(uid: string) { const i = this.buyback.findIndex((q) => q.uid === uid), it = this.buyback[i]; if (!it) return null; if (this.char.gold < this.sellPrice(it)) return this.done('Not enough gold'); if (!addItem(this.char.inventory, it)) return this.done('Inventory is full'); this.char.gold -= this.sellPrice(it); this.buyback.splice(i, 1); return this.done(null, 'gold'); }
  buyPotion(id: PotionId) { const s = this.char.belt.find((b) => b.potion === id)!; if (s.count >= this.char.potionCap) return this.done('Belt is full'); if (this.char.gold < POTIONS[id].price) return this.done('Not enough gold'); this.char.gold -= POTIONS[id].price; s.count++; return this.done(null, 'gold'); }
  healFull() { const w = this.world; w.player.hp = w.d.maxHp; w.focus = w.d.maxFocus; w.player.statuses = []; const h = this.char.belt[0]!; h.count = Math.max(h.count, 2); return this.done(null, 'potion'); }

  /* ------------- progression ------------- */
  learn(id: string) { return this.done(learn(this.char, id), 'skill'); }
  attr(a: AttrId) { return this.done(spendAttr(this.char, a), 'skill'); }
  respec() { return this.done(respec(this.char), 'skill'); }
  assign(slot: number, id: string | null) { const h = this.char.hotbar; if (id) { const at = h.indexOf(id); if (at >= 0) h[at] = h[slot] ?? null; } h[slot] = id; return this.done(null, 'item'); }
  saveLoadout(i: number, name: string) { const c = this.char, gear: Loadout['gear'] = {}; for (const [s, it] of Object.entries(c.equipment)) if (it) gear[s as Slot] = it.uid; c.loadouts[i] = { name, skills: { ...c.skills }, hotbar: [...c.hotbar], gear, attrs: { ...c.attrs } }; return this.done(null, 'item'); }
  /** Applies saved skills (paying respec cost) and re-equips whatever saved gear is still owned. */
  applyLoadout(i: number) {
    const c = this.char, l = c.loadouts[i]; if (!l) return null; if (!this.world.plan.safe) return this.done('Only in the refuge');
    const err = respec(c); if (err) return this.done(err);
    const def = CLASSES[c.cls]; for (const id in l.skills) { const base = id === def.basic || id === def.core ? 1 : 0; for (let k = base; k < l.skills[id]!; k++) if (c.skillPts > 0) { c.skills[id] = (c.skills[id] ?? 0) + 1; c.skillPts--; } }
    for (const a in l.attrs) while (c.attrs[a as AttrId] < l.attrs[a as AttrId] && c.attrPts > 0) { c.attrs[a as AttrId]++; c.attrPts--; }
    c.hotbar = l.hotbar.map((h) => (h && c.skills[h] ? h : null)); for (const [s, uid] of Object.entries(l.gear)) if (c.equipment[s as Slot]?.uid !== uid && findItem(c.inventory, uid!)) equipFromGrid(c.inventory, c.equipment, uid!, c.cls, c.level, s as Slot);
    return this.done(null, 'skill');
  }

  /* ------------- training ------------- */
  spawnPractice(enemy: string) { const w = this.world; if (!w.practice) return; if (w.actors.filter((a) => !a.dead && a.pack === 'practice').length > 7) return; const a = w.spawnEnemy(enemy, 17 + w.rng.range(-4, 4), 24, 'practice', { spawnT: 0.5 }); a.alert = true; a.noReward = true; this.bump(); }
  clearPractice() { const w = this.world; w.actors = w.actors.filter((a) => a.pack !== 'practice'); w.telegraphs = []; this.bump(); }

  /* ------------- hints ------------- */
  hintOnce(id: string) { if (this.char.flags[`hint:${id}`]) return; const h = HINTS.find((q) => q.id === id); if (!h) return; this.char.flags[`hint:${id}`] = true; this.hint = h.text; this.hintT = 9; this.bump(); }
  private checkHints(w: World) {
    const q = this.char.quests.main ?? 0; if (this.summaryT > 0) { this.summaryT -= 0.5; if (this.summaryT <= 0) this.showSummary(); }
    if (this.hintT > 0) return; if (q === 0 && w.plan.id === 'refuge') this.hintOnce('move');
    if (w.plan.safe) { if (this.char.skillPts > 0) this.hintOnce('skill'); return; }
    if (w.actors.some((a) => a.alert && !a.dead)) { if (!this.char.flags['hint:fight']) this.hintOnce('fight'); else if (w.telegraphs.some((t) => !t.friendly)) this.hintOnce('evade'); }
    if (w.player.hp < w.d.maxHp * 0.45 && !w.player.dead) this.hintOnce('potion');
    if (this.char.inventory.items.length > 9) this.hintOnce('gate');
  }
  quest() { return MAIN_QUEST[Math.min(MAIN_QUEST.length - 1, this.char.quests.main ?? 0)]!; }
  /** Direction to the current objective, for the tracker arrow. Only known landmarks are revealed. */
  objective(): { x: number; z: number } | null {
    const w = this.world, q = this.quest(); if (!w || !q.target) return null; const exit = (to: string) => w.objects.find((o) => o.plan.type === 'exit' && o.plan.to === to);
    const order: ZoneId[] = ['refuge', 'march', 'archive1', 'archive2', 'archive3'], here = order.indexOf(w.plan.id), want = order.indexOf(q.zone as ZoneId); if (here < 0) return null;
    if (here !== want) { const e = exit(order[here + Math.sign(want - here)]!); return e ?? null; }
    if (q.target === 'boss') return w.plan.arena ?? null; if (q.target === 'guardian') { const p = w.plan.packs.find((k) => k.id === 'guardian'); return p ?? null; }
    if (q.target.startsWith('wp:')) return w.objects.find((o) => o.plan.wp === q.target!.slice(3)) ?? null; return w.objects.find((o) => o.id === q.target) ?? null;
  }
}
export const ZONE_NAMES: Record<ZoneId, string> = { refuge: 'Ember Refuge', march: 'The Soot March', archive1: 'Hollow Archive: The Index', archive2: 'Hollow Archive: The Redaction', archive3: 'Hollow Archive: The Orison', cell: 'Training Cell', huntToll: 'Target Hunt: The Toll-Keeper', huntEngine: 'Target Hunt: Orison Engine' };
export { BASES, KINDS, RELICS, POTION_ORDER, SKILLS, applyStatus };
