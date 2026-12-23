import { mkdirSync, writeFileSync } from 'node:fs';
import { driver, launch, open, PREFIX, ready, serve, until } from './check/lib.mjs';
import { skirmish } from './check/skirmish.mjs';

/**
 * Produces the delivery captures from the production build, headless:
 *   npm run build && node tools/capture.mjs [debug | loop]
 * loop   oneshot/gameplay-loop.webm, a whole scripted skirmish from the setup screen to the results
 * debug  oneshot/debug-*.jpg, navigation and fog overlays with the performance panel open
 */
const only = process.argv[2];
const PORT = only === 'debug' ? 5907 : 5906;
mkdirSync('oneshot/check', { recursive: true });
const server = await serve(PORT);
const base = `http://127.0.0.1:${PORT}${PREFIX}`;
const browser = await launch();

/** Records what the page shows, HUD included, as timed JPEG frames. */
async function record(p) {
  const cdp = await p.context().newCDPSession(p);
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => { frames.push({ t: f.metadata.timestamp, data: f.data }); void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 78, maxWidth: 1280, maxHeight: 720, everyNthFrame: 4 });
  return { frames, stop: () => cdp.send('Page.stopScreencast') };
}
/** Encodes the frames with the browser's own recorder, so no external encoder is needed. */
async function encode(frames, file, speed) {
  const p = await (await browser.newContext()).newPage();
  await p.goto('about:blank');
  await p.evaluate(() => { window.q = []; const c = document.createElement('canvas'); c.width = 1280; c.height = 720; document.body.append(c); window.g = c.getContext('2d'); window.chunks = []; const r = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 2_200_000 }); r.ondataavailable = (e) => window.chunks.push(e.data); window.rec = r; });
  for (let i = 0; i < frames.length; i += 60) await p.evaluate(async (l) => { for (const f of l) window.q.push({ t: f.t, b: await (await fetch(`data:image/jpeg;base64,${f.data}`)).blob() }); }, frames.slice(i, i + 60));
  const b64 = await p.evaluate(async (k) => {
    const { q, g, rec } = window;
    rec.start(1000);
    const t0 = performance.now();
    for (const f of q) {
      const at = ((f.t - q[0].t) * 1000) / k;
      const wait = at - (performance.now() - t0);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      else if (wait < -120) continue;
      const m = await createImageBitmap(f.b);
      g.drawImage(m, 0, 0, 1280, 720);
      m.close();
    }
    await new Promise((r) => { rec.onstop = r; rec.stop(); });
    const u = new Uint8Array(await new Blob(window.chunks).arrayBuffer());
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return btoa(s);
  }, speed);
  writeFileSync(file, Buffer.from(b64, 'base64'));
  console.log(`${file}: ${frames.length} frames, ${(b64.length * 0.75 / 1e6).toFixed(1)} MB`);
}

if (only !== 'debug') {
  let tape;
  await skirmish(browser, base, 'oneshot/check', async (p) => { tape = await record(p); return tape.stop; });
  await encode(tape.frames, 'oneshot/gameplay-loop.webm', 1.6);
}
if (only !== 'loop') {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const p = await open(ctx, `${base}?check&debug`, 7);
  const d = driver(p);
  await ready(p);
  await p.evaluate(() => window.shardfront.startSkirmish({ faction: 'chorus', foe: 'helix', difficulty: 'normal', seed: 10 }));
  await until(async () => (await d.hud()).tick > 10);
  await d.click((await d.find({ id: 'glimmerwing' }))[0]);
  await d.map(60, 100, { button: 'right' });
  await d.speed(8);
  await d.sleep(2500);
  await d.speed(1);
  await d.look(46, 112);
  for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, 240); await d.sleep(80); }
  await d.key('Backquote');
  await d.sleep(4500);
  for (const [label, file] of [['Navigation', 'debug-navigation'], ['Fog', 'debug-fog']]) {
    await p.locator('.dev').getByRole('button', { name: label }).click();
    await d.sleep(900);
    await d.shot(`oneshot/${file}.jpg`);
    console.log(`oneshot/${file}.jpg`);
  }
}
await browser.close();
server.close();
