/** Menus, pause, results and settings. The HUD lives in hud.ts. */
import { ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PAINTS } from "../render/models";
import { TIERS } from "../score/rules";
import type { Game } from "../session/game";
import { LESSONS, TRIALS } from "../session/modes";
import type { Settings } from "../persistence/store";
import { TAXI_IDS, TAXIS } from "../vehicle/taxis";
import { SHORTCUT_DEFS } from "../world/content";
import { Action, ACTION_LABEL, keyName } from "./controls";
import { mmss, money } from "./hud";
import { MapPainter } from "./map";

type P = { game: Game };
const Btn = ({ on, children, cls = "", auto, disabled }: { on: () => void; children: ReactNode; cls?: string; auto?: boolean; disabled?: boolean }) => <button className={`btn ${cls}`} onClick={on} autoFocus={auto} disabled={disabled}>{children}</button>;
const Panel = ({ title, children, back, cls = "" }: { title: string; children: ReactNode; back: () => void; cls?: string }) => <section className={`panel ${cls}`} aria-label={title}><header><h2>{title}</h2><Btn cls="small" on={back} auto>Back</Btn></header><div className="body">{children}</div></section>;

export function App({ game }: P) {
  const s = useSyncExternalStore(game.subscribe, game.get);
  useEffect(() => { // arrow-key and gamepad focus for every menu
    const move = (d: number): void => { const l = [...document.querySelectorAll<HTMLElement>("#app button:not(:disabled),#app input,#app select")]; if (!l.length) return; const i = l.indexOf(document.activeElement as HTMLElement); l[(i + d + l.length) % l.length].focus(); };
    const key = (e: KeyboardEvent): void => { const sc = game.state.screen; if (sc === "play" || sc === "loading" || sc === "error" || game.controls?.capture) return; const tag = (e.target as HTMLElement)?.tagName, field = tag === "INPUT" || tag === "SELECT"; if (e.code === "ArrowDown" && !(tag === "SELECT")) { move(1); e.preventDefault(); } else if (e.code === "ArrowUp" && !(tag === "SELECT")) { move(-1); e.preventDefault(); } else if (e.code === "Escape" && !["menu", "pause", "map", "results"].includes(sc)) game.go(sc === "settings" ? game.state.back : "menu"); else if (sc === "results" && e.code === "KeyR" && !field) game.restart(); };
    let prev: boolean[] = [], raf = 0; const pad = (): void => { raf = requestAnimationFrame(pad); const g = [...(navigator.getGamepads?.() ?? [])].find((q) => q?.connected && q.mapping === "standard"); if (!g) return; const now = [g.buttons[12].pressed || g.axes[1] < -0.6, g.buttons[13].pressed || g.axes[1] > 0.6, g.buttons[0].pressed, g.buttons[1].pressed], sc = game.state.screen; if (sc !== "play" && sc !== "map") { if (now[0] && !prev[0]) move(-1); if (now[1] && !prev[1]) move(1); if (now[2] && !prev[2]) (document.activeElement as HTMLElement | null)?.click?.(); if (now[3] && !prev[3]) { if (sc === "pause") game.resume(); else if (sc !== "menu" && sc !== "loading" && sc !== "results") game.go(sc === "settings" ? game.state.back : "menu"); } } prev = now; }; raf = requestAnimationFrame(pad);
    addEventListener("keydown", key); return () => { removeEventListener("keydown", key); cancelAnimationFrame(raf); };
  }, [game]);
  const back = (): void => game.go("menu"); const S = s.screen;
  return <div className={`ui s-${S}`}>
    {S === "loading" && <div className="load"><Logo /><div className="load-bar"><i style={{ transform: `scaleX(${s.progress})` }} /></div><p>{s.step}</p></div>}
    {S === "error" && <div className="load"><Logo /><h2>We can't start the meter</h2><p className="err">{s.error}</p><Btn on={() => location.reload()} auto>Reload</Btn></div>}
    {S === "menu" && <Menu game={game} />}{S === "garage" && <Garage game={game} back={back} />}{S === "trials" && <Trials game={game} back={back} />}{S === "school" && <School game={game} back={back} />}{S === "records" && <Records game={game} back={back} />}{S === "settings" && <SettingsScreen game={game} back={() => game.go(s.back)} />}{S === "credits" && <Credits back={back} />}
    {S === "pause" && <Pause game={game} />}{S === "map" && <CityMap game={game} />}{S === "results" && s.results && <ResultsScreen game={game} />}
    <div className={`toast ${s.toast ? "on" : ""}`} role="status">{s.toast}</div>
  </div>;
}
const Logo = () => <h1 className="logo" aria-label="Farestorm"><span>Fare</span><span>storm</span></h1>;

function Menu({ game }: P) {
  const d = game.store.data, best = d.best.arcade?.[0]?.score, first = d.shifts === 0 && d.lessons.length === 0;
  return <nav className="menu"><Logo />
    <Btn cls="hero" on={() => game.start({ mode: "arcade" })} auto><b>Arcade Shift</b><small>{best ? `Best ${money(best)}` : "60 seconds. Every fare buys more."}</small></Btn>
    <div className="menu-list"><Btn on={() => game.start({ mode: "quick" })}><b>Quick Shift</b><small>Five minutes flat</small></Btn><Btn on={() => game.go("trials")}><b>Time Trial</b><small>Six set routes, race your ghost</small></Btn><Btn on={() => game.go("school")} cls={first ? "nudge" : ""}><b>Skill School</b><small>{first ? "New here? Start with this" : `${d.lessons.length} of ${LESSONS.length} lessons done`}</small></Btn><Btn on={() => game.go("garage")}><b>Garage</b><small>{TAXIS[d.taxi].name}</small></Btn></div>
    <div className="menu-row"><Btn cls="small" on={() => game.go("records")}>Records</Btn><Btn cls="small" on={() => game.go("settings")}>Settings</Btn><Btn cls="small" on={() => game.go("credits")}>Credits</Btn></div>
  </nav>;
}

function Garage({ game, back }: P & { back: () => void }) {
  const d = game.store.data, t = TAXIS[d.taxi]; const how: Record<string, string> = { gull: "Finish 3 lessons, or deliver 3 fares", tempest: "Win any medal, or rank C or better", breaker: "" };
  return <Panel title="Garage" back={back} cls="side"><div className="taxis">{TAXI_IDS.map((id) => { const open = game.unlocked(id); return <Btn key={id} cls={`pick ${d.taxi === id ? "sel" : ""}`} disabled={!open} on={() => game.setTaxi(id, d.paint)}><b>{TAXIS[id].name}</b><small>{open ? TAXIS[id].blurb : `Locked. ${how[id]}`}</small></Btn>; })}</div>
    <dl className="bars">{Object.entries(t.bars).map(([k, v]) => <div key={k}><dt>{k === "accel" ? "Launch" : k}</dt><dd><i style={{ transform: `scaleX(${v})` }} /></dd></div>)}</dl>
    <p className="spec">{t.topKmh} km/h tuned top speed, {t.mass.toLocaleString("en-US")} kg, {t.radius} m tightest turn</p>
    <h3>Paint</h3><div className="paints">{PAINTS.map((p) => <button key={p.id} className={`paint ${d.paint === p.id ? "sel" : ""}`} aria-label={p.name} aria-pressed={d.paint === p.id} style={{ background: `linear-gradient(135deg,${p.body} 0 55%,${p.top} 55% 80%,${p.trim} 80%)` }} onClick={() => game.setTaxi(d.taxi, p.id)} />)}</div><p className="spec">{PAINTS.find((p) => p.id === d.paint)?.name}. Paint is cosmetic.</p></Panel>;
}

function Trials({ game, back }: P & { back: () => void }) {
  const d = game.store.data; return <Panel title="Time Trial" back={back}><p>Same passengers, same traffic, every time. Your best run drives alongside you as a ghost.</p><div className="cards">{TRIALS.map((t, i) => { const b = d.trials[t.id]; return <Btn key={t.id} cls="card-btn" on={() => game.start({ mode: "trial", trial: i })}><b>{t.name}</b><small>{t.blurb}</small><span className={`medal ${b?.medal ?? "none"}`}>{b ? `${mmss(b.time)} ${b.medal === "none" ? "" : b.medal}` : `${t.legs.length} fares`}</span></Btn>; })}</div></Panel>;
}
function School({ game, back }: P & { back: () => void }) {
  const d = game.store.data, next = LESSONS.findIndex((l) => !d.lessons.includes(l.id));
  return <Panel title="Skill School" back={back}><p>{next < 0 ? "Fully licensed. Replay anything you like." : "Short lessons on empty streets. They run one after another, and you can leave whenever you want."}</p><div className="cards ten">{LESSONS.map((l, i) => <Btn key={l.id} cls={`card-btn ${i === next ? "nudge" : ""}`} on={() => game.start({ mode: "school", lesson: i })}><b>{i + 1}. {l.name}</b><span className={`medal ${d.lessons.includes(l.id) ? "gold" : "none"}`}>{d.lessons.includes(l.id) ? "Passed" : i === next ? "Start here" : "Not yet"}</span></Btn>)}</div></Panel>;
}
function Records({ game, back }: P & { back: () => void }) {
  const d = game.store.data, tab = (k: string, n: string) => <div><h3>{n}</h3>{d.best[k]?.length ? <table className="rec"><thead><tr><th>#</th><th>Score</th><th>Rank</th><th>Fares</th><th>Taxi</th><th>Date</th></tr></thead><tbody>{d.best[k].slice(0, 5).map((r, i) => <tr key={i}><td>{i + 1}</td><td>{money(r.score)}{r.assisted ? " (assist)" : ""}</td><td>{r.rank}</td><td>{r.deliveries}</td><td>{TAXIS[r.taxi]?.name ?? r.taxi}</td><td>{r.date}</td></tr>)}</tbody></table> : <p>No shifts on the books yet.</p>}</div>;
  return <Panel title="Records" back={back}><div className="two">{tab("arcade", "Arcade Shift")}{tab("quick", "Quick Shift")}</div><h3>Shortcuts found: {d.shortcuts.length} of {SHORTCUT_DEFS.length}</h3><ul className="cuts">{SHORTCUT_DEFS.map((s) => <li key={s.id} className={d.shortcuts.includes(s.id) ? "got" : ""}>{d.shortcuts.includes(s.id) ? s.name : `? ${s.hint}`}</li>)}</ul><p className="spec">Records are stored on this device only. {d.totalFares} fares delivered over {d.shifts} shifts.</p></Panel>;
}
function Credits({ back }: { back: () => void }) {
  return <Panel title="Credits" back={back}><p>Galeport, its taxis, its people, every texture, sound effect and note of music were made for this game and are generated in code while it loads.</p><p>Built with Babylon.js (Apache 2.0), Rapier (Apache 2.0) and React (MIT). Set in Bungee by David Jonathan Ross and Barlow Condensed by Jeremy Tribby, both under the SIL Open Font License.</p><p>No accounts, no tracking. Your records never leave this device.</p></Panel>;
}

const Range = ({ l, v, a, b, st = 0.05, f = (x: number) => `${Math.round(x * 100)}%`, on }: { l: string; v: number; a: number; b: number; st?: number; f?: (x: number) => string; on: (v: number) => void }) => <label className="row"><span>{l}</span><input type="range" min={a} max={b} step={st} value={v} onChange={(e) => on(Number(e.target.value))} /><output>{f(v)}</output></label>;
const Check = ({ l, v, on }: { l: string; v: boolean; on: (v: boolean) => void }) => <label className="row chk"><span>{l}</span><input type="checkbox" checked={v} onChange={(e) => on(e.target.checked)} /></label>;
function SettingsScreen({ game, back }: P & { back: () => void }) {
  const s = game.settings, up = (p: Partial<Settings>): void => { Object.assign(s, p); game.applySettings(); }; const [bind, setBind] = useState<Action | null>(null);
  const rebind = (a: Action): void => { setBind(a); game.controls.capture = (code) => { setBind(null); if (code === "Escape" && a !== "pause") return; const keys = { ...s.keys }; for (const o of Object.keys(ACTION_LABEL) as Action[]) if (o !== a && game.controls.keysFor(o).includes(code)) { const left = game.controls.keysFor(o).filter((k) => k !== code); if (!left.length) { game.toast(`${keyName(code)} is already ${ACTION_LABEL[o]}. Rebind that first.`); return; } keys[o] = left; } keys[a] = [code]; up({ keys }); }; };
  useEffect(() => () => { if (game.controls) game.controls.capture = null; }, [game]);
  return <Panel title="Settings" back={back} cls="wide"><div className="set">
    <div><h3>Graphics</h3><label className="row"><span>Quality</span><select value={s.quality} onChange={(e) => up({ quality: e.target.value as Settings["quality"] })}><option value="auto">Automatic</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label><Range l="Field of view" v={s.fov} a={0.85} b={1.15} on={(fov) => up({ fov })} /><Range l="Camera shake" v={s.shake} a={0} b={1} on={(shake) => up({ shake })} /><Range l="HUD size" v={s.hudScale} a={1} b={1.5} st={0.25} on={(hudScale) => up({ hudScale })} />
      <h3>City</h3><Range l="Traffic" v={s.traffic} a={0.4} b={1.4} st={0.1} on={(traffic) => up({ traffic })} /><Range l="Crowds" v={s.crowd} a={0} b={1.3} st={0.1} on={(crowd) => up({ crowd })} /><p className="spec">Applies from your next shift. Time Trials always use set traffic; scores below 100% are marked as assisted.</p>
      <h3>Accessibility</h3><Check l="Passenger subtitles" v={s.subtitles} on={(subtitles) => up({ subtitles })} /><Check l="High-contrast colours" v={s.colorblind} on={(colorblind) => up({ colorblind })} /><Check l="Reduced motion" v={s.reducedMotion} on={(reducedMotion) => up({ reducedMotion })} /><Check l="Reduce flashes" v={s.photosafe} on={(photosafe) => up({ photosafe })} /><Check l="Easy drift (marks scores as assisted)" v={s.easyDrift} on={(easyDrift) => up({ easyDrift })} /><Check l="Arrow points straight at the destination" v={s.directArrow} on={(directArrow) => up({ directArrow })} /></div>
    <div><h3>Sound</h3><Range l="Master" v={s.master} a={0} b={1} on={(master) => up({ master })} /><Range l="Music" v={s.music} a={0} b={1} on={(music) => up({ music })} /><Range l="Effects" v={s.sfx} a={0} b={1} on={(sfx) => up({ sfx })} /><Range l="Voices" v={s.voice} a={0} b={1} on={(voice) => up({ voice })} />
      <h3>Driving</h3><Range l="Steering sensitivity" v={s.sensitivity} a={0.6} b={1.4} on={(sensitivity) => up({ sensitivity })} /><Range l="Keyboard smoothing" v={s.smoothing} a={0} b={1} on={(smoothing) => up({ smoothing })} /><Range l="Gamepad dead zone" v={s.deadzone} a={0} b={0.3} st={0.02} on={(deadzone) => up({ deadzone })} /><Check l="Gamepad vibration" v={s.vibration} on={(vibration) => up({ vibration })} /></div>
    <div><h3>Keys</h3><div className="keys">{(Object.keys(ACTION_LABEL) as Action[]).map((a) => <div key={a} className="row"><span>{ACTION_LABEL[a]}</span><button className="key" onClick={() => rebind(a)}>{bind === a ? "Press a key" : game.controls.keysFor(a).map(keyName).join(" / ")}</button></div>)}</div><Btn cls="small" on={() => game.resetSettings()}>Reset all settings</Btn></div>
  </div></Panel>;
}

function Pause({ game }: P) {
  const k = (a: Action): string => keyName(game.controls.keysFor(a)[0]), school = game.sim?.mode.id === "school";
  return <div className="shade"><section className="pause" aria-label="Paused"><h2>Paused</h2><Btn cls="hero" on={() => game.resume()} auto><b>Resume</b></Btn><Btn on={() => game.restart()}><b>Restart</b></Btn><Btn on={() => game.go("settings")}><b>Settings</b></Btn><Btn on={() => game.quit()}><b>{school ? "Leave school" : "Abandon shift"}</b></Btn></section>
    <aside className="howto"><h3>Moves</h3><dl><dt>Surge Start</dt><dd>From a stop, release {k("brake")} then press {k("throttle")} at once</dd><dt>Snap Drift</dt><dd>Above 35 km/h, steer hard and tap {k("hand")}</dd><dt>Grip Turn</dt><dd>In a drift, tap {k("brake")} then {k("throttle")}</dd><dt>Tailwind</dt><dd>Hold {k("boost")} once the meter passes the notch</dd><dt>Pulse</dt><dd>Mix up your stunts to climb to ×{TIERS[3]}. Crashes knock it down</dd><dt>Stuck?</dt><dd>Hold {k("reset")}</dd></dl></aside></div>;
}
function CityMap({ game }: P) {
  const ref = useRef<HTMLCanvasElement>(null); useEffect(() => { if (ref.current && game.sim) new MapPainter(game.city).full(ref.current, game.sim); }, [game]); const n = game.sim?.discovered.size ?? 0;
  return <div className="shade map"><canvas ref={ref} aria-label="Map of Galeport" /><footer><b>Galeport</b><span>Shift paused. {n} of {SHORTCUT_DEFS.length} shortcuts charted (dashed teal)</span><Btn cls="small" on={() => game.resume()} auto>Close map</Btn></footer></div>;
}
function ResultsScreen({ game }: P) {
  const { results, place, newBest, unlocked } = game.state, r = results!, trial = r.mode === "trial", won = r.medal && r.medal !== "none";
  const rows: [string, string][] = [["Fares", money(r.fares)], ["Style tips", money(r.tips)], ["Best chain", `${money(r.bestChain)} at ×${TIERS[r.bestTier]}`], ["Deliveries", r.failed ? `${r.deliveries}, ${r.failed} walked out` : String(r.deliveries)], ["Route efficiency", r.deliveries ? `${Math.round(r.efficiency * 100)}%` : "No trips"], ["Collisions", String(r.collisions)], ["Shortcuts", r.discovered.length ? `${r.shortcuts}, ${r.discovered.length} new` : String(r.shortcuts)], [trial ? "Par" : "Time earned", trial ? mmss(r.par ?? 0) : `+${Math.round(r.timeBonus)}s`]];
  return <section className="results" aria-label="Results"><div className={`rank r-${trial ? (won ? r.medal : "none") : r.rank}`}><small>{trial ? "Medal" : "Rank"}</small><b>{trial ? (won ? r.medal : "None") : r.rank}</b></div>
    <h2>{trial ? TRIALS[r.trial ?? 0].name : r.mode === "quick" ? "Quick Shift" : "Shift complete"}</h2><div className="total">{trial ? mmss(r.seconds) : money(r.score)}</div>{newBest && <p className="best">{trial ? "New best time. Ghost saved." : "New personal best"}</p>}{!newBest && place > 0 && <p className="best">Number {place} on your board</p>}{trial && r.failed > 0 && <p className="best bad">A passenger walked out, so this run doesn't count.</p>}
    <table>{<tbody>{rows.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody>}</table>{unlocked.map((u) => <p className="unlock" key={u}>{TAXIS[u as "gull"].name} unlocked in the Garage</p>)}
    <div className="menu-row"><Btn cls="hero" on={() => game.restart()} auto><b>Go again</b></Btn><Btn on={() => game.quit()}><b>Main menu</b></Btn></div></section>;
}
