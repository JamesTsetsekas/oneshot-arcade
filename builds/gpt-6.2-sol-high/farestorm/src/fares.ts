import { distance, LANDMARKS, type Point } from './world.ts';
export const TIERS = [
  { name: 'Short', color: '#dafa72', icon: '●' },
  { name: 'Mid', color: '#ffd274', icon: '◆' },
  { name: 'Long', color: '#ff86bb', icon: '✦' },
];
export const GUESTS = [
  { name: 'Mika', job: 'Ferry runner', color: '#ec715e', line: 'Breakwater Ferry. I can still make the boat!', likes: 'Precision stop' },
  { name: 'Sol', job: 'Wave forecaster', color: '#60d1ce', line: 'The wind’s turning. Let’s go!', likes: 'Airtime' },
  { name: 'Rin', job: 'Breakbeat DJ', color: '#ebae64', line: 'Give me a ride with some rhythm.', likes: 'Drift' },
  { name: 'Dev', job: 'Market courier', color: '#acd55c', line: 'Fast corners, steady hands.', likes: 'Shortcut' },
  { name: 'Iona', job: 'Sign painter', color: '#d993b4', line: 'I know a place with a better view.', likes: 'Airtime' },
  { name: 'Jun', job: 'Line mechanic', color: '#8da9ec', line: 'If we catch the lights, we’re golden.', likes: 'Clean sector' },
  { name: 'Tess', job: 'Lifeguard', color: '#ec816e', line: 'See you at the water. Well, both of us.', likes: 'Near miss' },
  { name: 'Ari', job: 'Pastry chef', color: '#f0ce79', line: 'There’s a cake in this box. Mostly cake.', likes: 'Precision stop' },
];
const jobs = [
  [-123.8, -12, 0, 0], [-123.5, 64, 1, 1], [-129.6, 113, 2, 2],
  [-125, 5, 3, 3], [-98, -39, 9, 2], [-64, 37, 4, 5],
  [-82, 77, 5, 4], [-47, 14, 7, 6], [3, 50, 6, 7],
  [-63, 165, 0, 4], [62, 119, 11, 6], [108, 77, 8, 2],
  [-27, 134, 10, 5], [25, -95, 9, 3], [121, 13, 7, 7],
  [-102, 191, 6, 1], [29, 76, 4, 0], [125, 147, 5, 6],
  [-121, 138, 10, 7], [-123, 159, 1, 3], [61, 26, 8, 2], [-103, -96, 2, 5],
];
export const FARES = jobs.map(([x, z, landmark, guest], id) => {
  const target = LANDMARKS[landmark];
  const tier = target.par >= 48 ? 2 : target.par >= 32 ? 1 : 0;
  return { id, x, z, target, tier, guest: GUESTS[guest] };
});
export type Fare = typeof FARES[number];
export function candidates(at: Point, recent: number[]): Fare[] {
  const available = FARES.filter(f => !recent.includes(f.id)).sort((a, b) => distance(a, at) - distance(b, at));
  const offers = available.slice(0, 4);
  for (const tier of [0, 1, 2]) {
    const fresh = available.find(f => f.tier === tier && !offers.includes(f));
    if (fresh) offers.push(fresh);
  }
  return offers;
}
