import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
process.env.PLAYWRIGHT_BROWSERS_PATH=path.resolve('.browser')
process.env.TEMP=process.env.TMP=process.cwd()
const {chromium}=await import('playwright-core')
const base='/play/gpt-6.3-astra-high/protocol/'
const dir=path.resolve("dist")
const server=createServer(async(req,res)=>{
 const file=path.resolve(dir,req.url.slice(base.length)||"index.html")
 try{
  if(!req.url.startsWith(base)||!file.startsWith(dir+path.sep))throw Error()
  const bytes=await readFile(file)
  res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream')
  res.end(bytes)
 }catch{res.writeHead(404);res.end()}
})
await new Promise(resolve=>server.listen(5830,'127.0.0.1',resolve))
let browser
try{
 browser=await chromium.launch({args:["--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-dev-shm-usage"]})
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>{console.log("PAGE ERROR",e);errors.push(String(e))})
 page.on('console',m=>{if(m.type()==="error")errors.push(m.text());console.log(m.type(),m.text().slice(0,300))})
 // Advance the page animation clock in frame increments, including on slow software GL.
 await page.addInitScript(()=>{
  let queue=[],t
  window.requestAnimationFrame=f=>queue.push(f)
  window.advance=(n=1,delta=100)=>{
   t??=performance.now()
   for(let i=0;i<n;i++){t+=delta;const fs=queue;queue=[];for(const fn of fs)fn(t)}
  }
 })
 await page.goto('http://127.0.0.1:5830'+base,{timeout:90000})
 await page.waitForSelector('[data-btn="play"]',{state:"attached",timeout:60000})
 const frame=(n=1,delta=100)=>page.evaluate(([n,delta])=>window.advance(n,delta),[n,delta])
 async function click(id){
  const box=await page.locator('[data-btn="'+id+'"]').boundingBox()
  assert(box,id+' must be visible');await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
 }
 const shot=async name=>{await page.waitForTimeout(240);await page.screenshot({path:'oneshot/'+name+'.png',timeout:60000});console.log("saved",name)}
 await frame();await shot('menu')
 await click('guide');await click('back');await click('settings');await click('back')
 await click('play');await frame(2,180)
 console.log('pointer lock',await page.evaluate(()=>!!document.pointerLockElement))
 await shot('spawn')
 await page.keyboard.press('b');await click('buy5');await click('refund');await click('buy6');await shot('supply')
 await click('ready');await frame()
 await page.keyboard.down('w');await frame(8,180);await shot('approach')
 await frame(5,180);await page.keyboard.up('w');await frame(2,120)
 await shot('relay')
 await page.keyboard.down('w');await frame(3,180);await shot('screenshot')
 await frame(1,180);await page.keyboard.up('w');await frame(2,120)
 await shot('vault')
 await page.mouse.down();await frame(3);await page.mouse.up()
 await page.keyboard.press('r');await frame(2)
 await page.keyboard.down('Tab');assert(await page.locator('table').count());await page.keyboard.up('Tab')
 await page.keyboard.down('m');await frame();await shot('map');await page.keyboard.up('m')
 if(process.argv.includes('--match')){
  await page.setViewportSize({width:384,height:216})
  await page.keyboard.down('w');await page.keyboard.down('Space')
  for(let n=0;n<130;n++){
   await frame(7,200)
   if(await page.locator('[data-btn="play"]').count())break
   if(n%4===0)await page.keyboard.press('Enter')
  }
  await page.keyboard.up('w');await page.keyboard.up('Space')
  assert.equal(await page.locator('.board .timeline div').count()>=3,true)
  await page.setViewportSize({width:1280,height:720});await frame()
  await shot('result')
  await click('home');await frame();assert.equal(await page.locator('.home').count(),1)
  console.log('Quick match result and lobby return passed')
 }
 assert.deepEqual(errors,[])
 console.log('Smoke check passed')
}finally{
 await browser?.close();server.closeAllConnections();server.close()
}

