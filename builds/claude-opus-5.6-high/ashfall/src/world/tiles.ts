/**
 * Twenty authored Soot March tiles. Coordinates are metres from the tile centre (tile radius ~12).
 * Format per entry: kind x z [rotation in degrees] [scale]. Tiles rotate in 90 degree steps at placement.
 */
export interface TileDef { id: string; name: string; role: 'gate' | 'waypoint' | 'camp' | 'event' | 'vista' | 'toll' | 'crypt' | 'field'; r: number; props: string; floor?: number; glow?: string; fixed?: boolean }
export const TILES: TileDef[] = [
  { id: 'refugeGate', name: 'Refuge Gate', role: 'gate', r: 10, fixed: true, props: 'lantern -3 -4; lantern 3 -4; fence -6 -3 10; fence 6 -3 -10; cart 6 4 60; crate 7.4 2; crate 7 6; tree -8 5; stump -6 7; bones 4 7 30; banner -4.4 -5; banner 4.4 -5' },
  { id: 'shrine', name: 'The Ashway', role: 'waypoint', r: 11, props: 'stones -5 -5 20; stones 5.4 -5 70; stones 5 5.5 10; stones -5.5 5 50; obelisk -8.5 0 0 .8; shard 8 3 0 .7; lantern -3 6; lantern 3.4 -6; grass 2 8; grass -7 -8', floor: 3 },
  { id: 'hunterCamp', name: 'Hunter Camp', role: 'camp', r: 10, props: 'tent -5 4 140; tent 5 5 215; campfire 0 2; crate -2.6 6; crate 3 7.4; fence -8 -2 80; fence 8 -1 100; stump 2.6 .6; stump -2.2 .4; tree -9 7; bones 6 -5; banner 0 7.4' },
  { id: 'crater', name: 'Starfall Crater', role: 'event', r: 12, props: 'shard 0 0 0 1.5; shard -2.4 1.6 40 .7; shard 1.9 -2.1 80 .8; rock -7 -6; rock 7.6 5; boulder -8 6; tree 9 -7; bones 4 4; bones -4 -3 60', floor: 4 },
  { id: 'vista', name: 'Tollgate Rise', role: 'vista', r: 11, props: 'statue -6 5 135; statue 6 5 225; wallLow -8 -2 90; wallLow 8 -2 90; lantern -3.6 7; lantern 3.6 7; pillarBroken 7 -7; bones -3 -6; banner -6 7.6; banner 6 7.6', floor: 2 },
  { id: 'tollhouse', name: 'The Tollhouse', role: 'toll', r: 13.5, fixed: true, props: 'bowl -9 -7; bowl 9 -7; bowl -9 7; bowl 9 7; pillarBroken -11 0; pillarBroken 11 0; bones -4 -8; bones 6 6 40; bones -7 4 90; tollhouse -10.5 10.5 135', floor: 3 },
  { id: 'cryptMouth', name: 'Mouth of the Archive', role: 'crypt', r: 10, fixed: true, props: 'crypt 0 7.4 180; statue -6.6 5 150; statue 6.6 5 210; bowl -4 3; bowl 4 3; tomb -7 -3 20; tomb 7 -2 -15; grave -5 -7; grave 5.6 -6.5; tree -9 -1; candlesMany 0 4.4', floor: 3 },
  { id: 'graveyard', name: 'Settlers’ Rest', role: 'field', r: 11, props: 'grave -6 4; grave -4 4 8; grave -2 4.5; grave -6 7 -6; grave -4 7.4; grave 5 5 10; grave 7 5; grave 5 8; tomb 7 -5 30; tomb -7 -5 80; fence -4 9.6; fence 3 10; tree 9 1; statue -9 0 90; candlesMany -4 5.6; grass 5 -7' },
  { id: 'farm', name: 'Burnt Croft', role: 'field', r: 11.5, props: 'house -6.4 6 200; fence 5 6 10; fence 7.6 5 80; fence 8 2 95; cart 6 -6 130; crate -8 -4; stump 4 8.6; tree 9 -3; bones 1 6; bones -5 -6 50; crate -3 3.4', floor: 4 },
  { id: 'road', name: 'Broken Wagon Road', role: 'field', r: 10, props: 'cart -5 3 25; cart 5.6 -4 200; crate -7 5; crate 4 -6.4; rock 7 5; lantern -4 -5; bones 6 1; stump -7 -6; tree 8 8', floor: 2 },
  { id: 'orchard', name: 'Dead Orchard', role: 'field', r: 11.5, props: 'tree -7 -6; tree -7 0; tree -7 6; tree 7 -6; tree 7 0; tree 7 6; tree 0 8; treeBig -3.6 5.4; stump 4 5; stump 3.8 -5; grass -4 -6; grass 5 2; bones -5 3' },
  { id: 'stoneCircle', name: 'The Nine Listeners', role: 'field', r: 11, props: 'stones 0 6.5 0 1.2; stones 4.6 4.6 45; stones 6.6 0 90 1.1; stones 4.6 -4.6 135; stones -4.6 -4.6 45; stones -6.6 0 90 1.2; stones -4.6 4.6 135; altar 0 0 45; candlesMany 1.6 1.2; shard 9 8 0 .5', floor: 3 },
  { id: 'aqueduct', name: 'Fallen Aqueduct', role: 'field', r: 11.5, props: 'aqueduct -8 6; aqueduct -4 7; aqueduct 5 7; aqueduct 9 5; rock 0 7.6; rock 1.6 6.4 30 .7; boulder -8 -6; pillarBroken 6 -6; grass 8 -4; bones 3 4', floor: 3 },
  { id: 'chapel', name: 'Sunken Chapel', role: 'field', r: 11.5, props: 'chapel -5.4 6 170; pillar 5 5; pillar 8 2; pillarBroken 5 -5; pillarBroken -6 -5; grave 8 7; grave 6.4 8; candlesMany -5 2.8; bones 3 -7; tree 9.6 -4', floor: 3 },
  { id: 'wreck', name: 'The Walker’s Carcass', role: 'field', r: 12, props: 'wreck 6 5 30 1.1; machine -7 6 70; rock -8 -4; crate 6 -6; bones -4 -6; shard 8.6 7.6 0 .5; pillarBroken -5 2; scrap 3 5; scrap 6 1.4 60; scrap -5 5 130', floor: 4 },
  { id: 'kilns', name: 'Kiln Yard', role: 'field', r: 11.5, props: 'kiln -6 5.6; kiln 6.4 6; crate -3 6.6; crate 4 7.6; cart 7 -5 80; wallLow -8 -4 70; stump 3 5; bones -4 -7; scrap -6 2', floor: 4 },
  { id: 'marsh', name: 'Weeping Pools', role: 'field', r: 12, props: 'pool -5 5 0 1.2; pool 6 -4 0 1; pool 6 7 0 .8; tree -8 0; treeBig 8.6 2; stump -3 8; grass -2 5; grass 4 -6; grass 8 -6; grass -6 -6; bones 3 7', floor: 5 },
  { id: 'crows', name: 'Crow Field', role: 'field', r: 11, props: 'gallows -5 5 30; gallows 5.6 5 -40; gallows 0 7.6; tree -8 -4; bones -4.6 3.6; bones 5 3.6 80; bones 0 6 20; fence 7 -4 60; grass 3 -6; grass -7 2; stump 7 0' },
  { id: 'cairns', name: 'Cairn Ridge', role: 'field', r: 11, props: 'boulder -7 5.6; boulder 7 -5.4 90; rock -5 7.6; rock 5 6; rock 6.4 7.6 40 1.2; rock -6 -6; stones -8 0; tree 8.6 3; bones 4.6 4; grass -4 5' },
  { id: 'well', name: 'Dry Well', role: 'field', r: 10.5, props: 'well 0 5.6; house 6.6 6.4 215; crate 3.4 7; stump -4 6; cart -7 4 110; lantern -2.4 7.4; fence -7 -3 80; tree -8 7; bones 6 -5; grass 5 -6', floor: 2 },
];
export const TILE_BY_ID = Object.fromEntries(TILES.map((t) => [t.id, t]));
export function parseProps(s: string) {
  return s.split(';').map((e) => { const [kind, x, z, rot, sc] = e.trim().split(/\s+/); return { kind: kind!, x: Number(x), z: Number(z), rot: (Number(rot ?? 0) * Math.PI) / 180, s: Number(sc ?? 1) }; });
}

/** Encounter tables. Budgets use role points (fodder 1, skirmisher 2, controller 3, bruiser 4). */
export const PACKS: Record<'march' | 'archive1' | 'archive2', string[][]> = {
  march: [
    ['crawler', 'crawler', 'crawler', 'crawler', 'crawler'], ['crawler', 'crawler', 'crawler', 'archer'], ['hound', 'hound', 'hound'], ['husk', 'crawler', 'crawler', 'crawler'],
    ['swarm', 'swarm', 'crawler', 'crawler'], ['archer', 'archer', 'crawler', 'crawler', 'crawler'], ['mite', 'mite', 'mite', 'archer'], ['pilgrim', 'archer', 'crawler', 'crawler'], ['hound', 'hound', 'mite', 'mite'], ['husk', 'archer', 'archer'],
  ],
  archive1: [
    ['warden', 'crawler', 'crawler', 'crawler'], ['archer', 'archer', 'mite', 'mite'], ['husk', 'crawler', 'crawler', 'archer'], ['swarm', 'swarm', 'mite', 'mite'], ['pilgrim', 'crawler', 'crawler', 'crawler', 'crawler'], ['warden', 'archer', 'mite'], ['scribe', 'crawler', 'crawler', 'crawler', 'crawler'],
  ],
  archive2: [
    ['scribe', 'warden', 'archer'], ['adept', 'crawler', 'crawler', 'crawler', 'crawler'], ['adept', 'hound', 'hound'], ['scribe', 'husk', 'crawler', 'crawler'], ['pilgrim', 'adept', 'archer'], ['swarm', 'swarm', 'swarm', 'mite', 'mite'], ['warden', 'warden', 'mite'], ['scribe', 'swarm', 'archer', 'archer'],
  ],
};
