import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
process.env.PLAYWRIGHT_BROWSERS_PATH = resolve('.browser')
const { chromium } = await import('playwright')
const prefix = '/play/demo/farestorm/'
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  try {
    if (!path.startsWith(prefix)) throw Error()
    const file = 'dist/' + (path.slice(prefix.length) || 'index.html')
    const data = await readFile(file)
    res.setHeader(
      'Content-Type',
      {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.woff2': 'font/woff2',
        '.svg': 'image/svg+xml',
        '.webmanifest': 'application/manifest+json',
      }[extname(file)] ?? 'application/octet-stream',
    )
    res.end(data)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
await new Promise((r) => server.listen(5870, '127.0.0.1', r))
let browser
try {
  browser = await chromium.launch({
    timeout: 120000,
    args: [
      '--enable-unsafe-swiftshader',
      '--no-sandbox',
      '--disable-dev-shm-usage',
    ],
  })
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.setDefaultTimeout(120000)
  p.on('pageerror', (e) => console.error('page error', e))
  p.on('console', (m) => {
    if (m.type() !== 'warning') console.log(m.text().slice(0, 1500))
  })
  await p.goto('http://127.0.0.1:5870' + prefix)
  await p.waitForSelector('[data-act=start]')
  await p.waitForTimeout(1450)
  console.log((await p.locator('body').innerText()).slice(0, 460))
  const shot = async (name) => {
    await p.screenshot({ path: 'oneshot/' + name + '.png', timeout: 120000 })
  }
  await shot('garage')
  await p.keyboard.press('Enter')
  await p.waitForSelector('#ticker', { state: 'visible' })
  await p.keyboard.press('Escape')
  await p.waitForSelector('[data-act=resume]')
  await p.keyboard.press('Enter')
  await p.keyboard.press('m')
  await p.waitForSelector('#radar.expanded')
  await p.keyboard.press('m')
  await p.keyboard.down('w')
  // Drive exclusively from visible prompts. No access to game objects or simulation overrides.
  await p.evaluate(() => {
    const send = (code, on) =>
      document.dispatchEvent(
        new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true }),
      )
    let brake = false,
      picked = false
    function drive() {
      const hint = document.querySelector('#hint').textContent
      const aboard = !!document.querySelector('#goal').textContent
      if (aboard && !picked) {
        picked = true
        brake = false
        send('KeyS', false)
        send('KeyW', true)
      }
      if (picked && !aboard) {
        send('KeyW', false)
        send('KeyS', false)
        return
      }
      if (hint.toLowerCase().includes('brake') && !brake) {
        brake = true
        send('KeyW', false)
        send('KeyS', true)
      }
      requestAnimationFrame(drive)
    }
    requestAnimationFrame(drive)
  })
  const until = async (f) => p.waitForFunction(f, null, { timeout: 320000 })
  await until(
    () => parseInt(document.querySelector('#velocity b').textContent) >= 38,
  )
  await shot('screenshot')
  console.log(await p.locator('body').innerText())
  await until(() => document.querySelector('#goal').textContent.length > 0)
  await shot('drive')
  console.log(await p.locator('body').innerText())
  await until(() => document.querySelector('#receipt').textContent.length > 0)
  await shot('delivery')
  console.log(await p.locator('body').innerText())
  await p.keyboard.press('Escape')
  await p.locator('[data-act=settings]').click()
  await p.locator('[data-act=quality]').click()
  await p.locator('[data-act=quality]').click()
  await p.locator('[data-act=back]').click()
  await p.locator('[data-act=resume]').click()
  await p.waitForSelector('.summary', { timeout: 720000 })
  console.log('Results', await p.locator('body').innerText())
  await shot('results')
  await p.locator('[data-act=replay]').click()
  await until(() =>
    document.querySelector('#hint').textContent.includes('REPLAY'),
  )
  await p.keyboard.press('Escape')
  await p.locator('[data-act=home]').click()
  await p.keyboard.press('Enter')
  await p.waitForSelector('#ticker', { state: 'visible' })
  console.log('Restarted', await p.locator('#total').textContent())
  await p.evaluate(() =>
    Promise.race([
      navigator.serviceWorker.ready.then(() => true),
      new Promise((_, reject) =>
        setTimeout(() => reject(Error('Worker unavailable')), 12000),
      ),
    ]),
  )
  await p.context().setOffline(true)
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 120000 })
  await p.waitForSelector('[data-act=start]')
  console.log('Offline reload', await p.locator('.record').innerText())
} finally {
  await browser?.close()
  server.closeAllConnections()
  server.close()
}
