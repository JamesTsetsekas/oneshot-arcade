export type Style = 'Drift' | 'Near miss' | 'Thread the needle' | 'Airtime' | 'Shortcut' | 'Clean sector' | 'Precision stop' | 'Surge start' | 'Grip turn';
export type Pulse = { chain: number; best: number; window: number; charge: number; active: number; last?: Style; repeated: number };
export const newPulse = (): Pulse => ({ chain: 0, best: 0, window: 0, charge: 0, active: 0, repeated: 0 });
export function multiplier(chain: number) {
  return chain >= 7 ? 5 : chain >= 4 ? 3 : chain >= 2 ? 2 : 1;
}
export function awardStyle(pulse: Pulse, style: Style, base: number) {
  const repeated = pulse.last === style ? pulse.repeated + 1 : 0;
  pulse.last = style;
  pulse.repeated = repeated;
  if (repeated >= 3) return 0;
  if (repeated < 2) pulse.chain++;
  pulse.best = Math.max(pulse.chain, pulse.best);
  pulse.window = 3.5;
  if (!pulse.active) pulse.charge = Math.min(1, pulse.charge + 0.17 / (1 + repeated));
  return Math.round(base / (1 + repeated) * multiplier(pulse.chain));
}
export function updatePulse(pulse: Pulse, dt: number, boost: boolean) {
  pulse.window = Math.max(0, pulse.window - dt);
  if (!pulse.window) pulse.chain = 0;
  if (boost && pulse.charge >= 0.29 && !pulse.active) pulse.active = Math.min(2.2, pulse.charge / 0.44);
  if (pulse.active > 0) {
    pulse.charge = Math.max(0, pulse.charge - Math.min(dt, pulse.active) * 0.44);
    pulse.active = Math.max(0, pulse.active - dt);
  }
}
export function breakPulse(pulse: Pulse, hard: boolean) {
  pulse.chain = hard || pulse.chain < 2 ? 0 : pulse.chain >= 7 ? 4 : pulse.chain >= 4 ? 2 : 1;
}
export function payout(tier: number, patience: number, par: number, error: number, tips: number) {
  const fraction = patience / par;
  const grade = fraction >= 0.25 ? 'Blazing' : fraction >= 0.1 ? 'Fast' : fraction > 0 ? 'Close' : 'Late';
  const level = grade === 'Blazing' ? 3 : grade === 'Fast' ? 2 : grade === 'Close' ? 1 : 0;
  const base = [550, 900, 1450][tier];
  const pace = level * 150;
  const accuracy = error < 2.2 ? 250 : error < 4 ? 100 : 0;
  return { grade, base, pace, accuracy, tips, total: base + pace + accuracy + tips, time: level + tier + 1 };
}
export function rank(total: number) {
  if (total >= 6500) return 'S';
  if (total >= 4400) return 'A';
  if (total >= 2800) return 'B';
  if (total >= 1200) return 'C';
  return 'D';
}
