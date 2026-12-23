// Error paths: no WebGL 2, damaged saves, blocked storage, browser zoom.
import { open } from './lib.mjs';
const url = process.argv[2] ?? 'http://localhost:5910/?dev';
{ const o = await open(1280, 720, 'about:blank'); await o.p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; }); await o.p.goto(url); await o.p.waitForSelector('.fatal', { timeout: 15000 }).catch(() => console.log('no fatal screen')); await o.shot('e_webgl'); console.log('webgl:', await o.p.textContent('#ui h1')); await o.done(); }
{ const o = await open(1280, 720, 'about:blank'); await o.p.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get() { throw new Error('blocked'); } }); }); await o.p.goto(url); await o.menu(); console.log('blocked storage:', await o.p.textContent('.warn')); await o.done(); }
{
  const o = await open(1280, 720, url), ev = (f) => o.p.evaluate(f); await o.menu(); await ev(() => window.__ashfall.start('veil', 5)); await o.game();
  await ev(async () => { const rt = window.__ashfall.rt, c = rt.session.char; c.gold = 77; await rt.repo.save(c); await rt.repo.save(c); const e = await rt.repo.store.get('c:' + c.id); await rt.repo.store.commit({ ['c:' + c.id]: { ...e, sum: 'zz' }, 'c:lost': { v: 3, at: 1, sum: 'x', body: '{}' } }); rt.repo.save = async () => {}; });
  await o.p.reload(); await o.menu(); await o.p.click('text=Characters'); await o.p.waitForTimeout(300); await o.shot('e_saves'); console.log('recovered:', (await o.p.$$('.charrow .warn')).length); await o.p.click('.charrow .btn:has-text("Play")'); await o.game(); console.log('gold', await ev(() => window.__ashfall.rt.session.char.gold)); await o.done();
}
{ const o = await open(853, 480, url, { deviceScaleFactor: 1.5 }); await o.menu(); await o.p.evaluate(() => window.__ashfall.start('cinder', 5)); await o.game(); await o.p.keyboard.press('i'); await o.p.waitForTimeout(400); await o.shot('e_zoom150'); await o.done(); }
