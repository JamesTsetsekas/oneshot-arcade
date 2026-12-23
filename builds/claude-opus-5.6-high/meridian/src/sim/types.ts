import type { V3 } from '../core/math';
import type { Material } from '../world/world';

export type Tone = 'info' | 'good' | 'warn' | 'bad' | 'story';
export type CrimeType = 'theft' | 'assault' | 'display' | 'gunfire' | 'trespass' | 'property' | 'collision' | 'attackOfficer';
export type DisturbType = 'gunfire' | 'crash' | 'fight' | 'horn' | 'siren' | 'smoke' | 'chirp' | 'reckless';
export type AlertState = 'Unnoticed' | 'Witness Reporting' | 'Identified' | 'Pursuit' | 'Search' | 'Cooling';

/** Everything presentation (audio, VFX, HUD) needs to know about. The simulation never imports presentation. */
export interface SimEvents {
  shot: { from: V3; to: V3; weapon: string; by: number; hit: boolean };
  impact: { p: V3; n: V3; mat: Material | 'flesh'; };
  hurt: { id: number; amount: number; fromX: number; fromZ: number };
  melee: { x: number; y: number; z: number; hit: boolean };
  crash: { x: number; y: number; z: number; power: number; id: number };
  footstep: { x: number; y: number; z: number; surf: number; run: boolean; player: boolean };
  splash: { x: number; z: number; big: boolean };
  horn: { x: number; z: number; id: number };
  say: { who: string; text: string; dur: number; x?: number; z?: number; bark?: boolean };
  toast: { title: string; text?: string; tone: Tone };
  banner: { title: string; sub: string; tone: Tone; dur: number };
  money: { delta: number; total: number; why: string };
  trust: { level: number };
  alert: { tier: number; state: AlertState; prevTier: number };
  dispatch: { text: string };
  objective: { text: string };
  mission: { id: string; name: string; phase: 'start' | 'complete' | 'fail' | 'abandon' | 'checkpoint'; reason?: string; grade?: string; reward?: number; stats?: [string, string][]; next?: string };
  shop: { id: string };
  reload: { x: number; z: number; stage: 'start' | 'end' };
  dryFire: Record<string, never>;
  pickup: { what: string };
  door: { x: number; z: number; open: boolean };
  throwable: { kind: string; x: number; y: number; z: number };
  smoke: { x: number; y: number; z: number };
  stun: { x: number; y: number; z: number };
  wasted: { kind: 'downed' | 'arrested'; fee: number };
  respawn: Record<string, never>;
  vehicle: { id: number; entered: boolean; name: string; stolen: boolean };
  save: { reason: string };
  ui: { kind: 'choice' | 'lock' | 'close' };
  phase: { rain: number };
}

export interface PlayerInput {
  mx: number; mz: number; camYaw: number; camPitch: number;
  sprint: boolean; crouch: boolean; jump: boolean; interact: boolean; interactHeld: boolean; vehicle: boolean;
  fire: boolean; firePressed: boolean; aim: boolean; reload: boolean; melee: boolean; throwPressed: boolean; holster: boolean;
  throttle: number; brake: number; steer: number; hand: boolean; horn: boolean; resetHeld: boolean;
  /** World-space point under the crosshair, supplied by the camera; headless callers may leave it null. */
  aimPoint: V3 | null;
}
export const emptyInput = (): PlayerInput => ({
  mx: 0, mz: 0, camYaw: 0, camPitch: 0, sprint: false, crouch: false, jump: false, interact: false, interactHeld: false, vehicle: false, fire: false, firePressed: false, aim: false,
  reload: false, melee: false, throwPressed: false, holster: false, throttle: 0, brake: 0, steer: 0, hand: false, horn: false, resetHeld: false, aimPoint: null,
});
