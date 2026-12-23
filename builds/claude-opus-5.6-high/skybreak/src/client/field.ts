import { lerp, saturate } from '../shared/math';
import type { StormView } from '../shared/protocol';

/** Client-side evaluation of the server's storm parameters. */
export function circleAt(s: StormView, t: number): { x: number; z: number; r: number; active: boolean; moving: boolean; left: number } {
  const k = saturate((t - s.t1) / Math.max(0.01, s.t2 - s.t1)), moving = t >= s.t1;
  return { x: lerp(s.ax, s.bx, k), z: lerp(s.az, s.bz, k), r: lerp(s.ar, s.br, k), active: s.active || moving, moving, left: Math.max(0, (moving ? s.t2 : s.t1) - t) };
}
