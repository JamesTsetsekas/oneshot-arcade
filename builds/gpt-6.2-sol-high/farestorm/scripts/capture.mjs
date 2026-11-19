import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';

process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.cache', 'browsers');
const { chromium } = await import('playwright');
const prefix = '/play/gpt-6.2-sol-high/farestorm/';
const dist = resolve('dist');
const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    if (!pathname.startsWith(prefix)) throw new Error('Outside mount');
    const file = resolve(dist, pathname.slice(prefix.length) || 'index.html');
    if (!file.startsWith(dist + sep)) throw new Error('Outside dist');
    res.writeHead(200, { 'Content-Type': type[extname(file)] ?? 'application/octet-stream' });
    res.end(await readFile(file));
  } catch {
    if (!res.headersSent) res.writeHead(404);
    res.end();
  }
});
let port;
for (let p = 5770; p < 5780; p++) {
  try {
    await new Promise((done, fail) => {
      server.once('error', fail);
      server.listen(p, '127.0.0.1', () => { server.removeListener('error', fail); done(); });
    });
    port = p;
    break;
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
  }
}
if (!port) throw new Error('Ports 5770–5779 are occupied');
const url = 'http://127.0.0.1:' + port + prefix;
let browser;
try {
  const preview = process.argv.includes('--preview');
  const screenshots = 'oneshot';
  await mkdir(screenshots, { recursive: true });
  browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--num-raster-threads=2', ...(process.env.FARESTORM_SWIFT === '1' ? ['--use-angle=swiftshader'] : [])] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(50000);
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error('Page error:', e.message); });
  page.on('console', m => { if (m.type() === 'error') console.error('Browser:', m.text()); });
  const distance = () => page.locator('[data-distance]').textContent().then(Number);
  const waitFor = async (condition, label, timeout = 8000) => {
    const stopAt = Date.now() + timeout;
    while (Date.now() < stopAt) {
      if (await condition()) return;
      await sleep(30);
    }
    throw new Error('Timed out: ' + label + '. ' + (await page.locator('.app').innerText()).slice(0, 430));
  };
  const start = page.getByRole('button', { name: /Start arcade shift/ });
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 150000 });
  try { await start.waitFor({ timeout: 150000 }); }
  catch (error) { console.error('Boot state:', (await page.locator('body').innerText()).slice(0, 350)); throw error; }
  await page.evaluate(() => document.fonts.ready);
  await sleep(800);
  await page.screenshot({ path: screenshots + '/garage.png' });
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('dialog', { name: 'settings' }).waitFor();
  await page.getByRole('combobox', { name: 'Traffic' }).selectOption('18');
  await page.getByRole('button', { name: 'Close' }).click();
  await start.click();
  await page.locator('[data-clock]').waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('heading', { name: 'Shift paused' }).waitFor();
  const paused = await page.locator('[data-clock]').textContent();
  await sleep(1250);
  assert.equal(await page.locator('[data-clock]').textContent(), paused);
  await page.keyboard.press('Escape');
  await page.keyboard.press('m');
  await page.locator('.map.expanded').waitFor();
  await page.keyboard.press('m');
  await page.keyboard.press('c');
  await page.getByText('FAR CHASE', { exact: true }).waitFor();
  await page.keyboard.press('c');
  await page.getByText('BUMPER', { exact: true }).waitFor();
  await page.keyboard.press('c');
  await page.getByText('GALEPORT', { exact: true }).waitFor();
  if (preview) {
    await page.screenshot({ path: screenshots + '/preview.png' });
  } else {
    const driveTo = (task) => page.evaluate(async (task) => {
      const number = (attr) => Number(document.querySelector('[' + attr + ']')?.textContent);
      const completed = () => task === 'pickup'
        ? !!document.querySelector('.patience')
        : document.querySelector('.score-block small')?.textContent === '01 FARE';
      const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
      const next = () => new Promise(resolve => requestAnimationFrame(resolve));
      const until = async (condition, budget) => {
        const deadline = performance.now() + budget;
        do { await next(); } while (!condition() && performance.now() < deadline);
        return condition();
      };
      const signed = () => {
        const heading = parseFloat(document.querySelector('.nav-arrow')?.style.transform.slice(7) ?? '0');
        return Math.cos(heading * Math.PI / 180) * number('data-distance');
      };
      if (task === 'pickup') {
        key('keydown', 'KeyW');
        await until(() => number('data-distance') <= 6, 12000);
        key('keyup', 'KeyW');
      } else {
        key('keydown', 'KeyW');
        await until(() => number('data-distance') <= 9, 12000);
        key('keyup', 'KeyW');
      }
      key('keydown', 'KeyS');
      key('keydown', 'Space');
      await until(() => completed() || number('data-speed') <= 1, 5500);
      key('keyup', 'KeyS');
      key('keyup', 'Space');
      for (let attempt = 0; attempt < 8 && !completed(); attempt++) {
        const code = signed() < 0 ? 'KeyS' : 'KeyW';
        key('keydown', code);
        await until(() => completed() || number('data-speed') >= 18 || number('data-distance') <= 2, 3000);
        key('keyup', code);
        key('keydown', 'Space');
        await until(() => completed() || number('data-speed') <= 1, 3000);
        key('keyup', 'Space');
      }
      return completed();
    }, task);
    assert.ok(await driveTo('pickup'), 'Mika boarded after a complete stop');
    await page.getByText('Mika boarded', { exact: true }).waitFor();
    await sleep(700);
    if (!process.argv.includes('--keep-screenshot')) {
      await page.keyboard.down('w');
      await waitFor(async () => await distance() <= 48, 'approach ferry');
      await page.keyboard.up('w');
      await page.screenshot({ path: screenshots + '/screenshot.png' });
    }
    assert.ok(await driveTo('drop'), 'Fare delivered after a complete stop');
    const results = page.getByRole('heading', { name: /Clocked out/ });
    const receipt = page.locator('.notice.fare');
    let award = 'See results';
    if (await receipt.isVisible()) {
      award = await receipt.innerText();
      assert.match(award, /\+[1-4] SEC/);
      await page.screenshot({ path: screenshots + '/fare-complete.png' });
    }
    await results.waitFor({ timeout: 220000 });
    await page.screenshot({ path: screenshots + '/results.png' });
    assert.match(await page.locator('.result-metrics').innerText(), /FARES\s+1/);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('farestorm.local.v1')));
    assert.ok(saved.best >= 550);
    await page.getByRole('button', { name: /Run it back/ }).click();
    await page.locator('[data-clock]').waitFor();
    assert.match(await page.locator('.score-block').innerText(), /00 FARES/);
    await waitFor(() => page.evaluate(() => !!navigator.serviceWorker.controller), 'service worker controls game');
    await context.setOffline(true);
    await page.reload();
    await start.waitFor({ timeout: 25000 });
    await start.click();
    await page.locator('[data-clock]').waitFor();
    assert.equal(errors.length, 0);
    console.log('Verified keyboard pickup and delivery, pause clock, maps/cameras, payout, rank, saved best, retry and offline reload.');
    console.log('Payout:', award.replaceAll('\n', ' | '), 'Best:', saved.best);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await sleep(500);
  assert.equal(await page.locator('.game-canvas').evaluate(canvas => canvas.clientWidth), 1280);
  console.log((preview ? 'Preview' : 'Production gameplay capture') + ' succeeded at ' + url + ' (1440×900; resize to 1280×720).');
} finally {
  await browser?.close();
  await new Promise(done => server.close(done));
}
