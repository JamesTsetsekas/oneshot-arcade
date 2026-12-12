import { dist, clamp, angle } from './data'
import { Event, Unit } from './sim'
export class AudioBus {
  ctx?: AudioContext
  buf?: AudioBuffer
  vol?: GainNode
  active = 0
  start(volume: number) {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext()),
        gain = (this.vol = c.createGain()),
        limiter = c.createDynamicsCompressor()
      gain.connect(limiter)
      limiter.connect(c.destination)
      this.buf = c.createBuffer(1, c.sampleRate, c.sampleRate)
      const data = this.buf.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    this.vol!.gain.value = volume * 0.55
    void this.ctx.resume()
  }
  play(e: Event, u: Unit) {
    const c = this.ctx
    if (!c || !this.buf) return
    const local = e.who === 0,
      d = dist(e.at, u),
      p = local ? 0 : Math.sin(angle(Math.atan2(e.at.x - u.x, e.at.z - u.z) - u.yaw))
    const sound = (hz: number, end: number, length: number, amp: number, noise = false, delay = 0) => {
      if (this.active >= 42) return
      const t = c.currentTime + delay,
        g = c.createGain(),
        pan = c.createStereoPanner()
      const src = noise ? c.createBufferSource() : c.createOscillator()
      let freq: AudioParam
      if (src instanceof OscillatorNode) {
        src.type = 'sine'
        freq = src.frequency
        src.connect(g)
      } else {
        src.buffer = this.buf!
        const filter = c.createBiquadFilter()
        filter.type = 'lowpass'
        freq = filter.frequency
        src.connect(filter)
        filter.connect(g)
      }
      freq.setValueAtTime(hz, t)
      freq.exponentialRampToValueAtTime(end, t + length)
      g.gain.setValueAtTime(0.0001, t)
      g.gain.linearRampToValueAtTime(amp * (local ? 1 : clamp(5 / (d + 2))), t + 0.003)
      g.gain.exponentialRampToValueAtTime(0.0001, t + length)
      pan.pan.value = p
      g.connect(pan)
      pan.connect(this.vol!)
      this.active++
      src.onended = () => this.active--
      src.start(t)
      src.stop(t + length)
    }
    if (e.type === 'shot') {
      const n = local ? u.gunId : 1
      sound(local ? 8100 : 2500, 220, 0.235, 1.04, true)
      sound(185 + n * 12, 39, 0.155, 0.53)
      sound(2400, 320, 0.43, 0.34, true, 0.057)
      sound(5100, 1200, 0.062, 0.47, true, 0.038)
    } else if (e.type === 'blast') {
      sound(130, 25, 0.78, 1.1)
      sound(5000, 160, 0.95, 1.2, true)
    } else if (e.type === 'step' && (local || d < 14)) {
      sound(580, 95, 0.126, 0.39, true)
      sound(89, 47, 0.08, 0.08)
    } else if (local) {
      if (e.type === 'hit' || e.type === 'kill') {
        sound(1320, 1050, 0.095, 0.24)
        sound(4400, 2500, 0.086, 0.28, true)
        if (e.type === 'kill') sound(790, 360, 0.28, 0.42, false, 0.065)
      }
      if (e.type === 'ready' || e.type === 'support' || e.type === 'start') {
        ;[456, 682, 912].forEach((f, i) => sound(f, f, 0.26, 0.2, false, i * 0.087))
      }
      if (e.type === 'hurt') sound(255, 50, 0.28, 0.38)
      if (e.type === 'swap' || e.type === 'reload') {
        sound(4400, 310, 0.093, 0.42, true)
        sound(1450, 110, 0.14, 0.36, true, 0.09)
      }
    }
  }
}
