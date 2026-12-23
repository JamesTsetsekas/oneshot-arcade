import { useState } from 'react';
import type { MatchResult, RoundLog } from '../protocol/types';
import { itemName, type WeaponId } from '../content/weapons';

const WHY: Record<RoundLog['reason'], string> = { elimination: 'Elimination', time: 'Time expired', disarm: 'Cipher disarmed', detonation: 'Cipher detonated' };
const GLYPH: Record<RoundLog['reason'], string> = { elimination: '✕', time: '◷', disarm: '◇', detonation: '✹' };
const money = (n: number) => '$' + n.toLocaleString('en-US');

function Timeline({ r, sel, pick }: { r: MatchResult; sel: number; pick: (i: number) => void }) {
  return <div className="tline" role="list" aria-label="Round timeline">{r.rounds.map((x, i) => { const me = x.squad === r.you; return <button role="listitem" key={i} className={`tr ${me ? 'me' : 'them'} ${sel === i ? 'on' : ''} ${i > 0 && x.winner && sideOf(r, i) !== sideOf(r, i - 1) ? 'half' : ''}`} onMouseEnter={() => pick(i)} onFocus={() => pick(i)} onClick={() => pick(i)} aria-label={`Round ${x.round}, ${me ? 'won' : 'lost'}, ${WHY[x.reason]}`}><i>{me ? GLYPH[x.reason] : ''}</i><b>{x.round}</b><i>{me ? '' : GLYPH[x.reason]}</i></button>; })}</div>;
}
const sideOf = (r: MatchResult, i: number) => { const x = r.rounds[i]; return x.squad === r.you ? x.winner : x.winner === 'attack' ? 'defend' : 'attack'; };

/** Equipment value per round for both squads. One axis, crosshair shared with the timeline above it. */
function Economy({ r, sel, pick }: { r: MatchResult; sel: number; pick: (i: number) => void }) {
  const W = 760, H = 190, L = 52, R = 96, T = 14, B = 26, n = r.rounds.length, you = r.you, them = (1 - you) as 0 | 1; const max = Math.max(10000, Math.ceil(Math.max(...r.rounds.flatMap((x) => x.equip)) / 10000) * 10000); const X = (i: number) => L + (n < 2 ? 0 : (i / (n - 1)) * (W - L - R)), Y = (v: number) => T + (1 - v / max) * (H - T - B); const path = (s: 0 | 1) => r.rounds.map((x, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(x.equip[s]).toFixed(1)}`).join(''); const s = r.rounds[sel], a = Y(r.rounds[n - 1].equip[you]), b0 = Y(r.rounds[n - 1].equip[them]), b = Math.abs(a - b0) < 15 ? (b0 >= a ? a + 15 : a - 15) : b0;
  return <svg className="eco" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Team equipment value by round" onMouseMove={(e) => { const q = e.currentTarget.getBoundingClientRect(); const i = Math.round((((e.clientX - q.left) / q.width) * W - L) / ((W - L - R) / Math.max(1, n - 1))); pick(Math.max(0, Math.min(n - 1, i))); }}>
    {[0, 0.5, 1].map((k) => <g key={k}><line x1={L} x2={W - R} y1={Y(max * k)} y2={Y(max * k)} className="grid" /><text x={L - 8} y={Y(max * k) + 4} textAnchor="end">{money(max * k / 1000) + 'k'}</text></g>)}
    {r.rounds.map((x, i) => (i % (n > 12 ? 2 : 1) === 0 ? <text key={i} x={X(i)} y={H - 6} textAnchor="middle">{x.round}</text> : null))}
    <line x1={X(sel)} x2={X(sel)} y1={T} y2={H - B} className="hair" /><path d={path(them)} className="l them" /><path d={path(you)} className="l you" />
    <circle cx={X(sel)} cy={Y(s.equip[them])} r="5" className="d them" /><circle cx={X(sel)} cy={Y(s.equip[you])} r="5" className="d you" /><text className="lab" x={W - R + 10} y={a + 4}>Your team</text><text className="lab" x={W - R + 10} y={b + 4}>Opponents</text>
  </svg>;
}

export function ResultView({ r }: { r: MatchResult }) {
  const [sel, setSel] = useState(r.rounds.length - 1); const [tab, setTab] = useState<'stats' | 'rounds'>('stats'); const x = r.rounds[Math.min(sel, r.rounds.length - 1)]; const you = r.you, them = (1 - you) as 0 | 1; const name = (id: number) => r.roster.find((q) => q.id === id)?.name ?? '?';
  return <div className="result">
    <div className="rgrid"><section><h3>Rounds</h3><Timeline r={r} sel={sel} pick={setSel} /><h3>Equipment value</h3><Economy r={r} sel={sel} pick={setSel} /></section>
      <aside className="rdet"><h4>Round {x.round}</h4><p className={x.squad === you ? 'good' : 'bad'}>{x.squad === you ? 'Won' : 'Lost'} on {sideOf(r, sel) === 'attack' ? 'Intrusion' : 'Custodian'}</p><dl><dt>Outcome</dt><dd>{WHY[x.reason]}{x.vault ? ` · vault ${x.vault}` : ''}</dd><dt>Survivors</dt><dd>{x.alive[you]} – {x.alive[them]}</dd><dt>Your equipment</dt><dd>{money(x.equip[you])}</dd><dt>Their equipment</dt><dd>{money(x.equip[them])}</dd>{x.first && <><dt>First pick</dt><dd>{name(x.first.killer)} on {name(x.first.victim)}</dd></>}<dt>Round MVP</dt><dd>{name(x.mvp)}</dd></dl></aside></div>
    <div className="seg"><button className={tab === 'stats' ? 'on' : ''} onClick={() => setTab('stats')}>Players</button><button className={tab === 'rounds' ? 'on' : ''} onClick={() => setTab('rounds')}>Round table</button></div>
    {tab === 'stats' ? <div className="stats">{([you, them] as const).map((s) => <table key={s} className={s === you ? 'you' : 'them'}><thead><tr><th>{s === you ? 'Your team' : 'Opponents'}</th><th title="Eliminations">K</th><th title="Deaths">D</th><th title="Assists">A</th><th title="Average damage per round">ADR</th><th title="Headshot eliminations">HS%</th><th title="First eliminations">First</th><th title="Trade eliminations">Trade</th><th title="Utility damage">Util</th><th title="Arms and disarms">Obj</th></tr></thead><tbody>{r.roster.filter((q) => q.squad === s).sort((a, b) => b.k - a.k || b.dmg - a.dmg).map((q) => <tr key={q.id} className={q.bot ? '' : 'self'}><td>{q.name}</td><td>{q.k}</td><td>{q.d}</td><td>{q.a}</td><td>{Math.round(q.dmg / Math.max(1, r.rounds.length))}</td><td>{q.k ? Math.round((q.hs / q.k) * 100) : 0}</td><td>{q.first}</td><td>{q.trades}</td><td>{Math.round(q.udmg)}</td><td>{q.plants + q.defuses}</td></tr>)}</tbody></table>)}</div>
      : <table className="rounds"><thead><tr><th>Round</th><th>Result</th><th>Outcome</th><th>Your side</th><th>Your equipment</th><th>Their equipment</th><th>Survivors</th><th>MVP</th></tr></thead><tbody>{r.rounds.map((q, i) => <tr key={i}><td>{q.round}</td><td className={q.squad === you ? 'good' : 'bad'}>{q.squad === you ? 'Won' : 'Lost'}</td><td>{WHY[q.reason]}</td><td>{sideOf(r, i) === 'attack' ? 'Intrusion' : 'Custodian'}</td><td>{money(q.equip[you])}</td><td>{money(q.equip[them])}</td><td>{q.alive[you]} – {q.alive[them]}</td><td>{name(q.mvp)}</td></tr>)}</tbody></table>}
  </div>;
}
export const outcome = (r: MatchResult) => (r.winnerSquad === r.you ? 'Victory' : r.winnerSquad === -1 ? 'Draw' : 'Defeat');
export const weaponLabel = (w: WeaponId) => itemName(w);
