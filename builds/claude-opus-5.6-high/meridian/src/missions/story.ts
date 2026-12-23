import { type P2, toWorld } from '../core/math';
import { siteById } from '../world/layout';
import type { MissionDef } from './types';

const at = (site: string, lx: number, lz: number): P2 => toWorld(siteById(site), lx, lz);
const W = Math.PI / 2;

export interface Contact { id: string; name: string; look: string; x: number; z: number; yaw: number; role: string }
export const CONTACTS: Contact[] = [
  { id: 'imre', name: 'Imre Dask', look: 'imre', x: -186.6, z: -236.6, yaw: W, role: 'Dispatcher, Kittiwake Couriers' },
  { id: 'odile', name: 'Odile Marsh', look: 'odile', x: -22, z: -314.2, yaw: 0, role: 'Harbour auditor, unpopular' },
  { id: 'tamsin', name: 'Tamsin Oyelaran', look: 'tamsin', x: 299.6, z: -327, yaw: -W, role: 'Mechanic, Breakwater' },
];

export const STORY: MissionDef[] = [
  {
    id: 'first-shift', version: 1, name: 'First Shift', brief: 'One parcel, one hill, one motorcycle. Imre says a child could do it.', contact: 'imre', kind: 'story', trust: 1, reward: 320, par: 210, start: 'intro',
    optional: [{ id: 'fast', label: 'Deliver inside 3:30', test: { kind: 'time', max: 210 } }, { id: 'civ', label: 'Nobody gets hurt', test: { kind: 'civ' } }],
    nodes: {
      intro: { t: 'say', lines: [{ who: 'Imre', text: 'Rowan. You\'re late, which means you\'re awake. Good.', dur: 3 }, { who: 'Imre', text: 'Parcel waiting at Brightwater Provisions, Meridian Avenue. The Kite\'s outside. She\'s yours if you don\'t scratch her.', dur: 4.8 }], next: 'bike' },
      bike: { t: 'enter', car: 'courier-bike', text: 'Get on the Kite 250', next: 'ride' },
      ride: { t: 'say', wait: false, lines: [{ who: 'Imre', text: 'Follow the line on your map. Red means stop, whatever the vans think.', dur: 4 }], next: 'store' },
      store: { t: 'goto', at: { x: -61.6, z: -128 }, r: 7, text: 'Ride to Brightwater Provisions', stop: true, next: 'pick' },
      pick: { t: 'interact', at: at('store', 3.2, 1.5), r: 2, prompt: 'Collect the parcel', hold: 0.8, text: 'Collect the parcel at the counter', carry: 'parcel', next: 'picked' },
      picked: { t: 'say', wait: false, lines: [{ who: 'Shopkeeper', text: 'That\'s the one for the Lantern. It\'s ticking. It\'s a clock. Probably.', dur: 3.8 }], next: 'cp' },
      cp: { t: 'checkpoint', at: { x: -58, z: -136 }, yaw: -W, setup: [], label: 'Parcel collected', next: 'climb' },
      climb: { t: 'goto', at: { x: -395.7, z: 338 }, r: 6, text: 'Ride up Lantern Hill and stop in the parking zone', stop: true, next: 'deliver' },
      deliver: { t: 'interact', at: { x: -352, z: 336 }, r: 2.6, prompt: 'Hand over the parcel', hold: 0.8, text: 'Deliver the parcel to the Lantern keeper', next: 'done' },
      done: { t: 'say', lines: [{ who: 'Keeper', text: 'A clock. For a lighthouse with no sea in front of it. The Port Authority has a sense of humour.', dur: 4.4 }, { who: 'Imre', text: 'Not bad. Go and look at the view, it\'s free. Then find Odile Marsh on the promenade. She asked for you by name.', dur: 5 }], next: 'end' },
      end: { t: 'end' },
    },
  },
  {
    id: 'lost-manifest', version: 1, name: 'Lost Manifest', brief: 'Odile thinks Veldmark is moving cargo that does not exist. Storehouse 9 has the paperwork.', contact: 'odile', kind: 'story', after: 'first-shift', trust: 1, reward: 650, par: 330, start: 'intro',
    area: { x: 238, z: -158, hw: 25, hd: 18 }, unlock: 'Tamsin will sell you equipment at the garage.',
    optional: [{ id: 'ghost', label: 'Never detected', test: { kind: 'noflag', flag: 'detected' } }, { id: 'civ', label: 'Nobody innocent hurt', test: { kind: 'civ' } }],
    nodes: {
      intro: { t: 'say', lines: [{ who: 'Odile', text: 'Three hundred containers signed in last month. I counted two hundred and sixty.', dur: 4.2 }, { who: 'Odile', text: 'Veldmark Storehouse 9, Foundry Row. Photograph three manifests. I don\'t need heroics, I need legible.', dur: 4.8 }], next: 'go' },
      go: { t: 'goto', at: { x: 222, z: -189 }, r: 14, text: 'Go to Veldmark Storehouse 9', next: 'guards' },
      guards: { t: 'spawn', group: 'guards', passIf: 'badge', units: [
        { faction: 'security', look: 'guard', x: 230, z: -176, yaw: Math.PI }, { faction: 'security', look: 'guard', ...at('warehouse', -13, 2), patrol: [at('warehouse', -13, 2), at('warehouse', -2, 11), at('warehouse', 8, 10), at('warehouse', -2, 4)] },
        { faction: 'security', look: 'guard', ...at('warehouse', 13, -4), patrol: [at('warehouse', 13, -5), at('warehouse', 7, 4), at('warehouse', -1, -2.5), at('warehouse', 1, -10)] }, { faction: 'security', look: 'guard', x: 268, z: -150, patrol: [{ x: 266, z: -170 }, { x: 266, z: -138 }, { x: 240, z: -138 }] }] , next: 'plan' },
      plan: { t: 'choice', prompt: 'Two ways in. The front door has a guard; the side door has a lock.', options: [{ label: 'Pick the side door', hint: 'Quiet. West wall, one lock.', next: 'side' }, { label: 'Talk your way in', hint: 'Show a dispatch slip. Guards tolerate you until you take a photograph in plain view.', next: 'front' }] },
      side: { t: 'interact', at: { x: 214.6, z: -164 }, r: 2, prompt: 'Work the lock', hold: 0, lock: true, text: 'Bypass the side door lock', next: 'photos' },
      front: { t: 'interact', at: { x: 230, z: -178 }, r: 3, prompt: 'Show the dispatch slip', hold: 0.6, text: 'Talk to the guard at the front door', next: 'badge' },
      badge: { t: 'flag', set: 'badge', next: 'frontSay' },
      frontSay: { t: 'say', wait: false, lines: [{ who: 'Guard', text: 'Courier? Fine. Two minutes, touch nothing, sign for the nothing you touched.', dur: 4 }], next: 'photos' },
      photos: { t: 'collect', need: 3, text: 'Photograph the manifests', items: [{ at: at('warehouse', -17, -7.9), prompt: 'Photograph the intake ledger', hold: 1.3 }, { at: at('warehouse', 15, 5.6), prompt: 'Photograph the pallet tags', hold: 1.3 }, { at: at('warehouse', 16, -12.6), prompt: 'Photograph the outbound log', hold: 1.3 }], next: 'cp' },
      cp: { t: 'checkpoint', at: { x: 217.6, z: -164 }, yaw: -W, setup: ['guards'], label: 'Manifests photographed', next: 'out' },
      out: { t: 'say', wait: false, lines: [{ who: 'Rowan', text: 'Same forty numbers, three different ships. Got it.', dur: 3 }], next: 'leave' },
      leave: { t: 'goto', at: { x: 170, z: -240 }, r: 30, text: 'Get clear of the storehouse', next: 'evade' },
      evade: { t: 'evade', text: 'Lose the wardens', next: 'back' },
      back: { t: 'goto', at: { x: -22, z: -311.5 }, r: 5, onFoot: true, text: 'Bring the photographs to Odile', next: 'done' },
      done: { t: 'say', lines: [{ who: 'Odile', text: 'Forty boxes that exist only when the crane is unmanned. That is not a filing error.', dur: 4.4 }, { who: 'Odile', text: 'Tamsin at the motor works lost a van this morning. Same crew, I\'d bet my pension. I have no pension.', dur: 4.8 }], next: 'end' },
      end: { t: 'end' },
    },
  },
  {
    id: 'hot-cargo', version: 1, name: 'Hot Cargo', brief: 'Somebody stole a courier van with evidence in the back. Ask around, then get it back in one piece.', contact: 'tamsin', kind: 'story', after: 'lost-manifest', trust: 1, reward: 900, par: 420, start: 'intro', cargoCar: 'van', cargoMin: 18,
    optional: [{ id: 'cargo', label: 'Cargo above 60%', test: { kind: 'cargo', min: 60 } }, { id: 'civ', label: 'No bystanders hurt', test: { kind: 'civ' } }],
    nodes: {
      intro: { t: 'say', lines: [{ who: 'Tamsin', text: 'Teal Pike Hauler, dent in the left door, my entire week in the back.', dur: 3.8 }, { who: 'Tamsin', text: 'Two people saw it go. Ask the stallholder in the market and the angler by the canal.', dur: 4.2 }], next: 'w1' },
      w1: { t: 'person', id: 'w1', look: 'odile', at: { x: -112, z: -159 }, yaw: 0, next: 'w2' },
      w2: { t: 'person', id: 'w2', look: 'imre', at: { x: 97.6, z: -112 }, yaw: W, next: 'ask' },
      ask: { t: 'collect', need: 2, text: 'Question the witnesses', items: [{ at: { x: -112, z: -157.5 }, prompt: 'Ask the stallholder', hold: 0.7 }, { at: { x: 96.4, z: -112 }, prompt: 'Ask the angler', hold: 0.7 }], next: 'clue' },
      clue: { t: 'say', lines: [{ who: 'Angler', text: 'Teal van? Goes round and round Glassline like it\'s lost. Prism Street, Northgate, down the drive, back again.', dur: 4.6 }], next: 'cp0' },
      cp0: { t: 'checkpoint', at: { x: 96.4, z: -112 }, yaw: 0, setup: [], label: 'Witnesses questioned', next: 'van' },
      van: { t: 'car', id: 'van', model: 'pike', paint: 0x1f8f8a, at: { x: 170, z: 330 }, yaw: Math.PI, rival: true, marker: true, speed: 11.5, route: [{ x: 170, z: 160 }, { x: 50, z: 160 }, { x: 50, z: 42 }, { x: 290, z: 50 }, { x: 290, z: 280 }, { x: 50, z: 280 }, { x: 50, z: 400 }, { x: 170, z: 400 }], next: 'chase' },
      chase: { t: 'stopCar', car: 'van', text: 'Intercept the van. Box it in or nudge it to a stop', next: 'take' },
      take: { t: 'enter', car: 'van', text: 'Take the van', next: 'cp' },
      cp: { t: 'checkpoint', at: { x: 0, z: 0 }, yaw: 0, setup: [], label: 'Van recovered', next: 'r1' },
      r1: { t: 'car', id: 'r1', model: 'brigand', paint: 0x6a2437, at: { x: -1, z: 0 }, yaw: 0, rival: true, chase: true, crew: 1, next: 'r2' },
      r2: { t: 'car', id: 'r2', model: 'marlowe', paint: 0x35151d, at: { x: 1, z: 0 }, yaw: 0, rival: true, chase: true, crew: 1, next: 'warn' },
      warn: { t: 'say', wait: false, lines: [{ who: 'Tamsin', text: 'You\'ve got it? Two of theirs just left the docks in a hurry. Don\'t stop for anyone.', dur: 4 }], next: 'drive' },
      drive: { t: 'goto', at: { x: 303, z: -331 }, r: 10, car: 'van', stop: true, text: 'Bring the van to Oyelaran Motor Works', next: 'done' },
      done: { t: 'say', lines: [{ who: 'Tamsin', text: 'She\'s breathing. And look at this: a control key for the port cranes, in a box marked "herring".', dur: 4.8 }, { who: 'Odile', text: 'That key opens Port Control. Meet me on the promenade when you\'re ready to be very unpopular.', dur: 4.8 }], next: 'end' },
      end: { t: 'end' },
    },
  },
  {
    id: 'signal-breakwater', version: 1, name: 'Signal at the Breakwater', brief: 'Put the evidence on the harbour\'s own broadcast system, then get out before they pull the plug on you.', contact: 'odile', kind: 'story', after: 'hot-cargo', trust: 2, reward: 1800, par: 480, start: 'intro', rain: true, area: { x: 374.5, z: -318, hw: 19, hd: 14 },
    optional: [{ id: 'server', label: 'Shut down the crane servers', test: { kind: 'flag', flag: 'server' } }, { id: 'civ', label: 'No bystanders hurt', test: { kind: 'civ' } }],
    nodes: {
      intro: { t: 'say', lines: [{ who: 'Odile', text: 'The upload takes a little over a minute. They will notice in ten seconds.', dur: 4 }, { who: 'Odile', text: 'Key gets you in the south door. After that it is legs and luck.', dur: 3.6 }], next: 'go' },
      go: { t: 'goto', at: { x: 352, z: -286 }, r: 26, text: 'Go to Port Control on Breakwater', next: 'guards' },
      guards: { t: 'spawn', group: 'port', units: [
        { faction: 'security', look: 'guard', x: 389, z: -318, yaw: W }, { faction: 'security', look: 'guard', ...at('port', 5, 7), patrol: [at('port', 8, 6), at('port', -9, 7), at('port', 8, 1)] },
        { faction: 'security', look: 'guard', ...at('port', 1, -5), patrol: [at('port', 7, -5), at('port', -6, -5.6), at('port', 7, -8.6)] }, { faction: 'security', look: 'guard', x: 352, z: -304, patrol: [{ x: 348, z: -300 }, { x: 352, z: -340 }, { x: 390, z: -342 }] }], next: 'carA' },
      carA: { t: 'car', id: 'escape-car', model: 'brigand', paint: 0x24344d, at: { x: 344, z: -296 }, yaw: W, next: 'carB' },
      carB: { t: 'car', id: 'escape-bike', model: 'peregrine', paint: 0xc8553d, at: { x: 344, z: -301.5 }, yaw: W, next: 'door' },
      door: { t: 'choice', prompt: 'Port Control, two doors.', options: [{ label: 'South service door', hint: 'Use Tamsin\'s key. One lock, fewer eyes.', next: 'side' }, { label: 'Front lobby', hint: 'Fast and loud.', next: 'enter' }] },
      side: { t: 'interact', at: at('port', -17.4, -6), r: 2, prompt: 'Use the control key', hold: 0, lock: true, text: 'Open the service door', next: 'enter' },
      enter: { t: 'goto', at: at('port', -3.5, -6.4), r: 4, onFoot: true, text: 'Reach the control room', next: 'cp1' },
      cp1: { t: 'checkpoint', at: at('port', -1, -5.2), yaw: 0, setup: ['guards', 'carA', 'carB'], label: 'Control room', next: 'upload' },
      upload: { t: 'interact', at: at('port', -3.5, -9.7), r: 1.8, prompt: 'Start the upload', hold: 1.5, text: 'Upload the evidence', next: 'say2' },
      say2: { t: 'say', wait: false, lines: [{ who: 'Odile', text: 'It\'s going out. Every speaker on the quay. Hold that room! And if you see the crane servers, end them.', dur: 4.6 }], next: 'hold' },
      hold: { t: 'survive', sec: 65, text: 'Hold the control room', waves: [
        { at: 4, units: [{ faction: 'rival', look: 'rival', x: 392, z: -330, weapon: 'pistol', hostile: true, health: 70 }, { faction: 'rival', look: 'rival', x: 392, z: -306, weapon: 'baton', hostile: true, health: 80 }] },
        { at: 24, units: [{ faction: 'rival', look: 'rival', x: 350, z: -308, weapon: 'smg', hostile: true, health: 75 }, { faction: 'rival', look: 'rival', x: 392, z: -318, weapon: 'pistol', hostile: true, health: 75 }] },
        { at: 44, units: [{ faction: 'rival', look: 'rival', x: 350, z: -302, weapon: 'pistol', hostile: true, health: 80 }, { faction: 'rival', look: 'rival', x: 392, z: -326, weapon: 'shotgun', hostile: true, health: 80 }] }], next: 'cp2' },
      cp2: { t: 'checkpoint', at: at('port', 9, -5), yaw: 0, setup: ['carA', 'carB'], label: 'Evidence broadcast', next: 'heat' },
      heat: { t: 'alert', tier: 3, next: 'say3' },
      say3: { t: 'say', wait: false, lines: [{ who: 'Odile', text: 'Done! The wardens have been told you\'re the villain. There\'s a car and a Peregrine in the north lot. Pick one.', dur: 4.8 }], next: 'evade' },
      evade: { t: 'evade', text: 'Escape and lose the wardens. Vehicles are in the north lot', next: 'home' },
      home: { t: 'goto', at: { x: -186, z: -243 }, r: 9, text: 'Return to the Kittiwake Depot', next: 'done' },
      done: { t: 'say', lines: [{ who: 'Imre', text: 'They read your manifests out on the tram. All forty numbers. People applauded a list.', dur: 4.6 }, { who: 'Odile', text: 'The contract is suspended pending inquiry. That\'s bureaucratic for "you won". Go to bed, courier.', dur: 5 }], next: 'end' },
      end: { t: 'end' },
    },
  },
];
