export type Team = 0 | 1;
export type Point = { x: number; y: number; z: number };
export type Block = { x: number; y: number; z: number; w: number; h: number; d: number; kind: string };

export const teams = [
  { name: 'TIDELINE', call: 'TIDE', rgb: '#66e4de' },
  { name: 'VANGUARD', call: 'VANG', rgb: '#ff896a' },
] as const;
export const weapons = [
  { name: 'AR-4 Jackal', role: 'Service rifle', description: 'Steady climb and consistent mid-range damage.', mag: 30, reserve: 120, rpm: 720, dmg: 26, range: 33, fall: .63, hip: .024, aim: .004, kick: .012, reload: 1.66, ads: .18, zoom: 62, auto: true },
  { name: 'M7 Kestrel', role: 'Compact automatic', description: 'Fast handling and high cadence for tight lanes.', mag: 32, reserve: 128, rpm: 900, dmg: 22, range: 19, fall: .52, hip: .025, aim: .008, kick: .010, reload: 1.38, ads: .14, zoom: 67, auto: true },
  { name: 'BR-12 Mesa', role: 'Battle rifle', description: 'A heavy semi-auto that rewards deliberate shots.', mag: 18, reserve: 90, rpm: 360, dmg: 43, range: 45, fall: .76, hip: .036, aim: .003, kick: .025, reload: 1.96, ads: .24, zoom: 50, auto: false },
  { name: 'P9 Relay', role: 'Sidearm', description: 'Light, quick backup with a twelve-round magazine.', mag: 12, reserve: 48, rpm: 440, dmg: 26, range: 17, fall: .61, hip: .022, aim: .008, kick: .017, reload: 1.13, ads: .14, zoom: 70, auto: false },
] as const;
export const kits = ['Linebreaker', 'Pathfinder', 'Overwatch'] as const;
export const supportNames = ['Recon Sweep', 'Field Pod', 'Pulse Array'] as const;
export const tiers = [3, 5, 8] as const;
export const field = { x: 43, z: 38 };
const b = (x: number, z: number, w: number, d: number, h: number, kind: string, y = 0): Block => ({ x,z,w,d,h,kind,y });
export const blocks: Block[] = [
  b(-43,0,1,76,1.3,'rail'), b(43,0,1,76,1.3,'rail'),
  b(0,-38,86,1,1.3,'rail'), b(0,38,86,1,1.3,'rail'),
  // Relay plinth, west operations and east maintenance lanes.
  b(-8,5,6.8,6.8,1.05,'plinth'), b(-8,5,2.2,2.2,5.1,'mast',1.05),
  b(-21,13,6.5,17,4.8,'composite'), b(-21,-9,6.5,16,4.8,'composite'),
  b(-36,3,1,17,4.4,'composite'), b(-32,12,8,1,4.4,'composite'),
  b(-33,-11,6,1,4.4,'composite'), b(-33,-18,1,7,4.4,'composite'),
  b(-31,3,2.5,4,1.1,'coil'),
  b(21,-6,9,14,4.8,'bay'), b(23,16,8,13,4.8,'bay'),
  b(22,5.24,2.9,8.48,.24,'gantry',3.06),
  b(27.25,5.4,1.55,1.85,1.1,'crate'), b(25.7,5.4,1.55,1.85,2.2,'crate'),
  b(24.15,5.4,1.55,1.85,3.3,'crate'),
  b(35,-1,2.8,11,3.2,'container'), b(39,11,2.8,10,3.2,'container'),
  b(33,15,2.0,5.0,1.05,'crate'),
  b(10,-7,4,2,1.12,'crate'), b(11,7,4,2,1.12,'crate'),
  b(-4,-8,3.2,2,1.05,'barrier'), b(2,13,4,2,1.1,'barrier'),
  b(5,1,2.8,1.4,1.0,'barrier'), b(-14,-2,2.0,2.5,1.05,'coil'),
  b(-12,16,4,2.6,1.12,'crate'), b(14,20,2.4,5.6,1.1,'coil'),
  b(-26,25,10,4.5,3.5,'container'), b(-9,25,10,5.5,3.9,'composite'),
  b(7,27,8,3.3,3.5,'container'), b(28,28,8,3,1.2,'barrier'),
  b(-21,-25,8,4,3.6,'container'), b(-7,-26,6,2,1.25,'barrier'),
  b(10,-24,7.4,3.4,3.9,'bay'), b(31,-26,8,2,1.12,'barrier'),
  b(35,-17,4.2,3,1.15,'coil'), b(-34,-27,4.2,2,1.1,'crate'),
  b(0,-19,3,2.4,1.08,'crate'), b(-2,20,1.6,2.2,1.1,'crate'),
];
export const spawns: { x: number; z: number; yaw: number }[][] = [
  [[0,-32],[-11,-33],[-26,-33],[15,-32],[28,-32],[-36,-33],[35,-32],[-1,-26]].map(([x,z]) => ({x,z,yaw:0})),
  [[0,33],[-14,33],[-30,33],[16,32],[27,33],[-37,33],[36,32],[4,32]].map(([x,z]) => ({x,z,yaw:Math.PI})),
];
export const routes = [-30,-14,1,15,30,38];
export const botNames = [
  ['Orca', 'Sable', 'Tern', 'Mako', 'Keel'],
  ['Vesper', 'Cinder', 'Kite', 'Brass', 'Palisade', 'Lumen'],
];

