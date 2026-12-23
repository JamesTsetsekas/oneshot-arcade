import type { FighterSpawn } from '../combat/fighters';
import type { P2 } from '../core/math';
import type { VehicleId } from '../vehicles/specs';

/** Versioned, data-only mission graph. Nodes may request systems; they never touch vehicle, police or combat internals. */
export const MISSION_SCHEMA = 1;
export interface Line { who: string; text: string; dur?: number }
interface Base { next?: string }
export type MissionNode = Base & (
  | { t: 'say'; lines: Line[]; wait?: boolean }
  | { t: 'goto'; at: P2; r: number; text: string; onFoot?: boolean; car?: string; stop?: boolean; optional?: string; limit?: number; why?: string }
  | { t: 'interact'; at: P2; prompt: string; hold: number; text: string; lock?: boolean; carry?: string; r?: number; limit?: number; why?: string }
  | { t: 'collect'; items: { at: P2; prompt: string; hold: number }[]; need: number; text: string }
  | { t: 'choice'; prompt: string; options: { label: string; hint: string; next: string; cost?: number }[] }
  | { t: 'spawn'; group: string; units: Omit<FighterSpawn, 'group'>[]; passIf?: string }
  | { t: 'car'; id: string; model: VehicleId; paint: number; at: P2; yaw: number; rival?: boolean; route?: P2[]; chase?: boolean; crew?: number; marker?: boolean; speed?: number }
  | { t: 'person'; id: string; look: string; at: P2; yaw: number }
  | { t: 'enter'; car: string; text: string }
  | { t: 'stopCar'; car: string; text: string }
  | { t: 'evade'; text: string }
  | { t: 'survive'; sec: number; text: string; waves: { at: number; units: Omit<FighterSpawn, 'group'>[] }[] }
  | { t: 'checkpoint'; at: P2; yaw: number; setup: string[]; label: string }
  | { t: 'flag'; set: string }
  | { t: 'if'; flag: string; yes: string; no: string }
  | { t: 'alert'; tier: number }
  | { t: 'gates'; pts: P2[]; laps: number; text: string }
  | { t: 'search'; at: P2; r: number; car: string; text: string }
  | { t: 'end' });
export interface OptionalGoal { id: string; label: string; test: { kind: 'time'; max: number } | { kind: 'civ' } | { kind: 'flag'; flag: string } | { kind: 'noflag'; flag: string } | { kind: 'cargo'; min: number } }
export interface MissionDef {
  id: string; version: number; name: string; brief: string; contact?: string; kind: 'story' | 'activity'; after?: string; trust: number; reward: number; par: number; start: string;
  nodes: Record<string, MissionNode>; optional: OptionalGoal[]; cargoCar?: string; cargoMin?: number; area?: { x: number; z: number; hw: number; hd: number }; fragile?: boolean; quiet?: boolean; rain?: boolean; unlock?: string; medal?: boolean;
}
