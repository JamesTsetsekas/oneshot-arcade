import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
const base = '/play/gpt-6.3-astra-high/meridian/'
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost').pathname
    if (!url.startsWith(base) || url.includes('..')) throw Error()
    const name = url.slice(base.length) || 'index.html'
    const content = await readFile('dist/' + name)
    res.writeHead(200, {
      'Content-Type':
        {
          js: 'text/javascript',
          css: 'text/css',
          html: 'text/html',
          woff2: 'font/woff2',
          svg: 'image/svg+xml',
          json: 'application/json',
          webmanifest: 'application/manifest+json',
        }[name.split('.').at(-1)] || 'application/octet-stream',
    })
    res.end(content)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
await new Promise((r) => server.listen(5860, '127.0.0.1', r))
let browser
try {
  browser = await chromium.launch({
    channel: process.env.CHANNEL || 'msedge',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--no-first-run'],
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('console', (m) => {
    if (!m.text().includes('GPU stall')) console.log(m.type(), m.text().slice(0, 500))
  })
  page.on('pageerror', (e) => console.log('ERROR', e.message, e.stack?.slice(0, 700)))
  await page.addInitScript(() => {
    let time = 1000
    Object.defineProperty(performance, 'now', { value: () => time })
    window.stepFrame = (ms) =>
      new Promise((resolve) => {
        time += ms
        requestAnimationFrame(() => resolve())
      })
  })
  await page.goto('http://127.0.0.1:5860' + base, { waitUntil: 'load', timeout: 90000 })
  await page.waitForSelector('#hud:not([hidden])', { timeout: 65000 })
  await page.evaluate(() => document.fonts.ready)
  const sleep = (n) => page.waitForTimeout(n)
  const shot = async (name) => {
    await page.screenshot({ path: 'oneshot/' + name + '.png', timeout: 90000 })
    console.log(
      name,
      (await page.locator('#hud').isVisible())
        ? await page.locator('#hud').innerText()
        : await page.locator('#overlay').innerText(),
    )
  }
  const ticks = async (count) => {
    while (count > 0) {
      const amount = Math.min(9, count)
      await page.evaluate((ms) => window.stepFrame(ms), (amount * 1000) / 60)
      count -= amount
    }
  }
  const input = async (key, n) => {
    await page.keyboard.down(key)
    await ticks(n)
    await page.keyboard.up(key)
  }
  await sleep(1200)
  await shot('screenshot')
  await page.keyboard.press('e')
  await ticks(30)
  await shot('riding')
  await page.keyboard.press('m')
  await sleep(150)
  await shot('map')
  await page.keyboard.press('m')
  await input('w', 210)
  await shot('coast')
  await input('w', 159)
  await input('s', 68)
  await input('a', 54)
  await input('w', 298)
  await input('s', 92)
  await shot('arrival')
  await page.keyboard.press('e')
  await page.waitForSelector('.grade', { timeout: 6000 })
  await shot('receipt')
  await page.keyboard.press('Enter')
  await page.reload({ timeout: 90000 })
  await page.waitForSelector('#hud:not([hidden])', { timeout: 65000 })
  await ticks(12)
  await shot('resumed')
  if (
    !(await page
      .locator('#tag')
      .innerText()
      .then((s) => s.includes('FREE ROAM')))
  )
    throw Error('save failed')
  await page.keyboard.press('p')
  await page.locator('[data-id=recovery]').click()
  await ticks(1)
  await shot('recovery')
  await page.keyboard.press('p')
  await page.locator('[data-id=abandon]').click()
  await page.keyboard.press('p')
  await page.locator('[data-id=race]').click()
  await page.keyboard.press('e')
  await input('w', 120)
  await shot('circuit')
  await page.reload({ timeout: 90000 })
  await page.waitForSelector('#hud:not([hidden])', { timeout: 65000 })
  await input('s', 268)
  await page.keyboard.press('e')
  await ticks(42)
  await shot('theft')
  await page.reload({ timeout: 90000 })
  await page.waitForSelector('#hud:not([hidden])', { timeout: 65000 })
  await page.keyboard.press('p')
  await page.locator('[data-id=signal]').click()
  await page.keyboard.press('e')
  await input('w', 180)
  await shot('patrol')
  await input('w', 140)
  await input('s', 90)
  await ticks(320)
  await shot('search')
  await ticks(305)
  await shot('escaped')
  if (
    (await page.locator('#alert').textContent()) !== '' ||
    !(await page.locator('h1').innerText()).includes('SIGNAL')
  )
    throw Error('Escape failed')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 })
  await page.context().setOffline(true)
  await page.reload({ timeout: 65000 })
  await page.waitForSelector('#hud:not([hidden])', { timeout: 45000 })
  console.log('Offline reload passed')
} finally {
  await browser?.close()
  server.close()
}
