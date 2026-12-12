import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { chromium } from 'playwright'
const prefix = '/play/gpt-6.3-astra-high/breachline/'
const port = 5820
const server = createServer(async (req, res) => {
  try {
    const file = resolve('dist', req.url.slice(prefix.length) || 'index.html')
    if (!req.url.startsWith(prefix) || !file.startsWith(resolve('dist') + sep)) throw Error()
    const body = await readFile(file)
    res.setHeader(
      'Content-Type',
      {
        '.html': 'text/html',
        '.js': 'application/javascript',
        '.css': 'text/css',
        '.woff2': 'font/woff2',
      }[extname(file)] || 'application/octet-stream',
    )
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
await new Promise((r) => server.listen(port, '127.0.0.1', r))
let browser
try {
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] })
  const p = await browser.newPage({ viewport: { width: 1440, height: 810 } })
  p.setDefaultTimeout(90000)
  const errors = []
  p.on('pageerror', (e) => {
    console.log('PAGE ERROR', e.message)
    errors.push(e.message)
  })
  p.on('console', (e) => {
    if (e.type() !== 'warning') console.log(e.type(), e.text().slice(0, 400))
  })
  await p.goto('http://127.0.0.1:' + port + prefix)
  await p.waitForSelector('.deploy', { timeout: 25000 })
  const shot = async (name) => {
    await p.screenshot({ path: 'oneshot/' + name + '.png', timeout: 30000 })
    console.log('shot', name)
  }
  await p.evaluate(() => document.fonts.ready)
  if (process.env.REQUEUE) {
    await p.setViewportSize({ width: 640, height: 360 })
    await p.getByText('Settings', { exact: true }).click()
    await p.locator('input').nth(3).press('Home')
    await p.click('.back')
    await p.getByText('Match setup', { exact: true }).click()
    await p.locator('select').nth(2).selectOption('10')
    await p.click('.setup .primary')
    await p.waitForSelector('.results', { timeout: 300000 })
    console.log('results', await p.locator('.results').innerText())
    await p.setViewportSize({ width: 1280, height: 720 })
    await shot('results')
    await p.click('.results .primary')
    await p.waitForFunction(() => document.getElementById('hud').ariaLabel === '08:00', null, {
      timeout: 90000,
    })
    console.log('Restarted')
    await p.reload()
    await p.waitForSelector('.account')
    console.log('Saved profile', await p.locator('.account').innerText())
  } else {
    await p.waitForTimeout(1700)
    await shot('menu')
    if (process.env.FULL) {
      await p.click('.kitcard')
      await shot('loadout')
      await p.click('.back')
    }
    await p.click('.deploy')
    await p.waitForFunction(() => document.getElementById('hud').ariaLabel === '07:59', null, {
      timeout: 90000,
    })
    console.log('locked', await p.evaluate(() => !!document.pointerLockElement))
    await shot('spawn')
    await p.keyboard.down('w')
    await p.keyboard.down('Shift')
    await p.waitForFunction(() => document.getElementById('hud').ariaLabel === '07:57', null, {
      timeout: 90000,
    })
    await p.keyboard.up('Shift')
    await p.keyboard.up('w')
    await p.mouse.move(345, 405)
    await p.waitForTimeout(750)
    await shot('screenshot')
    if (process.env.FULL) {
      await p.mouse.down({ button: 'right' })
      await p.waitForTimeout(500)
      await shot('aim')
      await p.mouse.down()
      await p.waitForTimeout(600)
      await p.mouse.up()
      await p.mouse.up({ button: 'right' })
      await p.keyboard.down('Tab')
      await shot('scores')
      await p.keyboard.up('Tab')
      await p.keyboard.press('Escape')
      await p.waitForTimeout(450)
      console.log('End screen:', await p.locator('body').innerText())
      if (process.env.DENIED) {
        await p.evaluate(() => {
          document.querySelector('#world').requestPointerLock = () =>
            Promise.reject(new Error('denied for test'))
        })
        await p.click('.pause .primary')
        await p.waitForSelector('.hint')
        console.log('Fallback', await p.locator('.hint').innerText())
      }
    }
  }
  if (errors.length) throw Error(errors[0])
} finally {
  await browser?.close()
  server.close()
}
