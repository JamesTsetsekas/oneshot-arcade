import type { Surface } from "../world/city";

export type StyleCategory = "near" | "needle" | "drift" | "air" | "oncoming" | "shortcut" | "clean" | "stop" | "surge" | "grip";
export type Grade = "Blazing" | "Fast" | "Close" | "Late" | "Failed";
export type FareClass = "short" | "medium" | "long" | "special";

/** Typed events are the only channel from physics/gameplay to scoring, UI and audio. */
export type GameEvent =
  | { t: "collision"; impact: number; hard: boolean; with: "traffic" | "solid" | "prop"; x: number; y: number; z: number }
  | { t: "propHit"; index: number; speed: number; dx: number; dz: number }
  | { t: "nearMiss"; id: number; gap: number; speed: number }
  | { t: "driftStart" } | { t: "driftEnd"; clean: boolean; seconds: number; metres: number; angle: number }
  | { t: "takeoff" } | { t: "land"; air: number; align: number; impact: number; metres: number }
  | { t: "surge" } | { t: "gripTurn" } | { t: "boostStart" } | { t: "boostEnd" }
  | { t: "shortcut"; index: number; first: boolean }
  | { t: "style"; cat: StyleCategory; label: string; points: number; mult: number }
  | { t: "pulse"; tier: number; up: boolean } | { t: "chainLost"; why: "crash" | "bump" | "decay" }
  | { t: "pickup"; id: number; clean: boolean; seconds: number } | { t: "boarded" }
  | { t: "delivered"; grade: Grade; fare: number; base: number; time: number; tips: number; accuracy: number; discovery: number; seconds: number; cls: FareClass }
  | { t: "fareFailed"; id: number }
  | { t: "bark"; who: string; text: string; mood: "happy" | "angry" | "worried" | "neutral"; voice: number }
  | { t: "token"; index: number } | { t: "spark"; index: number }
  | { t: "respawn"; why: "water" | "stuck" | "void" } | { t: "splash"; x: number; z: number }
  | { t: "honk"; x: number; z: number } | { t: "scare"; x: number; z: number }
  | { t: "clock"; seconds: number } | { t: "timeAdded"; seconds: number; why: string }
  | { t: "over" } | { t: "surface"; surface: Surface }
  | { t: "lesson"; index: number; done: boolean };
