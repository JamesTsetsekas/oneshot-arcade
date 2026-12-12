import { createServer } from 'node:http'
import { readFile, rename } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
process.env.PLAYWRIGHT_BROWSERS_PATH = resolve('.browser')
const { chromium } = await import('playwright')
const prefix = '/play/gpt-6.3-astra-high/shardfront/'
const server = createServer(async (req, res) => {
  try {
    if (!req.url.startsWith(prefix) || req.url.includes('..')) throw Error()
    const path = 'dist/' + (req.url.slice(prefix.length) || 'index.html')
    const data = await readFile(path)
    res.setHeader(
      'Content-Type',
      { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.woff2': 'font/woff2' }[
        extname(path)
      ] || 'application/octet-stream',
    )
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
let origin = ''
for (const host of ['127.0.0.1', '::1']) {
  for (let port = 5800; port < 5810; port++) {
    const ok = await new Promise((r) => {
      server.once('error', () => r(false))
      server.listen(port, host, () => r(true))
    })
    if (ok) {
      origin = 'http://' + (host === '::1' ? '[::1]' : host) + ':' + port
      break
    }
  }
  if (origin) break
}
console.log('Serving from', origin || 'Playwright local route')
let browser
try {
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(150000)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e)
    console.log(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      console.log(m.text().slice(-900))
      errors.push(m.text())
    }
  })
  const shot = async (file) => {
    await page.screenshot({ path: 'oneshot/' + file + '.png', timeout: 150000 })
    console.log('Saved', file)
  }
  if (!origin) {
    origin = 'http://localhost:5800'
    await page.route(origin + '/**', async (route) => {
      const path = 'dist/' + (new URL(route.request().url()).pathname.slice(prefix.length) || 'index.html')
      await route.fulfill({ path })
    })
  }
  await page.goto(origin + prefix)
  await page.waitForSelector('.launch')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(900)
  await shot('lobby')
  await page.getByText('Start skirmish').click()
  await page.waitForSelector('.inspect')
  await page.waitForTimeout(1400)
  await shot('base')
  if (!process.argv.includes('--replay')) {
    const click = async (selector) => page.locator(selector).evaluate((b) => b.click())
    await click('.speed')
    await click('.speed')
    const card = async (label) => click('button.card[aria-label="' + label + '"]')
    const build = async (label, x, y) => {
      await click('.quick button')
      await card('Build')
      await card(label)
      await page.mouse.click(x, y)
      await page
        .waitForFunction(() => !document.querySelector('.orderMode'), null, { timeout: 60000 })
        .catch(async () => {
          throw Error(await page.locator('body').innerText())
        })
      console.log('Placed', label)
    }
    await build('Assembly Bay', 957, 456)
    await build('Flux Tap', 1001, 290)
    await build('Grid Pylon', 705, 211)
    await page.mouse.click(952, 427)
    await page.waitForSelector('[aria-label="Bulwark"]', { state: 'attached' })
    await card('Bulwark')
    await card('Bulwark')
    await card('Arc Lancer')
    await page.mouse.move(1262, 150)
    await page.waitForSelector('.quick button:nth-child(2)', { timeout: 150000 })
    await card('Bulwark')
    await page.waitForTimeout(1300)
    await shot('screenshot')
    await page.keyboard.press('x')
    await page.keyboard.press('Control+1')
    await page.locator('[aria-label="Attack move"]').evaluate((b) => b.click())
    await page.mouse.click(1060, 365)
    await page.keyboard.press('Backquote')
    await page.waitForSelector('.debug')
    await shot('debug')
    await page.keyboard.press('Backquote')
    await page.keyboard.press('Escape')
    await page.getByText('Surrender').click()
    await page.getByText('Defeat', { exact: true }).waitFor()
    await page.getByText('Rematch').click()
    await page.locator('.inspect').waitFor()
    console.log('Rematch ready')
    await page.keyboard.press('Escape')
    await page.getByText('Surrender').click()
    await page.getByText('Lobby', { exact: true }).click()
    await page.getByText('Verdant Chorus', { exact: true }).click()
    await page.getByText('Tutorial', { exact: false }).click()
    await page.locator('.lesson').waitFor()
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.waitForTimeout(900)
    await shot('training')
  }
  await page.close()
  if (!process.argv.includes('--smoke')) {
    const replay = JSON.parse(await readFile('match.json', 'utf8'))
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: 'oneshot', size: { width: 1024, height: 576 } },
    })
    const film = await context.newPage()
    film.setDefaultTimeout(120000)
    film.on('pageerror', (e) => {
      console.log(e)
      errors.push(e)
    })
    const video = film.video()
    await film.addInitScript((replay) => {
      localStorage.setItem(
        'shardfront-v1',
        JSON.stringify({ history: [{ tick: replay.ticks, win: true, f: 0 }], keys: {}, replay }),
      )
    }, replay)
    await film.goto(origin + prefix)
    await film.getByText('History').click()
    await film.getByText('Replay latest match').click()
    await film.waitForSelector('.replaying')
    for (let i = 0; i < 4; i++)
      await film
        .locator('.replaying button')
        .last()
        .evaluate((b) => b.click())
    console.log('Replay started')
    await film.waitForSelector('.result,.warning', { timeout: 480000 })
    console.log(await film.locator('body').innerText())
    if (!(await film.getByText('Replay verified', { exact: false }).count())) throw Error('Replay mismatch')
    await film.screenshot({ path: 'oneshot/result.png' })
    await film.waitForTimeout(1200)
    await context.close()
    await rename(await video.path(), 'oneshot/playthrough.webm')
  }
  if (errors.length) throw Error('Browser error')
} finally {
  await browser?.close()
  server.closeAllConnections()
  server.close()
}
