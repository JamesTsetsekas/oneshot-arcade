import type { FareClass } from "../core/events";
export type ModeId = "arcade" | "quick" | "trial" | "school" | "attract";
export interface ModeConfig { id: ModeId; clock: number; extend: boolean; density: number; crowd: number; trial?: number; lesson?: number }
export const MODES: Record<ModeId, ModeConfig> = {
  arcade: { id: "arcade", clock: 60, extend: true, density: 38, crowd: 60 },
  quick: { id: "quick", clock: 300, extend: false, density: 34, crowd: 60 },
  trial: { id: "trial", clock: 0, extend: false, density: 30, crowd: 40 },
  school: { id: "school", clock: 0, extend: false, density: 0, crowd: 20 },
  attract: { id: "attract", clock: 0, extend: false, density: 34, crowd: 60 },
};

export interface TrialDef { id: string; name: string; blurb: string; hub: number; seed: number; legs: { from: string; to: string; cls: FareClass; who: string }[] }
/** `from` names a destination: the passenger waits at the nearest pickup spot to it. */
export const TRIALS: TrialDef[] = [
  { id: "tideline", name: "Tideline Dash", blurb: "Flat, fast and salty along the waterfront.", hub: 2, seed: 101, legs: [{ from: "hotel", to: "nightgate", cls: "medium", who: "surfer" }, { from: "eel", to: "auction", cls: "medium", who: "chef" }, { from: "ferry", to: "lighthouse", cls: "short", who: "captain" }] },
  { id: "uphill", name: "Uphill Struggle", blurb: "Beach to ridge. The stairs are faster.", hub: 2, seed: 202, legs: [{ from: "aquarium", to: "tiles", cls: "short", who: "tourist" }, { from: "belltower", to: "hostel", cls: "medium", who: "grandma" }, { from: "market", to: "observatory", cls: "short", who: "thrill" }] },
  { id: "crown", name: "Crown Circuit", blurb: "Plaza, stadium, opera, encore.", hub: 0, seed: 303, legs: [{ from: "library", to: "museum", cls: "short", who: "poet" }, { from: "opera", to: "stadium", cls: "short", who: "drummer" }, { from: "terminus", to: "glasshouse", cls: "medium", who: "gardener" }] },
  { id: "highline", name: "Highline Express", blurb: "Ride the viaduct, or beat it from below.", hub: 1, seed: 404, legs: [{ from: "auction", to: "funicular", cls: "long", who: "runner" }, { from: "windmill", to: "crane", cls: "long", who: "ace" }] },
  { id: "lantern", name: "Lantern Rush", blurb: "Short hops through the neon wards.", hub: 0, seed: 505, legs: [{ from: "moon", to: "dumpling", cls: "short", who: "dj" }, { from: "nightgate", to: "dice", cls: "short", who: "magician" }, { from: "dice", to: "bandstand", cls: "medium", who: "baker" }, { from: "bandstand", to: "eel", cls: "short", who: "diver" }] },
  { id: "storm", name: "Full Farestorm", blurb: "Corner to corner. Bring Tailwind.", hub: 1, seed: 606, legs: [{ from: "crane", to: "radio", cls: "long", who: "clerk" }, { from: "skydock", to: "baths", cls: "long", who: "twins" }, { from: "tiles", to: "cityhall", cls: "long", who: "judge" }] },
];
export type Medal = "gold" | "silver" | "bronze" | "none";
export const medalFor = (time: number, par: number): Medal => (time <= par * 0.95 ? "gold" : time <= par * 1.18 ? "silver" : time <= par * 1.6 ? "bronze" : "none");

export interface LessonDef { id: string; name: string; brief: string; done: string }
export const LESSONS: LessonDef[] = [
  { id: "accel", name: "Get Moving", brief: "Hold W to accelerate. Reach 80 km/h.", done: "That's the easy pedal." },
  { id: "brake", name: "Stop on Purpose", brief: "Get up to speed, then hold S to stop inside the ring.", done: "Brakes: also a pedal." },
  { id: "surge", name: "Surge Start", brief: "From a standstill: hold S, release it, then press W straight away.", done: "Every fare can start like that." },
  { id: "drift", name: "Snap Drift", brief: "Above 35 km/h: steer hard and tap Space. Countersteer to finish clean.", done: "Sideways is a direction." },
  { id: "grip", name: "Grip Turn", brief: "Mid-drift: tap S, then W. The drift tightens.", done: "That's how you make hairpins short." },
  { id: "near", name: "Near Miss", brief: "Pass 2 cars closely above 50 km/h without touching them.", done: "Each one builds Pulse and tips." },
  { id: "jump", name: "Girder Leap", brief: "Hit the ramp ahead flat out, with Shift for Tailwind. Land straight.", done: "Mainmast Avenue: cleared." },
  { id: "shortcut", name: "Know a Shortcut", brief: "The arrow only knows legal roads. Drive the marked alley end to end.", done: "Found shortcuts are saved to your map." },
  { id: "stop", name: "Precision Stop", brief: "Stop within 3 m of the ring's centre.", done: "Centred stops pay extra, every time." },
  { id: "fare", name: "Full Fare", brief: "Stop by the passenger, follow the arrow, and deliver before patience runs out.", done: "You're licensed. Go and find a storm." },
];
