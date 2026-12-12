import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import assert from 'node:assert/strict'
const base = '/play/gpt-6.3-astra-high/crownfall/'
const server = createServer(async (req, res) => {
  try {
    const file = req.url.slice(base.length) || 'index.html'
    if (!req.url.startsWith(base) || file.includes('..')) throw Error()
    const data = await readFile('dist/' + file)
    res.setHeader(
      'Content-Type',
      {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.woff2': 'font/woff2',
        '.woff': 'font/woff',
      }[extname(file)] || 'application/octet-stream',
    )
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
await new Promise((resolve) => server.listen(5840, '127.0.0.1', resolve))
let browser
try {
  browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--no-first-run', '--disable-background-networking'],
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } })
  const errors = []
  page.setDefaultTimeout(60000)
  page.on('pageerror', (e) => {
    console.log(e)
    errors.push(e.message)
  })
  page.on('console', (e) => {
    if (e.type() === 'error') console.log(e.text())
  })
  await page.goto('http://127.0.0.1:5840' + base)
  await page.evaluate(() => document.fonts.ready)
  console.log('browser', browser.version(), await page.locator('body').innerText())
  const shot = async (name) => {
    if (name !== 'screenshot') await page.mouse.move(50, 200)
    await page.screenshot({ path: 'oneshot/' + name + '.png', timeout: 60000 })
    console.log('captured', name)
  }
  const click = async (key) =>
    page
      .locator('[data-action="' + key + '"]')
      .first()
      .click()
  await shot('draft')
  await click('Tutorial')
  await page.getByText('Field manual', { exact: true }).first().waitFor()
  await click('close')
  await click('start')
  await page.locator('#skills .slot').first().waitFor()
  await shot('fountain')
  await page.keyboard.press('p')
  await click('buy0')
  await shot('forge')
  await click('close')
  const map = await page.locator('#mini').boundingBox()
  const move = async (x, z) =>
    page.mouse.click(
      map.x + map.width * (0.5 + (3.05 * (x * 0.99 + z * 0.14)) / 360),
      map.y + map.height * (0.5 + (3.05 * (z * 0.99 - x * 0.14)) / 224),
      { button: 'right' },
    )
  const waitTime = async (time) =>
    page.waitForFunction(
      (n) => {
        const a = document.querySelector('.score b')?.textContent?.split(':')
        return a && Number(a[0]) * 60 + Number(a[1]) >= n
      },
      time,
      { timeout: 180000 },
    )
  const tray = await page.locator('#tray').boundingBox()
  console.log('map', map, 'tray', tray)
  assert.ok(tray.x + tray.width < map.x, 'Combat HUD overlaps minimap')
  await move(-27, -14)
  await waitTime(4)
  await move(-5, -16.5)
  await waitTime(9)
  await shot('lane')
  await move(-3, -16.5)
  await waitTime(10)
  await page.keyboard.press('Control+q')
  await page.mouse.move(960, 475)
  await page.keyboard.press('4')
  await page.mouse.move(945, 368)
  await page.keyboard.press('q')
  await page.keyboard.down('e')
  await shot('screenshot')
  await page.keyboard.up('e')
  await waitTime(13)
  await shot('clash')
  await page.keyboard.press('Escape')
  await page.locator('.panel h2').waitFor()
  console.log('paused', await page.locator('.panel h2').innerText())
  await click('exit')
  await click('Tutorial')
  await click('train')
  await page.locator('#lesson b').waitFor()
  await page.keyboard.press('Escape')
  await click('speed')
  await click('speed')
  await click('close')
  await page.setViewportSize({ width: 960, height: 540 })
  await page.keyboard.press('p')
  await click('buy0')
  await click('close')
  const practiceMap = await page.locator('#mini').boundingBox()
  await page.mouse.click(
    practiceMap.x + practiceMap.width * 0.38,
    practiceMap.y + practiceMap.height * 0.33,
    { button: 'right' },
  )
  console.log('waiting for practice result at 4x')
  await page.getByRole('button', { name: 'Play again' }).waitFor({ timeout: 360000 })
  console.log('result', await page.locator('article').innerText())
  await shot('result')
  await page.setViewportSize({ width: 1280, height: 720 })
  await click('again')
  await page.locator('#skills .slot').first().waitFor()
  assert.equal(await page.locator('.score b').innerText(), '0:00')
  await page.keyboard.press('Escape')
  await click('exit')
  await click('history')
  assert.equal(await page.locator('.row').count(), 1)
  console.log('requeue and history passed')
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  server.closeAllConnections()
  await new Promise((resolve) => server.close(resolve))
}
