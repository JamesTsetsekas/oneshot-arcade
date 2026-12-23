import { SR, pluck } from './synth';

/** Original music, written as step patterns and rendered through an OfflineAudioContext the first time a station plays. */
export interface Station { name: string; tag: string; talk: string[] }
export const STATIONS: Station[] = [
  { name: 'Radio off', tag: '', talk: [] },
  { name: 'Tideline 88.4', tag: 'electronic harbour beat', talk: ['High water at nine, bass at all hours.', 'The Port Authority reminds you that Breakwater is perfectly safe. They have reminded us four times today.', 'To whoever is wheelieing up Lantern Hill: the keeper has asked for your autograph and your insurer.', 'Traffic on Meridian Avenue is moving at the speed of a man looking for parking.', 'That was "Ballast". This is not.'] },
  { name: 'Saltstair FM', tag: 'songs from small rooms', talk: ['Saltstair FM, broadcasting from a cupboard above the chandlery.', 'Next up, a love song about a ferry timetable. It is mostly about waiting.', 'Lost on Netmaker Street: one glove, one oar, one sense of direction.', 'Odile Marsh called to say the published tide tables are wrong. We asked how wrong. She sent a spreadsheet.', 'If you can hear this under the viaduct, you have a better aerial than we do.'] },
];
const hz = (m: number): number => 440 * 2 ** ((m - 69) / 12);
interface Song { bpm: number; bars: number; chords: number[][]; bass: number[]; kick: string; snare: string; hat: string; lead: (number | 0)[]; swing: number; indie: boolean; loud: number }
const SONGS: Song[][] = [[], [
  { bpm: 112, bars: 24, chords: [[57, 60, 64, 71], [53, 57, 60, 67], [48, 55, 64, 71], [55, 59, 62, 69]], bass: [33, 29, 36, 31], kick: 'x...x...x...x...', snare: '....x.......x..x', hat: '..x...x...x...xx', lead: [76, 0, 0, 74, 0, 71, 0, 0, 72, 0, 0, 0, 69, 0, 67, 0], swing: 0.03, indie: false, loud: 1 },
  { bpm: 94, bars: 20, chords: [[50, 57, 60, 65], [46, 53, 57, 62], [48, 55, 58, 64], [45, 52, 60, 64]], bass: [26, 34, 36, 33], kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'x.xxx.x.x.xxx.x.', lead: [0, 0, 74, 0, 0, 0, 77, 0, 0, 76, 0, 0, 72, 0, 0, 0], swing: 0.09, indie: false, loud: 1 },
], [
  { bpm: 122, bars: 24, chords: [[52, 59, 64, 68], [49, 56, 61, 64], [45, 52, 57, 61], [47, 54, 59, 63]], bass: [40, 37, 33, 35], kick: 'x.....x.x.....x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', lead: [0, 0, 80, 0, 78, 0, 76, 0, 0, 0, 73, 0, 76, 0, 0, 0], swing: 0.02, indie: true, loud: 1 },
  { bpm: 88, bars: 18, chords: [[55, 59, 62, 67], [54, 57, 62, 66], [52, 55, 59, 64], [48, 55, 60, 64]], bass: [43, 38, 40, 36], kick: 'x.......x.x.....', snare: '....x.......x...', hat: '..x...x...x...x.', lead: [79, 0, 0, 0, 78, 0, 74, 0, 0, 0, 71, 0, 74, 0, 0, 0], swing: 0.08, indie: true, loud: 1 },
]];
export const CHASE: Song = { bpm: 134, bars: 8, chords: [[45, 52, 57, 60], [45, 52, 56, 59], [41, 48, 53, 60], [40, 47, 52, 56]], bass: [33, 33, 29, 28], kick: 'x..x..x.x..x..x.', snare: '....x.......x.xx', hat: 'xxxxxxxxxxxxxxxx', lead: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], swing: 0, indie: false, loud: 0.9 };
export const songCount = (s: number): number => SONGS[s]!.length;
const cache = new Map<string, Promise<AudioBuffer>>();
export function song(st: number, i: number): Promise<AudioBuffer> { const k = `${st}.${i}`; let p = cache.get(k); if (!p) cache.set(k, (p = compose(SONGS[st]![i]!))); return p; }

export async function compose(s: Song): Promise<AudioBuffer> {
  const six = 60 / s.bpm / 4, len = s.bars * 16 * six + 2.5, c = new OfflineAudioContext(2, Math.ceil(len * 32000), 32000), out = c.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 3; const mast = c.createGain(); mast.gain.value = 0.62 * s.loud; out.connect(mast).connect(c.destination);
  const verb = c.createConvolver(), ir = c.createBuffer(2, 32000 * 1.6, 32000); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 9500) * 0.5; } verb.buffer = ir; const send = c.createGain(); send.gain.value = 0.22; send.connect(verb).connect(out);
  const nb = c.createBuffer(1, 32000, 32000); { const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const G = (t: number, a: number, pk: number, dec: number, pan = 0, wet = false): GainNode => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + a + dec); const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(out); if (wet) p.connect(send); return g; };
  const osc = (type: OscillatorType, f: number, t: number, d: number, to: AudioNode, det = 0): OscillatorNode => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(t + d); return o; }, nz = (t: number, d: number, type: BiquadFilterType, f: number, to: AudioNode): void => { const n = c.createBufferSource(), q = c.createBiquadFilter(); n.buffer = nb; q.type = type; q.frequency.value = f; n.connect(q).connect(to); n.start(t, Math.random() * 0.4, d); };
  const strings = new Map<number, AudioBuffer>(), string = (m: number, t: number, v: number, pan: number): void => { let b = strings.get(m); if (!b) { b = c.createBuffer(1, SR * 1.6, SR); b.copyToChannel(pluck(hz(m), 1.6, 0.4), 0); strings.set(m, b); } const n = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); n.buffer = b; g.gain.value = v; p.pan.value = pan; n.connect(g).connect(p); p.connect(out); p.connect(send); n.start(t); };
  for (let bar = 0; bar < s.bars; bar++) {
    const ch = s.chords[(bar >> (s.indie ? 0 : 1)) % 4]!, bs = s.bass[(bar >> (s.indie ? 0 : 1)) % 4]!, T = bar * 16 * six, sec = bar / s.bars, drums = s === CHASE || bar >= 2 && !(sec > 0.6 && sec < 0.72), full = s === CHASE || bar >= 6, lead = bar >= 4 && (bar % 8 < 6);
    if (!s.indie && s !== CHASE && bar % 2 === 0) for (const [k, m] of ch.entries()) for (const d of [-7, 7]) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(380, T); f.frequency.linearRampToValueAtTime(full ? 1500 : 800, T + 16 * six); f.frequency.linearRampToValueAtTime(500, T + 32 * six); const g = G(T, 0.5, 0.05, 32 * six, (k - 1.5) * 0.35, true); f.connect(g); osc('sawtooth', hz(m), T, 33 * six, f, d); }
    for (let q = 0; q < 16; q++) {
      const t = T + q * six + (q % 2 ? s.swing * six * 4 : 0);
      if (drums && s.kick[q] === 'x') { const g = G(t, 0.002, s.indie ? 0.55 : 0.8, 0.22), o = osc('sine', 120, t, 0.26, g); o.frequency.exponentialRampToValueAtTime(44, t + 0.09); }
      if (drums && s.snare[q] === 'x') { nz(t, 0.2, s.indie ? 'bandpass' : 'highpass', s.indie ? 1900 : 1500, G(t, 0.001, s.indie ? 0.5 : 0.24, 0.15, 0.05, true)); osc('triangle', 190, t, 0.1, G(t, 0.001, 0.2, 0.08)); }
      if (drums && s.hat[q] === 'x') nz(t, 0.06, 'highpass', 8200, G(t, 0.001, q % 4 === 2 ? 0.12 : 0.06, 0.045, 0.25));
      if (s.indie ? q === 0 || q === 6 || q === 10 : s === CHASE ? q % 2 === 0 : [0, 3, 6, 10, 12].includes(q) && full) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = s.indie ? 1 : 6; f.frequency.setValueAtTime(s.indie ? 500 : 900, t); f.frequency.exponentialRampToValueAtTime(160, t + 0.2); f.connect(G(t, 0.004, 0.4, s.indie ? 0.42 : 0.2)); osc(s.indie ? 'triangle' : 'sawtooth', hz(bs + (q === 10 ? 12 : 0)), t, 0.5, f); }
      if (s.indie && [0, 3, 6, 8, 11, 14].includes(q)) { const up = q % 4 === 3, L = up ? [...ch].reverse() : ch; L.forEach((m, k) => string(m, t + k * 0.012, (q === 0 || q === 8 ? 0.3 : 0.2) * (full || q % 8 === 0 ? 1 : 0.6), -0.35 + k * 0.1)); }
      if (!s.indie && s !== CHASE && full) { const m = ch[(q * 3 + bar) % 4]! + 12 + (q % 8 > 5 ? 12 : 0); osc('square', hz(m), t, 0.12, G(t, 0.003, 0.028, 0.11, Math.sin(q * 1.3) * 0.7, true)); }
      const n = s.lead[(q + (bar % 4 === 3 ? 4 : 0)) % 16]!; if (n && lead) { const m = n + (bar % 4 === 2 ? -2 : 0); if (s.indie) string(m, t, 0.34, 0.35); else { const g = G(t, 0.012, 0.1, 0.5, 0.2, true); osc('triangle', hz(m), t, 0.55, g); osc('sine', hz(m) * 2.005, t, 0.4, g); } }
    }
  }
  return c.startRendering();
}
