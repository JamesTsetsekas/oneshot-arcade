import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile, mkdir, copyFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'

process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.browser')
const { chromium } = await import('playwright')
const prefix = '/play/gpt-6.2-sol-high/ashfall/'
const dist = resolve('dist')
const campaign = process.argv.includes('--campaign')
const contentTypes = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }
const server = createServer(async (req, res) => {
  const route = new URL(req.url, 'http://localhost').pathname
  const file = resolve(dist, route.slice(prefix.length) || 'index.html')
  if (!route.startsWith(prefix) || !file.startsWith(dist + sep)) { res.writeHead(404).end(); return }
  try { res.writeHead(200, { 'Content-Type': contentTypes[extname(file)] ?? 'application/octet-stream' }).end(await readFile(file)) }
  catch { res.writeHead(404).end() }
})
await new Promise((done, fail) => server.listen(5710, '127.0.0.1', done).once('error', fail))
let browser
try {
  await mkdir('oneshot', { recursive: true })
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] })
  const context = await browser.newContext(campaign ? {
    viewport: { width: 1280, height: 720 }, recordVideo: { dir: '.browser/recordings', size: {width:768,height:432} },
  } : { viewport: { width: 1600, height: 900 } })
  const page = await context.newPage()
  page.setDefaultTimeout(35000)
  const errors = []
  const network = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('requestfailed', req => errors.push(req.method() + ' ' + req.url() + ': ' + req.failure()?.errorText))
  page.on('request', req => network.push(req.url()))
  const url = 'http://127.0.0.1:5710' + prefix
  const visible = async (locator) => await locator.waitFor({state: 'visible'})
  const button = (name) => page.getByRole('button', {name, exact: true})
  await page.goto(url)
  await visible(button('Create Warden ↗'))
  await page.screenshot({path: 'oneshot/title.png'})
  await button('Create Warden ↗').click()
  await visible(page.getByRole('heading', {name:'Create Warden'}))
  await page.getByLabel('WARDEN NAME').fill('Ilyra')
  await page.getByRole('button', {name: campaign ? /Veil Ranger/ : /Cinder Vow/}).click()
  await page.screenshot({path: 'oneshot/creation.png'})
  await button('Enter Ember Refuge ↗').click()
  await visible(page.getByRole('heading', {name:'Ember Refuge', exact: true}))
  await page.locator('[data-world-id="keeper"]').click()
  await button('Swear the covenant ↗').click()
  await page.locator('[data-world-id="march"]').click()
  await visible(page.getByRole('heading', {name:'The Soot March', exact: true}))
  await page.waitForTimeout(900)
  await page.screenshot({path:'oneshot/arrival.png'})
  await page.keyboard.press('KeyK')
  await visible(page.getByRole('heading', {name:'Oath Disciplines'}))
  const ring = page.locator('.skill-node').filter({hasText: campaign ? 'Snare Bloom' : 'Cinder Ring'})
  await ring.getByRole('button', {name: /Learn skill/}).click()
  await page.keyboard.press('Escape')
  if (campaign) {
    const { playCampaign } = await import('./campaign.mjs')
    if (await playCampaign(page)) await copyFile('oneshot/starlock.png', 'oneshot/screenshot.png')
    const recording = page.video()
    await context.close()
    await recording?.saveAs('oneshot/expedition.webm')
    assert.deepEqual(errors, [])
    assert.ok(network.every(url => url.startsWith('http://127.0.0.1:5710' + prefix)))
    console.log('Production browser campaign and fresh Veteran combat passed.')
  } else {
  await page.mouse.click(805, 360)
  await page.waitForTimeout(1000)
  await page.keyboard.press('KeyW')
  await page.mouse.click(835, 420, {button:'right'})
  await page.waitForTimeout(250)
  await page.screenshot({path:'oneshot/screenshot.png'})
  await page.keyboard.press('KeyI')
  await visible(page.getByRole('heading', {name:'The Satchel'}))
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await button('Save and return to title').click()
  await visible(button('Continue as Ilyra ↗'))
  await page.reload()
  await button('Continue as Ilyra ↗').click()
  await visible(page.getByRole('heading', {name:'Ember Refuge', exact:true}))
  assert.equal(await page.locator('.hud-profile b').innerText(), 'Ilyra')
  await page.keyboard.press('KeyK')
  await visible(page.locator('.skill-node').filter({hasText:'Cinder Ring'}).getByText('1/3'))
  assert.deepEqual(errors, [])
  assert.ok(network.every(url => url.startsWith('http://127.0.0.1:5710' + prefix)), network.join('\n'))
  console.log('Production sub-path, creation, Refuge quest, March entry, combat inputs, skill learning, inventory, and IndexedDB reload passed.')
  }
} finally {
  await browser?.close()
  await new Promise((done, fail) => server.close(error => error ? fail(error) : done()))
}

