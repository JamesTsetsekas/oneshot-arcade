// Is there a real signal on the way to the speakers? Taps every node that connects to a destination.
import { open } from './lib.mjs';
const o = await open(1280, 720, 'about:blank'), { p } = o;
await p.addInitScript(() => { const c = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...a) { if (d instanceof AudioDestinationNode && !window.__an && this.context instanceof AudioContext) { window.__an = this.context.createAnalyser(); window.__an.fftSize = 2048; c.call(this, window.__an); window.__ctx = this.context; } return c.call(this, d, ...a); }; });
await p.goto(process.argv[2] ?? 'http://localhost:5910/?dev'); await o.menu();
const rms = (n) => p.evaluate(async (n) => { const v = new Float32Array(2048); let peak = 0, sum = 0; for (let i = 0; i < n; i++) { window.__an.getFloatTimeDomainData(v); let s = 0; for (const x of v) { s += x * x; peak = Math.max(peak, Math.abs(x)); } sum += Math.sqrt(s / 2048); await new Promise((r) => setTimeout(r, 40)); } return { rms: +(sum / n).toFixed(4), peak: +peak.toFixed(3), state: window.__ctx.state }; }, n);
await p.mouse.click(1100, 100); await p.click('text=Credits'); await p.waitForTimeout(1500); await p.keyboard.press('Escape'); console.log('menu', JSON.stringify(await rms(40)));
await p.evaluate(() => window.__ashfall.start('cinder')); await o.game(); await p.evaluate(async () => { const s = window.__ashfall.rt.session; s.char.level = 6; s.char.skillPts = 5; s.char.quests.main = 1; await s.enter('march'); window.__ashfall.bot(true); }); await p.waitForTimeout(7000); console.log('combat', JSON.stringify(await rms(120)));
await p.evaluate(() => window.__ashfall.rt.setSettings({ master: 0 })); await p.waitForTimeout(800); console.log('muted', JSON.stringify(await rms(20)));
await o.done();
