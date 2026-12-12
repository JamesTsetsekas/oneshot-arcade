import type { Event } from './sim'
import { dist } from './data'
export class AudioBus {
  ctx?: AudioContext
  enabled = true
  last = 0
  wake() {
    if (!this.enabled) return
    this.ctx ??= new AudioContext()
    if (this.ctx.state === 'suspended') this.ctx.resume()
  }
  tone(hz: number, to: number, length: number, vol = 0.045, type: OscillatorType = 'sine', delay = 0) {
    const c = this.ctx
    if (!this.enabled || !c) return
    const o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime + delay
    o.type = type
    o.frequency.setValueAtTime(hz, t)
    o.frequency.exponentialRampToValueAtTime(to, t + length)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    o.connect(g).connect(c.destination)
    o.start(t)
    o.stop(t + length)
  }
  chord(up = true) {
    for (let i = 0; i < 4; i++) {
      const hz = (up ? [392, 494, 587, 784] : [440, 392, 330, 220])[i]
      this.tone(hz, hz, 0.8, 0.06, 'triangle', i * 0.12)
    }
  }
  play(e: Event, player: { x: number; z: number }) {
    if (dist(e.p, player) > 17) return
    if (e.kind === 'level' || e.kind === 'buy') this.chord()
    if (e.kind === 'cast') this.tone(280, 870, 0.31, 0.04, 'triangle')
    if (e.kind === 'death') this.tone(132, 34, 0.43, 0.056, 'triangle')
    if (e.kind === 'spell' || e.kind === 'line') this.tone(390, 52, 0.24, 0.042, 'triangle')
    if (e.kind === 'text' && performance.now() > this.last) {
      this.last = performance.now() + 110
      this.tone(172, 44, 0.15, 0.065, 'triangle')
      this.tone(1250, 380, 0.08, 0.017)
    }
  }
}
