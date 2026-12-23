// Shared launcher for the browser checks. Set CHROME_PATH to a Chrome or headless-shell binary if Playwright has none installed.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

export async function open(w = 1280, h = 720, url = 'http://localhost:5910/?dev', ctxOpt = {}) {
  mkdirSync('.tmp/s', { recursive: true });
  const b = await chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });
  const cx = await b.newContext({ viewport: { width: w, height: h }, ...ctxOpt }), p = await cx.newPage(), logs = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(m.text().slice(0, 900)); });
  p.on('pageerror', (e) => logs.push(`PAGEERR ${e.message}\n${(e.stack ?? '').slice(0, 600)}`));
  p.on('request', (r) => { if (!/^(http:..localhost[:/]|blob:|data:|about:)/.test(r.url())) logs.push('OFF-ORIGIN ' + r.url()); });
  await p.goto(url);
  return {
    b, cx, p, logs,
    shot: (n) => p.screenshot({ path: `.tmp/s/${n}.png` }),
    menu: () => p.waitForSelector('.menu-s', { timeout: 25000 }),
    game: () => p.waitForFunction(() => { const s = window.__ashfall?.rt.session; return s?.world && !s.loading && document.querySelector('.hud'); }, null, { timeout: 25000 }),
    fps: () => p.evaluate(async () => { const r = window.__ashfall.rt, a = r.frames, t = performance.now(); await new Promise((q) => setTimeout(q, 1000)); return Math.round(((r.frames - a) * 1000) / (performance.now() - t)); }),
    done: async () => { console.log([...new Set(logs)].slice(0, 8).join('\n') || 'no console errors'); await b.close(); },
  };
}
