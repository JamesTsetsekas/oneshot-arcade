import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Runtime } from '../app/runtime';
import type { GameSession } from '../session/game';

export const RtCtx = createContext<Runtime>(null as unknown as Runtime);
export const useRt = () => { const rt = useContext(RtCtx); useSyncExternalStore(rt.subscribe, rt.snapshot); return rt; };
export const useGame = (): GameSession => useRt().session!;
/** Per-frame reads that bypass React: the callback writes straight to refs. */
export function useFrame(f: (dt: number) => void) { const rt = useContext(RtCtx), r = useRef(f); r.current = f; useEffect(() => rt.onFrame((d) => r.current(d)), [rt]); }

interface TipState { node: ReactNode; el: Element; r: DOMRect; side?: boolean }
let setTipG: (t: TipState | null) => void = () => {};
export const hideTip = () => setTipG(null);
/** Spread onto any element to give it a tooltip; content is built lazily. */
export const tip = (node: () => ReactNode, side = false) => ({ onPointerEnter: (e: React.PointerEvent) => setTipG({ node: node(), el: e.currentTarget, r: e.currentTarget.getBoundingClientRect(), side }), onPointerLeave: () => setTipG(null), onFocus: (e: React.FocusEvent) => setTipG({ node: node(), el: e.currentTarget, r: e.currentTarget.getBoundingClientRect(), side }), onBlur: () => setTipG(null) });
export function TipLayer() {
  const [t, set] = useState<TipState | null>(null), ref = useRef<HTMLDivElement>(null); setTipG = set; useRt(); useEffect(() => { if (t && !t.el.isConnected) set(null); });
  useLayoutEffect(() => { const el = ref.current; if (!el || !t) return; const b = el.getBoundingClientRect(), g = 10; let x: number, y: number; if (t.side) { x = t.r.left - b.width - g; if (x < 8) x = t.r.right + g; y = t.r.top; } else { x = t.r.left + t.r.width / 2 - b.width / 2; y = t.r.top - b.height - g; if (y < 8) y = t.r.bottom + g; } x = Math.max(8, Math.min(innerWidth - b.width - 8, x)); y = Math.max(8, Math.min(innerHeight - b.height - 8, y)); el.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; el.style.visibility = 'visible'; });
  return t && t.el.isConnected ? <div ref={ref} className="tip" style={{ visibility: 'hidden' }} role="tooltip">{t.node}</div> : null;
}
export function Panel({ title, sub, onClose, className = '', children }: { title: string; sub?: ReactNode; onClose?: () => void; className?: string; children: ReactNode }) {
  return <section className={`panel ${className}`} role="dialog" aria-label={title}><header><h2>{title}</h2>{sub ? <span className="sub">{sub}</span> : null}{onClose ? <button className="x" aria-label="Close" onClick={() => { hideTip(); onClose(); }}>✕</button> : null}</header><div className="body">{children}</div></section>;
}
export function Btn({ children, onClick, disabled, kind = '', title }: { children: ReactNode; onClick: () => void; disabled?: boolean; kind?: string; title?: string }) { const rt = useContext(RtCtx); return <button className={`btn ${kind}`} disabled={disabled} title={title} onClick={() => { rt.audio.unlock(); rt.audio.ui('click'); onClick(); }}>{children}</button>; }
export const fmtTime = (ms: number) => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`; };
export const Gold = ({ n }: { n: number }) => <span className="gold">{n.toLocaleString('en-US')}</span>;
export const Dust = ({ n }: { n: number }) => <span className="dust">{n.toLocaleString('en-US')}</span>;
