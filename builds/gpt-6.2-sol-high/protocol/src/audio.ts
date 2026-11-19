import { canSee, distance, type Vec } from './map.ts'
import { eye, type Agent, type Cue } from './simulation.ts'

export class AudioDesk {
  context?: AudioContext
  master?: GainNode
  noise?: AudioBuffer
  level = .65
  enable() {
    if (!this.context) {
      const audio = new AudioContext()
      this.context = audio
      this.master = audio.createGain()
      this.master.gain.value = this.level
      this.master.connect(audio.destination)
      const noise = this.noise = audio.createBuffer(1, audio.sampleRate * .45, audio.sampleRate)
      const data = noise.getChannelData(0)
      let mixed = 0
      for (let i = 0; i < data.length; i++) {
        mixed = .25 * mixed + .75 * (Math.random() * 2 - 1)
        data[i] = mixed
      }
    }
    if (this.context.state === 'suspended') void this.context.resume()
  }

  change(value: number) {
    this.level = value
    if (this.master) this.master.gain.value = value
  }

  private envelope(gain: GainNode, volume: number, duration: number) {
    const time = this.context!.currentTime
    gain.gain.setValueAtTime(Math.max(.001, volume), time)
    gain.gain.exponentialRampToValueAtTime(.001, time + duration)
  }

  pulse(freq: number, end: number, length: number, gain: number, channel?: AudioNode, type: OscillatorType = 'sine') {
    if (!this.context || !this.master || this.level === 0) return
    const audio = this.context
    const tone = audio.createOscillator()
    const amp = audio.createGain()
    tone.type = type
    tone.frequency.setValueAtTime(freq, audio.currentTime)
    tone.frequency.exponentialRampToValueAtTime(end, audio.currentTime + length)
    this.envelope(amp, gain, length)
    tone.connect(amp).connect(channel ?? this.master)
    tone.start()
    tone.stop(audio.currentTime + length + .005)
  }

  private crack(freq: number, length: number, gain: number, channel: AudioNode) {
    const audio = this.context!
    const source = audio.createBufferSource()
    source.buffer = this.noise!
    const filter = audio.createBiquadFilter()
    const amp = audio.createGain()
    filter.type = 'lowpass'
    filter.frequency.value = freq
    this.envelope(amp, gain, length)
    source.connect(filter).connect(amp).connect(channel)
    source.start()
    source.stop(audio.currentTime + length + .005)
  }

  play(event: Cue, listener: Agent) {
    if (!this.context || !this.master || this.level === 0 || event.kind === 'down') return
    const audio = this.context
    const from = event.kind === 'shot' ? event.from : event.at
    const own = 'source' in event && event.source === listener.id
    const range = distance(from, listener)
    const isStep = event.kind === 'step' || event.kind === 'reload'
    if ((range > 61 || isStep && range > 20) || own && event.kind === 'step') return
    const atten = own ? 1 : Math.max(.10, 1 - range / (isStep ? 22 : 62)) ** 2
    const source: Vec = { ...from, y: Math.max(.2, from.y) }
    const muffled = !own && !canSee(eye(listener), source)
    const pan = audio.createStereoPanner()
    const dx = from.x - listener.x, dz = from.z - listener.z
    pan.pan.value = own ? 0 : (dx * Math.cos(listener.yaw) - dz * Math.sin(listener.yaw)) / Math.max(1, range) * .91
    pan.connect(this.master)
    setTimeout(() => pan.disconnect(), 900)
    const gain = atten * (muffled ? .57 : 1)
    if (event.kind === 'shot') {
      const heavy = event.weapon === 'sable'
      this.crack(muffled ? 660 : heavy ? 2200 : 3650, heavy ? .30 : .16, gain * .64, pan)
      this.pulse(heavy ? 143 : 175, 45, .17, gain * .29, pan, 'triangle')
      if (own && event.hit) this.pulse(event.head ? 1360 : 960, 510, .095, .26, pan)
    } else if (event.kind === 'step') this.crack(muffled ? 440 : 980, .10, gain * .28, pan)
    else if (event.kind === 'reload') {
      this.crack(1700, .16, gain * .2, pan)
      this.pulse(620, 170, .07, gain * .12, pan, 'triangle')
    } else if (event.kind === 'beep') this.pulse(960, 873, .14, Math.max(gain * .36, .08), pan, 'triangle')
    else if (event.kind === 'bloom') this.crack(1050, .39, gain * .49, pan)
    else if (event.kind === 'burst') this.crack(600, .39, gain * .8, pan)
    else this.pulse(event.kind === 'arm' ? 390 : 840, event.kind === 'arm' ? 820 : 360, .36, .42, pan, 'triangle')
  }
}
