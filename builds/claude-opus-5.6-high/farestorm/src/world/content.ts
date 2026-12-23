/** Authored content: block types, destinations and shortcuts. World data only, no geometry. */
import type { CellSide, District } from "./layout";

export type CellKind =
  | "bldg" | "alley-x" | "alley-z" | "arcade-z" | "stairs-z" | "market-x" | "tram-x" | "garage-x"
  | "canal-in" | "canal" | "canal-tunnel" | "canal-out" | "park" | "terrace" | "plaza" | "arena"
  | "hl-start" | "under" | "under-exit" | "hl-turn" | "hl-z" | "hl-end" | "construct-a" | "construct-b" | "yard-z" | "basin";

/** Rows are listed south (waterfront) to north (ridge); columns west to east. */
export const CELL_KINDS: CellKind[][] = [
  ["bldg", "bldg", "alley-z", "plaza", "alley-x", "bldg", "arcade-z", "bldg", "bldg", "bldg", "yard-z"],
  ["park", "bldg", "bldg", "canal-in", "canal", "canal-tunnel", "canal", "canal-out", "yard-z", "basin", "bldg"],
  ["bldg", "bldg", "bldg", "bldg", "bldg", "bldg", "alley-z", "bldg", "bldg", "yard-z", "hl-end"],
  ["bldg", "stairs-z", "terrace", "bldg", "bldg", "park", "bldg", "bldg", "alley-x", "bldg", "hl-z"],
  ["bldg", "bldg", "stairs-z", "hl-start", "under", "under", "under", "under-exit", "under", "under", "hl-turn"],
  ["stairs-z", "bldg", "bldg", "bldg", "garage-x", "plaza", "park", "bldg", "bldg", "alley-z", "bldg"],
  ["bldg", "bldg", "market-x", "bldg", "bldg", "tram-x", "bldg", "construct-a", "construct-b", "bldg", "park"],
  ["bldg", "bldg", "alley-x", "park", "bldg", "bldg", "arena", "bldg", "bldg", "bldg", "bldg"],
];

export type LandmarkKind =
  | "hotel" | "ferris" | "shell" | "dome" | "kite" | "fish" | "observatory" | "market" | "belltower" | "windmill"
  | "gull" | "tile" | "gear" | "museum" | "clocktower" | "arena" | "book" | "terminus" | "opera" | "weather"
  | "greenhouse" | "gate" | "eel" | "moon" | "dumpling" | "dice" | "ferry" | "lighthouse" | "crane" | "airship" | "radio" | "jelly";

export interface DestDef { id: string; name: string; kind: LandmarkKind; color: string; i: number; j: number; side: CellSide; at: number; w: number; d: number; set?: number }
/** Cells outside the grid (j=-1, i=11) are waterfront lots beyond the outer road. */
export const DEST_DEFS: DestDef[] = [
  { id: "hotel", name: "Sunward Grand", kind: "hotel", color: "#ff8f7a", i: 1, j: 0, side: "S", at: 0.5, w: 46, d: 26 },
  { id: "wheel", name: "Driftwood Wheel", kind: "ferris", color: "#ff5d8f", i: 2, j: -1, side: "N", at: 0.5, w: 30, d: 14 },
  { id: "bandstand", name: "Shell Bandstand", kind: "shell", color: "#ffd1a8", i: 3, j: 0, side: "S", at: 0.5, w: 34, d: 22, set: 22 },
  { id: "baths", name: "Coral Baths", kind: "dome", color: "#ff7f6b", i: 1, j: 1, side: "N", at: 0.5, w: 36, d: 26 },
  { id: "kites", name: "Kite Works", kind: "kite", color: "#37c8c3", i: 0, j: 0, side: "W", at: 0.5, w: 26, d: 24 },
  { id: "aquarium", name: "Siren Aquarium", kind: "jelly", color: "#46b7ff", i: 2, j: 1, side: "S", at: 0.5, w: 36, d: 28 },
  { id: "observatory", name: "Cloudgate Observatory", kind: "observatory", color: "#e9eef7", i: 1, j: 7, side: "S", at: 0.5, w: 36, d: 28 },
  { id: "market", name: "Terrace Market", kind: "market", color: "#ffb43d", i: 2, j: 6, side: "S", at: 0.3, w: 34, d: 26 },
  { id: "belltower", name: "St. Brine Belltower", kind: "belltower", color: "#f6e3c0", i: 0, j: 3, side: "E", at: 0.5, w: 24, d: 24 },
  { id: "windmill", name: "Windmill Bakery", kind: "windmill", color: "#fff0d2", i: 3, j: 5, side: "W", at: 0.5, w: 26, d: 24 },
  { id: "hostel", name: "Gull Roost Hostel", kind: "gull", color: "#6fd3ff", i: 0, j: 6, side: "E", at: 0.5, w: 28, d: 22 },
  { id: "tiles", name: "Tile Museum", kind: "tile", color: "#3f7bff", i: 2, j: 2, side: "N", at: 0.5, w: 34, d: 26 },
  { id: "funicular", name: "Funicular House", kind: "gear", color: "#c98bff", i: 3, j: 3, side: "W", at: 0.5, w: 28, d: 24 },
  { id: "museum", name: "Crown Museum", kind: "museum", color: "#ffe9b8", i: 5, j: 5, side: "S", at: 0.5, w: 50, d: 34, set: 20 },
  { id: "cityhall", name: "Galeport City Hall", kind: "clocktower", color: "#fff3d6", i: 5, j: 4, side: "S", at: 0.5, w: 42, d: 22 },
  { id: "stadium", name: "Thunderbowl", kind: "arena", color: "#ff6a4d", i: 6, j: 7, side: "S", at: 0.5, w: 70, d: 58, set: 8 },
  { id: "library", name: "Grand Library", kind: "book", color: "#e0594f", i: 6, j: 3, side: "W", at: 0.5, w: 34, d: 26 },
  { id: "terminus", name: "Tram Terminus", kind: "terminus", color: "#ff7359", i: 5, j: 6, side: "S", at: 0.32, w: 40, d: 26 },
  { id: "opera", name: "Cyclone Opera", kind: "opera", color: "#f7fbff", i: 7, j: 5, side: "W", at: 0.5, w: 42, d: 32 },
  { id: "weather", name: "Weather Institute", kind: "weather", color: "#7fe0e8", i: 4, j: 7, side: "S", at: 0.5, w: 32, d: 26 },
  { id: "glasshouse", name: "Botanic Glasshouse", kind: "greenhouse", color: "#7be08a", i: 4, j: 3, side: "N", at: 0.5, w: 44, d: 26 },
  { id: "nightgate", name: "Night Market Gate", kind: "gate", color: "#ff3fa4", i: 5, j: 0, side: "S", at: 0.5, w: 36, d: 18 },
  { id: "eel", name: "Neon Eel Diner", kind: "eel", color: "#27f0c8", i: 4, j: 2, side: "W", at: 0.5, w: 28, d: 22 },
  { id: "moon", name: "Paper Moon Theatre", kind: "moon", color: "#ffe27a", i: 5, j: 2, side: "N", at: 0.5, w: 34, d: 26 },
  { id: "dumpling", name: "Dumpling Tower", kind: "dumpling", color: "#fff2df", i: 7, j: 0, side: "N", at: 0.5, w: 28, d: 24 },
  { id: "dice", name: "Lucky Dice Palace", kind: "dice", color: "#ff4d5e", i: 7, j: 2, side: "W", at: 0.5, w: 32, d: 26 },
  { id: "ferry", name: "Ferry Terminal", kind: "ferry", color: "#4d8dff", i: 9, j: 0, side: "N", at: 0.5, w: 48, d: 26 },
  { id: "lighthouse", name: "Breakwater Light", kind: "lighthouse", color: "#ff5748", i: 11, j: 1, side: "W", at: 0.5, w: 26, d: 26 },
  { id: "auction", name: "Fish Auction Hall", kind: "fish", color: "#ff9a3c", i: 8, j: 2, side: "S", at: 0.5, w: 40, d: 26 },
  { id: "crane", name: "Crane Nine", kind: "crane", color: "#ffc23a", i: 10, j: 1, side: "W", at: 0.5, w: 30, d: 26 },
  { id: "skydock", name: "Skydock Mast", kind: "airship", color: "#ff7ab8", i: 10, j: 6, side: "W", at: 0.5, w: 24, d: 24, set: 14 },
  { id: "radio", name: "Signal Hill Radio", kind: "radio", color: "#ff5f5f", i: 8, j: 7, side: "S", at: 0.5, w: 26, d: 26 },
];

export type ShortcutPath =
  | { t: "x"; j: number; i0: number; i1: number } // along a block row through its middle
  | { t: "z"; i: number; j0: number; j1: number }
  | { t: "diag"; i: number; j: number; dir: "ne" | "se" }
  | { t: "beach" } | { t: "seawall" } | { t: "exit" };
export interface ShortcutDef { id: string; name: string; hint: string; path: ShortcutPath }
export const SHORTCUT_DEFS: ShortcutDef[] = [
  { id: "fishbone", name: "Fishbone Alley", hint: "A lantern-lit slot between Kiln and Eel", path: { t: "x", j: 0, i0: 4, i1: 4 } },
  { id: "arcade", name: "Glass Arcade", hint: "Straight through the covered shops", path: { t: "z", i: 6, j0: 0, j1: 0 } },
  { id: "canal", name: "Canal Run", hint: "Five blocks under the bridges, no lights", path: { t: "x", j: 1, i0: 3, i1: 7 } },
  { id: "neon", name: "Neon Slip", hint: "Tideway up to Copper Lane", path: { t: "z", i: 6, j0: 2, j1: 2 } },
  { id: "cistern", name: "Cistern Steps", hint: "Stairs count as a road if you are brave", path: { t: "z", i: 1, j0: 3, j1: 3 } },
  { id: "baker", name: "Baker's Drop", hint: "Down the warm-bread stairs", path: { t: "z", i: 2, j0: 4, j1: 4 } },
  { id: "goat", name: "Goat Ladder", hint: "The steepest steps in town", path: { t: "z", i: 0, j0: 5, j1: 5 } },
  { id: "terrace", name: "Terrace Tumble", hint: "Grass terraces, three hops", path: { t: "diag", i: 2, j: 3, dir: "se" } },
  { id: "marketcut", name: "Market Cut", hint: "Between the stalls", path: { t: "x", j: 6, i0: 2, i1: 2 } },
  { id: "tram", name: "Tram Cut", hint: "The maintenance lane is quiet", path: { t: "x", j: 6, i0: 5, i1: 5 } },
  { id: "green", name: "Crown Green", hint: "Corner to corner over the lawn", path: { t: "diag", i: 6, j: 5, dir: "ne" } },
  { id: "parkade", name: "Crosswind Parkade", hint: "In one side, out the other", path: { t: "x", j: 5, i0: 4, i1: 4 } },
  { id: "girder", name: "Girder Leap", hint: "The unfinished deck clears Mainmast Avenue", path: { t: "x", j: 6, i0: 7, i1: 8 } },
  { id: "underline", name: "The Underline", hint: "Stay beneath the Highline", path: { t: "x", j: 4, i0: 4, i1: 6 } },
  { id: "dropexit", name: "Drop Exit", hint: "Leave the Highline early", path: { t: "exit" } },
  { id: "ferryhold", name: "Ferry Hold", hint: "The car deck is open at both ends", path: { t: "x", j: 1, i0: 9, i1: 9 } },
  { id: "container", name: "Container Canyon", hint: "Stacks on both sides", path: { t: "z", i: 8, j0: 1, j1: 1 } },
  { id: "seawall", name: "Seawall Skim", hint: "Mind the gap in the promenade", path: { t: "seawall" } },
  { id: "lowtide", name: "Low Tide Line", hint: "Firm sand, no traffic", path: { t: "beach" } },
];

export const DISTRICT_NAMES: Record<District, string> = {
  beach: "Sunward Beach", steps: "Old Steps", civic: "Civic Crown", lantern: "Lantern Ward", harbor: "Harbor Loop", highline: "Highline Heights",
};
