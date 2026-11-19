import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdir, readFile, rm } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { chromium } from 'playwright-core'

const base = '/play/gpt-6.2-sol-high/protocol/'
const root = resolve('dist')
const temp = resolve('oneshot', '.browser-temp')
await mkdir(temp, { recursive: true })
process.env.TEMP = temp
process.env.TMP = temp
process.env.TMPDIR = temp
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://127.0.0.1').pathname
  if (!path.startsWith(base)) { res.writeHead(404).end(); return }
  const file = resolve(root, path.slice(base.length) || 'index.html')
  if (!file.startsWith(root + sep)) { res.writeHead(403).end(); return }
  try {
    res.writeHead(200, { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream' })
    res.end(await readFile(file))
  } catch { res.destroy() }
})
let browser
try {
  await new Promise((resolve, reject) => server.listen(5730, '127.0.0.1', resolve).once('error', reject))
  browser = await chromium.launch({ channel: process.env.PROTOCOL_BROWSER || 'msedge', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking'] })
  console.log('Browser ' + browser.version())
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  await page.addInitScript(() => {
    window.addEventListener('mousemove', event => {
      if (window.automationSteadyAim && event.isTrusted && document.pointerLockElement) event.stopImmediatePropagation()
    }, true)
    const rotate = CanvasRenderingContext2D.prototype.rotate
    CanvasRenderingContext2D.prototype.rotate = function (angle) {
      if (this.canvas.id === 'radar') this.canvas.dataset.bearing = String(angle)
      return rotate.call(this, angle)
    }
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => { if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) errors.push('HTTP ' + response.status() + ' ' + response.url()) })
  const url = 'http://127.0.0.1:5730' + base
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Deploy to Annex' }).waitFor({ timeout: 12000 })
  await page.screenshot({ path: 'oneshot/terminal.png' })
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByLabel('Bot difficulty').selectOption('relaxed')
  await page.getByRole('button', { name: 'Back' }).click()
  await page.getByRole('button', { name: 'Deploy to Annex' }).click()
  const vest = page.getByRole('button', { name: /Composite vest/ })
  await vest.click()
  assert.match(await page.locator('.balance').textContent(), /\$150/)
  await vest.click()
  assert.match(await page.locator('.balance').textContent(), /\$800/)
  await vest.click()
  await page.screenshot({ path: 'oneshot/requisition.png' })
  await page.getByRole('button', { name: 'Deploy', exact: false }).click()
  await page.waitForFunction(() => document.pointerLockElement?.id === 'field')
  await page.waitForFunction(() => document.querySelector('.phase-tag')?.textContent.includes('CIPHER BREACH'))
  await page.mouse.down()
  await page.mouse.up()
  await page.waitForFunction(() => document.querySelector('.ammo strong')?.textContent === '14')
  await page.keyboard.press('KeyR', { delay: 100 })
  await page.waitForFunction(() => document.querySelector('.ammo strong')?.textContent === '15')
  await page.keyboard.down('Tab')
  await page.getByRole('heading', { name: 'Round roster' }).waitFor()
  await page.keyboard.up('Tab')
  await page.keyboard.down('KeyM')
  await page.getByRole('heading', { name: 'Tactical map' }).waitFor()
  await page.keyboard.up('KeyM')
  await page.getByRole('heading', { name: 'Tactical map' }).waitFor({ state: 'hidden' })
  console.log('Verified terminal, settings, buy, refund, pointer lock, live fire, reload, roster and map')

  function playerAt() {
    const radar = document.querySelector('#radar')
    const ctx = radar.getContext('2d', { willReadFrequently: true })
    const { width, height } = radar
    const pixels = ctx.getImageData(0, 0, width, height).data
    let sumX = 0, sumY = 0, count = 0
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] !== 242 || pixels[i + 1] !== 248 || pixels[i + 2] !== 231) continue
      const px = i / 4
      sumX += px % width; sumY += Math.floor(px / width); count++
    }
    const scale = Math.min((width - 20) / 64, (height - 20) / 80)
    return count ? [(sumX / count - width / 2) / scale, (height / 2 - sumY / count) / scale] : null
  }
  async function move(key, axis, limit, sign) {
    await page.keyboard.down(key)
    const deadline = Date.now() + 22000
    try {
      while (Date.now() < deadline) {
        const pos = await page.evaluate(playerAt)
        if (pos && pos[axis] * sign >= limit * sign) return
        await page.waitForTimeout(60)
      }
      throw new Error('Could not reach ' + key + ' target ' + limit + ', last position ' + await page.evaluate(playerAt))
    } finally { await page.keyboard.up(key) }
  }
  await page.evaluate(() => {
    window.automationSteadyAim = true
    // Read the same bearing used for the player's visible minimap marker.
    const angle = Number(document.querySelector('#radar').dataset.bearing)
    document.dispatchEvent(new MouseEvent('mousemove', { movementX: -Math.round(angle / .00205) }))
  })
  await page.waitForFunction(() => Math.abs(Number(document.querySelector('#radar').dataset.bearing)) < .006)
  await page.screenshot({ path: 'oneshot/freight.png' })
  await move('KeyA', 0, -20.72, -1)
  console.log('Intake approach ' + await page.evaluate(playerAt))
  await move('KeyW', 1, -5, 1)
  await page.screenshot({ path: 'oneshot/screenshot.png' })
  await move('KeyW', 1, 5.6, 1)
  await page.waitForFunction(() => document.querySelector('#interact')?.textContent.includes('Hold to arm'))
  await page.screenshot({ path: 'oneshot/arming.png' })
  await page.keyboard.down('KeyE')
  await page.waitForFunction(() => document.querySelector('.phase-tag')?.textContent.includes('CIPHER ARMED'), null, { timeout: 14000 })
  await page.keyboard.up('KeyE')
  await page.screenshot({ path: 'oneshot/armed.png' })
  await page.evaluate(() => document.exitPointerLock())
  await page.getByRole('button', { name: 'Resume' }).waitFor({ timeout: 7000 })
  assert.deepEqual(errors, [])
  console.log('Verified movement to Vault A, arm prompt, uninterrupted Cipher arm, armed HUD and pause')
  console.log('Captured 1280×720 production gameplay from ' + base)
} finally {
  await browser?.close()
  server.closeAllConnections()
  if (server.listening) await new Promise(resolve => server.close(resolve))
  await rm(temp, { recursive: true, force: true })
}








