import { useEffect, useState } from 'react';
import type { Game } from '../client/game';
import { ECONOMY } from '../content/rules';
import { GEAR, isUtility, isWeapon, itemName, UTILITY, UTILITY_IDS, WEAPONS, WEAPON_IDS, type ItemId, type WeaponId } from '../content/weapons';
import type { SelfState } from '../protocol/types';
import { buyError, priceFor } from '../sim/economy';
import type { Player } from '../sim/player';
import { keyLabel } from '../client/settings';
import { icon } from './icons';
import { useUi } from './store';

const byCls = (...c: string[]) => WEAPON_IDS.filter((w) => c.includes(WEAPONS[w].cls));
const CATS: { name: string; items: ItemId[] }[] = [
  { name: 'Sidearms', items: byCls('sidearm') }, { name: 'SMGs', items: byCls('smg') }, { name: 'Rifles', items: byCls('rifle') }, { name: 'Precision', items: byCls('precision') }, { name: 'Heavy', items: byCls('heavy') }, { name: 'Gear', items: ['vest', 'helmet', 'kit'] }, { name: 'Utility', items: UTILITY_IDS },
];
const asPlayer = (s: SelfState) => ({ money: s.money, arms: s.arms, armor: s.armor, helmet: s.helmet, kit: s.kit }) as unknown as Player;
const owned = (s: SelfState, i: ItemId) => (isWeapon(i) ? s.arms.primary?.id === i || s.arms.sidearm?.id === i : isUtility(i) ? s.arms.util.includes(i) : i === 'kit' ? s.kit : i === 'helmet' ? s.helmet && s.armor > 0 : s.armor > 0 && !s.helmet);

/** Spend in priority order: armour, best affordable rifle, then utility. */
export function autoBuy(g: Game, s: SelfState, attack: boolean) {
  let m = s.money; const p = asPlayer(s); const get = (i: ItemId) => { const c = priceFor(p, i); if (c > m || buyError(p, i, attack ? 'attack' : 'defend')) return false; m -= c; g.buy(i); return true; };
  if (!s.arms.primary) for (const [w, need] of [['aster', 3650], ['krait', 3550], ['lumen', 3000], ['vectora', 2350], ['kite', 1900]] as [WeaponId, number][]) if (m >= need && get(w)) break;
  if (!get('helmet')) get('vest'); for (const u of ['veil', 'flash', 'frag'] as const) get(u); if (!attack) get('kit');
}
const Stat = ({ n, v, max }: { n: string; v: number; max: number }) => <div className="stat"><span>{n}</span><i><b style={{ width: Math.min(100, (v / max) * 100) + '%' }} /></i></div>;
export function ItemDetail({ id }: { id: ItemId }) {
  if (isWeapon(id)) { const w = WEAPONS[id]; return <><p>{w.blurb}</p><Stat n="Damage" v={w.damage * w.pellets} max={125} /><Stat n="Armor pierce" v={w.armorPen} max={1} /><Stat n="Fire rate" v={w.burst > 1 ? 560 : w.rpm} max={980} /><Stat n="Accuracy" v={1 / (0.3 + w.spread)} max={3} /><Stat n="Mobility" v={w.speed - 3.8} max={1.6} /><Stat n="Penetration" v={w.penetration} max={0.8} /><small>{w.mag} rounds · {w.reload.toFixed(1)} s reload · ${w.reward} per elimination</small></>; }
  if (isUtility(id)) return <><p>{UTILITY[id].blurb}</p><small>Carry limit {UTILITY[id].cap}</small></>;
  return <p>{GEAR[id].blurb}</p>;
}

export function BuyMenu({ game }: { game: () => Game }) {
  const u = useUi(), s = u.self; const [cat, setCat] = useState(-1); const [hov, setHov] = useState<ItemId>('aster'); const attack = u.team === 'attack', t = Math.ceil(u.round?.time ?? 0);
  useEffect(() => { const k = (e: KeyboardEvent) => { const m = /^(?:Digit|Numpad)(\d)$/.exec(e.code); if (m) { e.preventDefault(); const n = +m[1] - 1; if (cat < 0) { if (CATS[n]) setCat(n); } else { const i = CATS[cat].items[n]; if (i) { setHov(i); game().buy(i); setCat(-1); } } } if (e.code === 'Backspace') setCat(-1); if (e.code === 'KeyR' && u.self) autoBuy(game(), u.self, attack); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [cat, u.self, attack, game]);
  if (!s) return null; const p = asPlayer(s), practice = u.practice, mates = u.roster.filter((r) => r.team === u.team && r.id !== u.myId); const floor = Math.min(ECONOMY.cap, s.money + (attack ? ECONOMY.lossBase * ECONOMY.passiveLossFactor : ECONOMY.lossBase));
  return <div className="buy" onContextMenu={(e) => e.preventDefault()}>
    <header><h2>{practice ? 'Armory' : 'Buy phase'}</h2>{!practice && <div className="btime"><b>{t}</b><span>seconds left</span></div>}<div className="bmoney">${s.money.toLocaleString('en-US')}<span>{practice ? 'free in practice' : `at least $${floor.toLocaleString('en-US')} next round if you lose`}</span></div></header>
    <div className="cats">{CATS.map((c, ci) => <section key={c.name} className={cat === ci ? 'on' : cat >= 0 ? 'off' : ''}><h3><kbd>{ci + 1}</kbd>{c.name}</h3>{c.items.map((i, k) => { const err = buyError(p, i, u.team), have = owned(s, i), can = s.refunds.includes(i); return <div key={i} className={`it ${isUtility(i) ? 'ut' : ''} ${err && !have ? 'no' : ''} ${have ? 'have' : ''} ${hov === i ? 'hov' : ''}`} onMouseEnter={() => { setHov(i); }}><button onClick={() => game().buy(i)} aria-label={`Buy ${itemName(i)}, $${priceFor(p, i)}`} disabled={!!err}>{(isWeapon(i) || isUtility(i)) ? <img src={icon(i)} alt="" /> : <span className={'gi ' + i} />}<b>{itemName(i)}</b><em>${priceFor(p, i)}</em>{cat === ci && <kbd>{k + 1}</kbd>}{isUtility(i) && s.arms.util.filter((q) => q === i).length > 0 && <u>×{s.arms.util.filter((q) => q === i).length}</u>}</button>{can && <button className="ref" onClick={() => game().buy(i, true)} title="Refund">Refund</button>}{err && !have && hov === i && <span className="err">{err}</span>}</div>; })}</section>)}</div>
    <footer><div className="detail"><h4>{itemName(hov)}</h4><ItemDetail id={hov} /></div>
      {!practice && <div className="mates"><h4>Your team</h4>{mates.map((r) => <div key={r.id}><b>{r.name}</b><span className="mm">${r.money.toLocaleString('en-US')}</span>{r.prim ? <img src={icon(r.prim, 'flat')} alt={itemName(r.prim)} /> : r.side ? <img src={icon(r.side, 'flat')} alt={itemName(r.side)} /> : <i />}<span className="ma">{r.armor > 0 ? 'Armor' : ''}</span><span className="mu">{r.util.map((q, i) => <img key={i} src={icon(q, 'flat')} alt={UTILITY[q].name} />)}</span></div>)}</div>}
      <div className="acts"><button onClick={() => autoBuy(game(), s, attack)}><kbd>R</kbd>Auto-buy</button>{!practice && <button onClick={() => game().request({ t: 'radio', order: 'drop' })}>Ask for a rifle</button>}{!practice && <button onClick={() => { game().request({ t: 'skipBuy' }); game().closeBuy(); }}>Start round</button>}<button className="pri" onClick={() => game().closeBuy()}><kbd>{keyLabel(u.settings.keys.buy)}</kbd>Close</button></div></footer>
  </div>;
}
