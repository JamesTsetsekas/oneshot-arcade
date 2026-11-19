import type { Effect } from './session.ts'

export class Sound {
  private context: AudioContext | null = null
  private master: GainNode | null = null
  private ambience: GainNode | null = null
  private last: Record<string, number> = {}
  volume = .55
  unlock() {
    if (!this.context) {
      this.context = new AudioContext()
      this.master = this.context.createGain()
      this.master.gain.value = this.volume * .45
      this.master.connect(this.context.destination)
      this.ambience = this.context.createGain()
      this.ambience.gain.value = .07
      const filter = this.context.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 230
      this.ambience.connect(filter).connect(this.master)
      for (const [i, hz] of [42.8, 64.2, 86.04, 127.9].entries()) {
        const osc = this.context.createOscillator()
        osc.type = i < 2 ? 'triangle' : 'sine'
        osc.frequency.value = hz
        const gain = this.context.createGain()
        gain.gain.value = [.42, .20, .14, .06][i]
        osc.connect(gain).connect(this.ambience)
        osc.start()
      }
    }
    if (this.context.state === 'suspended') void this.context.resume()
  }
  adjust(value: number, danger: boolean, paused: boolean) {
    this.volume = value
    if (!this.context || !this.master || !this.ambience) return
    this.master.gain.setTargetAtTime(value * .45, this.context.currentTime, .13)
    this.ambience.gain.setTargetAtTime(paused ? .041 : danger ? .14 : .075, this.context.currentTime, .4)
  }
  event(e: Effect, pan = 0) {
    const c = this.context
    if (!c || !this.master || this.volume <= 0 || c.state !== 'running') return
    const time = c.currentTime
    if (time - (this.last[e.kind] ?? -1) < .072 || ['move', 'gold'].includes(e.kind)) return
    this.last[e.kind] = time
    const recipes: Record<string, [number, number, number, OscillatorType, number]> = {
      warn: [e.strong ? 110 : 216, 72, .29, 'triangle', .22],
      impact: [e.strong ? 168 : 112, 34, .105, 'triangle', .18],
      cast: [e.strong ? 240 : 170, 37, .17, 'sawtooth', .15],
      trail: [420, 117, .093, 'triangle', .11],
      death: [124, 36, .22, 'triangle', .14],
      loot: [590, 810, .31, 'sine', .17],
      heal: [248, 478, .33, 'sine', .15],
      level: [430, 680, .46, 'triangle', .17],
    }
    const recipe = recipes[e.kind]
    if (!recipe) return
    const [start, end, length, type, volume] = recipe
    const oscillator = c.createOscillator()
    const gain = c.createGain()
    const stereo = c.createStereoPanner()
    stereo.pan.value = Math.max(-.85, Math.min(.85, pan))
    oscillator.type = type
    oscillator.frequency.setValueAtTime(start, time)
    oscillator.frequency.exponentialRampToValueAtTime(end, time + length)
    gain.gain.setValueAtTime(.001, time)
    gain.gain.exponentialRampToValueAtTime(volume, time + .022)
    gain.gain.exponentialRampToValueAtTime(.001, time + length)
    oscillator.connect(gain).connect(stereo).connect(this.master)
    oscillator.start()
    oscillator.stop(time + length + .01)
    oscillator.onended = () => stereo.disconnect()
  }
}

