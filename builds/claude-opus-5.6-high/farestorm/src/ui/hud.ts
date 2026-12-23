/** In-game HUD. Plain DOM and one minimap canvas, updated imperatively for speed. */
import { clamp } from "../core/math";
import type { GameEvent } from "../core/events";
import type { Settings } from "../persistence/store";
import { CLASS_COLOR } from "../render/view";
import { CLASS, TIER_AT, TIERS } from "../score/rules";
import type { Game, Screen } from "../session/game";
import { LESSONS, TRIALS } from "../session/modes";
import type { Sim } from "../sim/sim";
import type { DriveInput } from "../vehicle/input";
import { DISTRICT_NAMES } from "../world/content";
import { districtOfCell } from "../world/layout";
import { keyName } from "./controls";
import { MapPainter } from "./map";

const el = (tag: string, cls: string, parent: HTMLElement, html = ""): HTMLElement => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; parent.appendChild(e); return e; };
export const money = (n: number): string => Math.round(n).toLocaleString("en-US");
export const mmss = (s: number): string => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
export const SHAPE: Record<string, string> = { short: `<circle cx="12" cy="12" r="9"/>`, medium: `<path d="M12 1.5 22.5 12 12 22.5 1.5 12Z"/>`, long: `<path d="m12 1 3.2 7 7.6.8-5.700 5.100 1.600 7.500L12 17.600 5.300 21.400l1.600-7.500L1.200 8.800l7.600-.8Z"/>`, special: `<path d="M12 1.500 21.300 6.800v10.400L12 22.500 2.700 17.200V6.800Z"/>`, dest: `<path d="M8 2h8v9h5l-9 11L3 11h5Z"/>` };
const icon = (k: string, c: string): string => `<svg viewBox="0 0 24 24" fill="${c}" stroke="#23203f" stroke-width="2" stroke-linejoin="round" aria-hidden="true">${SHAPE[k]}</svg>`;

export class Hud {
  private sim: Sim | null = null; private map: MapPainter; private tags: HTMLElement[] = []; private shown = 0; private zone = ""; private barkT = 0; private cardT = 0; private bannerT = 0; private zoneT = 0; private miniT = 0; private cache = new Map<HTMLElement, string>(); private s!: Settings;
  private $: Record<string, HTMLElement> = {}; private canvas: HTMLCanvasElement; private styleRows: { e: HTMLElement; t: number }[] = [];
  constructor(private root: HTMLElement, private game: Game) {
    const a = this.$, R = root; R.innerHTML = "";
    a.tags = el("div", "tags", R); a.top = el("div", "top", R); a.clock = el("div", "clock", a.top, `<span class="clock-n">60</span>`); a.clockN = a.clock.firstElementChild as HTMLElement; a.add = el("div", "clock-add", a.top); a.trip = el("div", "trip", a.top, `<div class="trip-name"></div><div class="trip-bar"><i></i></div><div class="trip-sub"></div>`); [a.tripName, a.tripBar, a.tripSub] = [...a.trip.children] as HTMLElement[];
    a.score = el("div", "score", R, `<div class="score-n">0</div><div class="score-sub"></div>`); [a.scoreN, a.scoreSub] = [...a.score.children] as HTMLElement[];
    a.pulse = el("div", "pulse", R, `<div class="pulse-x">×1</div><div class="pulse-r"><div class="pulse-l">Pulse</div><div class="pulse-bar"><i></i></div><div class="pulse-tips"></div></div>`); a.pulseX = a.pulse.children[0] as HTMLElement; a.pulseBar = a.pulse.querySelector("i")!; a.pulseTips = a.pulse.querySelector(".pulse-tips")!; a.styles = el("div", "styles", R);
    a.gauge = el("div", "gauge", R, `<div class="kmh"><b>0</b><span>km/h</span></div><div class="tail"><i></i><em></em></div><div class="tail-l"></div>`); a.kmh = a.gauge.querySelector("b")!; a.tail = a.gauge.querySelector(".tail i")!; a.tailBox = a.gauge.querySelector(".tail")!; a.tailL = a.gauge.querySelector(".tail-l")!;
    this.canvas = el("canvas", "mini", R) as HTMLCanvasElement; this.canvas.width = this.canvas.height = 340; a.bark = el("div", "bark", R); a.card = el("div", "card", R); a.banner = el("div", "banner", R); a.zone = el("div", "zone", R); a.hint = el("div", "hint", R); a.lesson = el("div", "lesson", R); a.wrong = el("div", "onc", R, "Oncoming lane");
    this.map = new MapPainter(game.city);
  }
  apply(s: Settings): void { this.s = s; this.root.style.setProperty("--hud", String(s.hudScale)); }
  attach(sim: Sim): void { this.sim = sim; this.shown = 0; this.styleRows.forEach((r) => r.e.remove()); this.styleRows = []; for (const k of ["bark", "card", "banner", "zone", "hint", "lesson"]) this.$[k].classList.remove("on"); this.barkT = this.cardT = this.bannerT = this.zoneT = 0; this.zone = ""; if (sim.mode.id === "arcade" || sim.mode.id === "quick") this.banner("Find a fare", "Stop inside any glowing ring", 3.2); if (sim.mode.id === "trial") this.banner(TRIALS[sim.mode.trial ?? 0].name, "The clock starts when you do", 3.2); }
  private text(e: HTMLElement, t: string, html = false): void { if (this.cache.get(e) === t) return; this.cache.set(e, t); if (html) e.innerHTML = t; else e.textContent = t; }
  private banner(t: string, sub: string, s: number, cls = ""): void { const b = this.$.banner; b.className = `banner ${cls}`; this.cache.delete(b); this.text(b, `<b>${t}</b><span>${sub}</span>`, true); void b.offsetWidth; b.classList.add("on"); this.bannerT = s; }
  private pop(e: HTMLElement): void { e.classList.remove("pop"); void e.offsetWidth; e.classList.add("pop"); }

  event(e: GameEvent, sim: Sim): void {
    const a = this.$;
    switch (e.t) {
      case "style": { const o = this.styleRows.find((r) => r.t > 1.1 && r.e.dataset.l === e.label); if (o) { const n = Number(o.e.dataset.n) + e.points, c = Number(o.e.dataset.c) + 1; o.e.dataset.n = String(n); o.e.dataset.c = String(c); o.e.innerHTML = `<span>${e.label} <u>×${c}</u></span><b>+${money(n)}</b>`; o.t = 2.1; this.pop(o.e); break; } const r = el("div", `style-row m${e.mult}`, a.styles, `<span>${e.label}</span><b>+${money(e.points)}</b>`); r.dataset.l = e.label; r.dataset.n = String(e.points); r.dataset.c = "1"; a.styles.prepend(r); this.styleRows.unshift({ e: r, t: 2.1 }); while (this.styleRows.length > 4) this.styleRows.pop()!.e.remove(); break; }
      case "pulse": this.pop(a.pulseX); break; case "chainLost": if (e.why !== "decay") { a.pulse.classList.remove("broke"); void a.pulse.offsetWidth; a.pulse.classList.add("broke"); } break;
      case "timeAdded": a.add.textContent = `+${e.seconds}s`; this.pop(a.add); this.pop(a.clock); break;
      case "pickup": { const r = sim.fares.ride!; this.card(`<div class="fare-to">${icon(r.cls, CLASS_COLOR[r.cls])}<div><small>${CLASS[r.cls].label} fare, ${Math.round(r.dist / 10) * 10} m</small><b>${r.dest.def.name}</b><small>${DISTRICT_NAMES[r.dest.district]}. ${r.who.name}: ${r.who.want.toLowerCase()}</small></div></div>`, 3, "go"); break; }
      case "delivered": this.card(`<div class="grade g-${e.grade}">${e.grade}</div><table><tr><td>Fare</td><td>${money(e.base)}</td></tr>${e.time ? `<tr><td>Speed</td><td>${money(e.time)}</td></tr>` : ""}${e.tips ? `<tr><td>Style tips</td><td>${money(e.tips)}</td></tr>` : ""}${e.accuracy ? `<tr><td>Parking</td><td>${money(e.accuracy)}</td></tr>` : ""}${e.discovery ? `<tr><td>Discovery</td><td>${money(e.discovery)}</td></tr>` : ""}</table><div class="fare-t">+${money(e.fare)}</div>`, 2.9); this.pop(a.score); break;
      case "fareFailed": this.card(`<div class="grade g-Failed">Too late</div><p>Your passenger bailed. Find another ring.</p>`, 2.4); break;
      case "shortcut": { const s = sim.city.shortcuts[e.index].def; if (e.first) this.banner(s.name, `Shortcut found, ${sim.discovered.size} of ${sim.city.shortcuts.length}`, 2.6, "find"); break; }
      case "bark": if (!this.s.subtitles) break; this.cache.delete(a.bark); this.text(a.bark, `<b>${e.who}</b>${e.text}`, true); a.bark.className = `bark on ${e.mood}`; this.barkT = 3.4; break;
      case "respawn": this.banner(e.why === "water" ? "Fished out" : "Back on the road", sim.mode.clock > 0 || sim.mode.id === "trial" ? "3 second penalty" : "No harm done", 1.9, "bad"); break;
      case "spark": this.banner("Clock spark", "One more second", 1.2, "find"); break;
      case "lesson": this.banner(`${LESSONS[e.index].name}: done`, LESSONS[e.index].done, 1.6, "find"); break;
      case "over": this.banner(sim.mode.id === "trial" ? "Finished" : sim.mode.id === "school" ? "School's out" : "Shift over", "", 3, "bad"); break; default: break;
    }
  }
  private card(html: string, s: number, cls = ""): void { const c = this.$.card; c.className = `card ${cls}`; c.innerHTML = html; void c.offsetWidth; c.classList.add("on"); this.cardT = s; }

  update(dt: number, sc: Screen, inp: DriveInput): void {
    const sim = this.sim, a = this.$, on = !!sim && sim.mode.id !== "attract" && (sc === "play" || sc === "pause" || sc === "map"); this.root.classList.toggle("on", on); this.root.classList.toggle("dim", sc !== "play"); if (!on || !sim) return; const t = sim.taxi, F = sim.fares, m = sim.mode, r = F.ride;
    // clock
    const c = sim.clock, school = m.id === "school"; a.clock.style.display = school ? "none" : ""; this.text(a.clockN, m.id === "trial" ? mmss(c) : c < 10 ? c.toFixed(1) : m.clock >= 300 ? `${Math.floor(Math.ceil(c) / 60)}:${String(Math.ceil(c) % 60).padStart(2, "0")}` : String(Math.ceil(c))); a.clock.classList.toggle("low", m.id !== "trial" && c < 10); a.clock.classList.toggle("long", m.id === "trial");
    // trip
    const riding = !!r && (F.phase === "ride" || F.phase === "board"); a.trip.classList.toggle("on", riding); if (r && riding) { const f = clamp(r.left / r.patience, 0, 1); this.text(a.tripName, r.dest.def.name); a.tripBar.firstElementChild!.setAttribute("style", `transform:scaleX(${f.toFixed(3)});background:${f > 0.25 ? "#3ee07a" : f > 0.1 ? "#ffb42e" : "#ff4d4d"}`); this.text(a.tripSub, r.left > 0 ? `${Math.ceil(r.left)}s patience · ${sim.route ? `${Math.max(0, Math.round(sim.route.dist / 10) * 10)} m` : ""}` : "Overdue! Stop now"); }
    // score
    this.shown += (sim.score.total - this.shown) * Math.min(1, dt * 7); if (Math.abs(sim.score.total - this.shown) < 1) this.shown = sim.score.total; a.score.style.display = school ? "none" : ""; this.text(a.scoreN, money(this.shown)); this.text(a.scoreSub, m.id === "trial" ? `Fare ${Math.min(F.deliveries + F.failed + 1, F.chain?.length ?? 1)} of ${F.chain?.length} · par ${mmss(sim.trialPar)}` : `${F.deliveries} ${F.deliveries === 1 ? "fare" : "fares"} delivered`);
    // pulse
    const P = sim.score, lo = TIER_AT[P.tier], hi = TIER_AT[P.tier + 1] ?? TIER_AT[3] * 1.35; this.text(a.pulseX, `×${TIERS[P.tier]}`); a.pulse.dataset.t = String(P.tier); a.pulse.classList.toggle("idle", P.charge <= 0); a.pulse.classList.toggle("fade", P.charge > 0 && P.sinceEvent > 2.3); (a.pulseBar as HTMLElement).style.transform = `scaleX(${clamp((P.charge - lo) / (hi - lo), 0, 1).toFixed(3)})`; this.text(a.pulseTips, riding ? `Tips ${money(P.tips)}` : P.chainPoints ? `Chain ${money(P.chainPoints)}` : ""); this.styleRows = this.styleRows.filter((q) => { q.t -= dt; if (q.t < 0.3) q.e.classList.add("out"); if (q.t <= 0) { q.e.remove(); return false; } return true; });
    // gauge
    this.text(a.kmh, String(Math.round(t.kmh))); (a.tail as HTMLElement).style.transform = `scaleX(${(t.tailwind / 100).toFixed(3)})`; a.tailBox.classList.toggle("ready", t.tailwind >= 30); a.tailBox.classList.toggle("go", t.boosting); this.text(a.tailL, t.boosting ? "Tailwind!" : t.tailwind >= 30 ? `Tailwind ready: ${keyName(this.game.controls.keysFor("boost")[0])}` : "Tailwind"); a.wrong.classList.toggle("on", sim.oncoming && t.kmh > 55);
    const fade = (k: string, v: number): number => { const n = v - dt; if (n <= 0) a[k].classList.remove("on"); return Math.max(0, n); }; this.barkT = fade("bark", this.barkT); this.cardT = fade("card", this.cardT); this.bannerT = fade("banner", this.bannerT); this.zoneT = fade("zone", this.zoneT);
    this.hints(sim, inp); this.zones(sim); this.markers(sim); this.miniT -= dt; if (this.miniT <= 0) { this.miniT = 1 / 24; this.map.mini(this.canvas, sim, this.game.view.camera, this.s.directArrow); }
    a.lesson.classList.toggle("on", school); if (school) { const L = LESSONS[sim.lesson]; this.text(a.lesson, `<small>Skill School, lesson ${sim.lesson + 1} of ${LESSONS.length}</small><b>${L.name}</b><p>${this.keys(L.brief)}</p>`, true); }
  }
  /** Replace default key names in lesson copy with the player's bindings. */
  private keys(s: string): string { const k = (x: Parameters<Game["controls"]["keysFor"]>[0]): string => `<kbd>${keyName(this.game.controls.keysFor(x)[0])}</kbd>`; return s.replace(/\bW\b/g, k("throttle")).replace(/\bS\b/g, k("brake")).replace(/\bSpace\b/g, k("hand")).replace(/\bShift\b/g, k("boost")); }
  private hints(sim: Sim, inp: DriveInput): void {
    const t = sim.taxi, F = sim.fares, ring = F.ringAt(t.pos), k = (x: Parameters<Game["controls"]["keysFor"]>[0]): string => `<kbd>${keyName(this.game.controls.keysFor(x)[0])}</kbd>`; let h = "";
    if (sim.stuck) h = `Hold ${k("reset")} to reset the taxi`; else if (ring && t.kmh > 8) h = `Brake! ${k("brake")}`; else if (!sim.started && !inp.throttle) h = `${k("throttle")} go &nbsp; ${k("brake")} brake &nbsp; ${k("left")}${k("right")} steer &nbsp; ${k("hand")} drift &nbsp; ${k("boost")} Tailwind`; this.$.hint.classList.toggle("on", !!h); if (h) this.text(this.$.hint, h, true);
  }
  private zones(sim: Sim): void { const e = sim.loc.edge.road, n = e ? DISTRICT_NAMES[districtOfCell(clamp(e.i, 0, 10), clamp(e.j, 0, 7))] : "The Highline"; if (n !== this.zone && sim.tick % 60 === 0) { this.zone = n; if (sim.time > 4) { this.text(this.$.zone, `<b>${n}</b><span>${e?.name ?? "Elevated road"}</span>`, true); this.$.zone.classList.add("on"); this.zoneT = 2.4; } } }
  private markers(sim: Sim): void {
    const F = sim.fares, V = this.game.view, W = this.root.clientWidth, H = this.root.clientHeight, t = sim.taxi.pos, list: { x: number; y: number; z: number; c: string; k: string; t: string; s: string; d: number }[] = [];
    if (F.phase === "seek") for (const c of F.candidates) list.push({ x: c.spot.x, y: c.spot.y, z: c.spot.z, c: CLASS_COLOR[c.cls], k: c.cls, t: c.dest.def.name, s: CLASS[c.cls].label, d: Math.hypot(c.spot.x - t.x, c.spot.z - t.z) }); else if (F.ride && F.phase === "ride") { const q = F.ride.dest; list.push({ x: q.x, y: q.y, z: q.z, c: q.def.color, k: "dest", t: q.def.name, s: "", d: Math.hypot(q.x - t.x, q.z - t.z) }); } if (sim.ring) list.push({ ...sim.ring, c: "#3ee07a", k: "short", t: "Stop here", s: "", d: Math.hypot(sim.ring.x - t.x, sim.ring.z - t.z) });
    list.sort((p, q) => p.d - q.d); let n = 0, off = 0; const used: [number, number][] = [];
    for (const m of list) {
      if (m.d < 16) continue;
      const s = clamp(m.d / 60, 1, 3.6), h = m.k === "dest" ? 8 + clamp(m.d / 70, 1.2, 4) * 3.6 : 6 + s * 2.6, p = V.project({ x: m.x, y: m.y + h, z: m.z }); let x = p.x * W, y = p.y * H; const kz = this.s.hudScale, keep = (x < 290 * kz && (y < 330 * kz || y > H - 260 * kz)) || (x > W - 330 * kz && (y > H - 150 * kz || (this.cardT > 0 && y < 270 * kz))) || (Math.abs(x - W / 2) < 190 * kz && y < 175 * kz), vis = p.front && x > 70 && x < W - 70 && y > 60 && y < H - 60 && (m.k === "dest" || !keep); if (!vis) { if (m.k !== "dest" && ++off > 3) continue; if (!p.front) { x = W - x; y = H; } const cx = W / 2, cy = H / 2, dx = x - cx, dy = y - cy, k = Math.min((W / 2 - 56) / Math.max(1, Math.abs(dx)), (H / 2 - 150) / Math.max(1, Math.abs(dy))); x = cx + dx * k; y = cy + dy * k; if (x < W / 2) { if (x < 290 * kz) y = clamp(y, 350 * kz, Math.max(350 * kz, H - 275 * kz)); } else if (x > W - 330 * kz) y = clamp(y, 150, H - 170 * kz); const b = used.find(([a, b]) => Math.abs(a - x) < 60 && Math.abs(b - y) < 62); if (b) { if (m.k !== "dest") continue; y = b[1] - 64; } used.push([x, y]); } else { if (m.k !== "dest" && n > 4) continue; if (m.d < 16) continue; if (used.some(([a, b]) => Math.abs(a - x) < 170 * kz && Math.abs(b - y) < 46 * kz)) { y -= 50 * kz; if (y < 60 || used.some(([a, b]) => Math.abs(a - x) < 170 * kz && Math.abs(b - y) < 46 * kz)) continue; } if (m.k === "dest" && keep) { if (x < W / 2 - 200 * kz) x = Math.max(x, 330 * kz); else y = Math.max(y, 232 * kz); } used.push([x, y]); }
      let e = this.tags[n]; if (!e) { e = el("div", "tag", this.$.tags); this.tags.push(e); } n++; e.style.display = ""; e.className = `tag ${vis ? "" : "edge"}`; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; e.style.setProperty("--c", m.c); this.text(e, vis ? `<b>${m.s || m.t}</b><span>${m.s ? `${m.t} · ` : ""}${Math.round(m.d)} m</span>` : `${icon(m.k, m.c)}<span>${Math.round(m.d)} m</span>`, true);
    } for (let k = n; k < this.tags.length; k++) this.tags[k].style.display = "none";
  }
}
