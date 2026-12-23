import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright-core';

export const PREFIX = '/games/shardfront/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };

/** Serves dist/ under a sub-path only, so any root-absolute URL in the build fails loudly. */
export function serve(port) {
  const s = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = normalize(path.slice(PREFIX.length) || 'index.html');
    if (!path.startsWith(PREFIX) || file.startsWith('..')) { res.writeHead(404).end(); return; }
    try { const b = await readFile(join('dist', file)); res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
  });
  return new Promise((ok, fail) => s.on('error', fail).listen(port, '127.0.0.1', () => ok(s)));
}

export const launch = () => chromium.launch({ channel: process.env.BROWSER_CHANNEL ?? 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });

export async function open(ctx, url, seed) {
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  p.errors = [];
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') p.errors.push(m.text().slice(0, 300)); });
  p.on('pageerror', (e) => p.errors.push(`uncaught: ${e.message}`));
  p.on('response', (r) => { if (r.status() >= 400) p.errors.push(`${r.status()} ${r.url()}`); });
  // Fixed random source: the match seed (and so the AI opponent) is the same on every run.
  if (seed !== undefined) await p.addInitScript((v) => { Math.random = () => { v = (v * 16807) % 2147483647; return v / 2147483647; }; }, seed);
  await p.goto(url);
  return p;
}
export async function until(f, ms = 20000, every = 100) {
  const t = Date.now();
  for (;;) { const v = await f(); if (v) return v; if (Date.now() - t > ms) return false; await new Promise((r) => setTimeout(r, every)); }
}
export const ready = (p) => until(() => p.evaluate(() => (window.shardfront?.icons.size ?? 0) > 0), 20000);

/** Collects named results; a check never throws past its own part. */
export function recorder(part) {
  const list = [];
  const check = (name, ok, detail = '') => { list.push({ part, name, ok: !!ok, detail: String(detail) }); console.log(`${ok ? 'ok  ' : 'FAIL'} [${part}] ${name}${detail !== '' ? `: ${detail}` : ''}`); return !!ok; };
  return { list, check };
}

/** Acts only through real mouse and keyboard events. State is read back through ?check. */
export function driver(p) {
  const NEUTRAL = { 200: 'ore', 201: 'vent', 202: 'pylon', 203: 'pod', 204: 'barrier' };
  const D = {
    sleep: (ms) => p.waitForTimeout(ms),
    find: (sel) => p.evaluate(([sel, N]) => {
      const g = window.shardfront;
      const out = [];
      for (const v of g.world.views.values()) {
        const id = v.def?.id ?? N[v.type];
        const kind = sel.id === id || (sel.worker && v.def?.worker) || (sel.army && v.def?.kind === 'unit' && !v.def.worker);
        if (!kind || (v.def && (sel.foe ? v.owner === g.world.me : !g.world.mine(v)))) continue;
        const s = g.renderer.project(v);
        out.push({ id: v.id, type: id, x: s.x, y: s.y, on: s.on, wx: v.x, wz: v.z, done: !!(v.flags & 512), order: v.order });
      }
      return out;
    }, [sel, NEUTRAL]),
    hud: () => p.evaluate(() => { const g = window.shardfront; const h = g.hud.get(); return { ore: h.ore, flux: h.flux, used: h.used, cap: h.cap, army: h.army, workers: h.workers, idle: h.idle, tick: g.world.tick, techs: g.world.hud?.techs.length ?? 0, sel: [...g.input.selection].map((id) => g.world.views.get(id)?.def?.id), card: h.card.map((c) => ({ id: c.id, off: !!c.why })), queue: h.queue.length }; }),
    ui: () => p.evaluate(() => { const g = window.shardfront; const u = g.ui.get(); return { screen: u.screen, pause: u.pause, banner: u.banner, mode: u.mode, notice: u.notice, gpu: u.gpu }; }),
    speed: (v) => p.evaluate((n) => window.shardfront.send({ t: 'speed', v: n }), v),
    map: async (x, z, o = {}) => { const b = await p.locator('.minimap canvas').boundingBox(); await p.mouse.click(b.x + (x / 160) * b.width, b.y + (z / 160) * b.height, o); await p.waitForTimeout(o.settle ?? 60); },
    look: (x, z) => D.map(x, z, { settle: 420 }),
    at: (x, z) => p.evaluate(([a, b]) => window.shardfront.renderer.project({ x: a, z: b, y: 0, def: null, size: 0.01 }), [x, z]),
    clickAt: async (x, z, o = {}) => { const s = await D.at(x, z); await p.mouse.move(s.x, s.y, { steps: 2 }); await p.waitForTimeout(60); await p.mouse.click(s.x, s.y, o); await p.waitForTimeout(40); },
    click: async (v, o = {}) => { if (!v) return; await p.mouse.move(v.x, v.y); await p.waitForTimeout(40); await p.mouse.click(v.x, v.y, o); await p.waitForTimeout(40); },
    box: async (list, pad = 14) => {
      const xs = list.map((a) => a.x);
      const ys = list.map((a) => a.y);
      await p.mouse.move(Math.min(...xs) - pad, Math.min(...ys) - pad);
      await p.mouse.down();
      await p.mouse.move(Math.max(...xs) + pad, Math.max(...ys) + pad, { steps: 4 });
      await p.mouse.up();
      await p.waitForTimeout(80);
    },
    key: async (k) => { await p.keyboard.press(k); await p.waitForTimeout(35); },
    shot: (path) => p.screenshot({ path }),
  };
  return D;
}
