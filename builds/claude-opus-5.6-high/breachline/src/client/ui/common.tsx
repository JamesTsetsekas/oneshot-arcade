import { useEffect, useRef, type ReactNode } from 'react';
import { EQUIPMENT, PERKS, SUPPORTS, type EquipId, type PerkId, type SupportId } from '../../shared/content/loadout';
import { ATTACHMENTS, WEAPONS, type AttachmentId, type WeaponId } from '../../shared/content/weapons';
import type { Audio } from '../audio/audio';

let audio: Audio | null = null; export const setUiAudio = (a: Audio) => { audio = a; };
export const sfx = (n: 'hover' | 'click' | 'back' | 'confirm' | 'denied' | 'level') => audio?.play(n, { bus: 'ui' });
export const itemName = (id: string) => (id in WEAPONS ? WEAPONS[id as WeaponId].name : id in ATTACHMENTS ? ATTACHMENTS[id as AttachmentId].name : id in PERKS ? PERKS[id as PerkId].name : id in EQUIPMENT ? EQUIPMENT[id as EquipId].name : id in SUPPORTS ? SUPPORTS[id as SupportId].name : id);
export const itemKind = (id: string) => (id in WEAPONS ? (WEAPONS[id as WeaponId].slot ? 'Sidearm' : 'Primary weapon') : id in ATTACHMENTS ? 'Attachment' : id in PERKS ? 'Perk' : id in EQUIPMENT ? 'Equipment' : 'Support action');
export const pct = (a: number, b: number) => (b ? `${Math.round((Math.min(a, b) / b) * 100)}%` : '–');

export function Btn({ onClick, children, kind = '', disabled, title, on, sound = 'click', auto }: { onClick: () => void; children: ReactNode; kind?: string; disabled?: boolean; title?: string; on?: boolean; sound?: 'click' | 'back' | 'confirm'; auto?: boolean }) {
  const r = useRef<HTMLButtonElement>(null); useEffect(() => { if (auto) r.current?.focus({ preventScroll: true }); }, [auto]);
  return <button ref={r} type="button" className={`btn ${kind}${on ? ' on' : ''}`} aria-pressed={on} disabled={disabled} title={title} onMouseEnter={() => sfx('hover')} onClick={() => { sfx(sound); onClick(); }}>{children}</button>;
}
export function Page({ title, onBack, children, wide, extra }: { title: string; onBack: () => void; children: ReactNode; wide?: boolean; extra?: ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) { sfx('back'); onBack(); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onBack]);
  return <section className={`page ${title.toLowerCase()}${wide ? ' wide' : ''}`} aria-label={title}><header><Btn kind="back" sound="back" onClick={onBack}>Back</Btn><h1>{title}</h1>{extra}</header><div className="body">{children}</div></section>;
}
export function Slider({ label, value, min, max, step, onChange, fmt, hint }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; fmt?: (v: number) => string; hint?: string }) {
  return <label className="row"><span>{label}{hint && <small>{hint}</small>}</span><span className="ctl"><input type="range" min={min} max={max} step={step} value={value} style={{ ['--p' as string]: `${((value - min) / (max - min)) * 100}%` }} onChange={(e) => onChange(Number(e.target.value))} /><output>{fmt ? fmt(value) : value}</output></span></label>;
}
export function Toggle({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return <label className="row"><span>{label}{hint && <small>{hint}</small>}</span><span className="ctl"><input type="checkbox" role="switch" checked={value} onChange={(e) => { sfx('click'); onChange(e.target.checked); }} /></span></label>;
}
export function Choice<T extends string | number>({ label, value, options, onChange, hint }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; hint?: string }) {
  return <div className="row" role="radiogroup" aria-label={label}><span>{label}{hint && <small>{hint}</small>}</span><span className="ctl seg">{options.map(([v, t]) => <button type="button" key={v} role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onMouseEnter={() => sfx('hover')} onClick={() => { sfx('click'); onChange(v); }}>{t}</button>)}</span></div>;
}
export function Dialog({ title, children, actions }: { title: string; children: ReactNode; actions: ReactNode }) {
  const r = useRef<HTMLDivElement>(null); useEffect(() => { const el = r.current!; (el.querySelector('button') as HTMLButtonElement | null)?.focus(); const k = (e: KeyboardEvent) => { if (e.key !== 'Tab') return; const f = [...el.querySelectorAll<HTMLElement>('button,input,a[href]')]; if (!f.length) return; const i = f.indexOf(document.activeElement as HTMLElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]!.focus(); }; el.addEventListener('keydown', k); return () => el.removeEventListener('keydown', k); }, []);
  return <div className="veil"><div ref={r} className="dialog" role="alertdialog" aria-modal="true" aria-label={title}><h2>{title}</h2><div className="txt">{children}</div><div className="acts">{actions}</div></div></div>;
}
