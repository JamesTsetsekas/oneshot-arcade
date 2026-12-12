import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
process.env.PLAYWRIGHT_BROWSERS_PATH=path.resolve('.browsers')
const {chromium}=await import('playwright')
const prefix='/play/gpt-6.3-astra-high/skybreak/'
const url='http://127.0.0.1:5850'+prefix
const server=http.createServer((req,res)=>{
 const file=req.url.slice(prefix.length)||'index.html'
 if(!req.url.startsWith(prefix)||file.includes('..')||!fs.existsSync('dist/'+file)){res.writeHead(404).end();return}
 const type={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.woff':'font/woff'}[path.extname(file)]
 res.writeHead(200,{'Content-Type':type||'application/octet-stream'})
 fs.createReadStream('dist/'+file).pipe(res)
})
await new Promise((ok,reject)=>server.listen(5850,'127.0.0.1',ok).on('error',reject))
let browser
try{
 browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 page.setDefaultTimeout(150000)
 const errors=[]
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());console.log(msg.text().slice(0,600))})
 page.on('pageerror',err=>{errors.push(err.message);console.log(err)})
 await page.goto(url,{timeout:90000})
 const frame=async(n=2)=>page.evaluate(async k=>{for(let i=0;i<k;i++)await new Promise(requestAnimationFrame)},n)
 const snap=async name=>{await frame(2);await page.screenshot({path:'oneshot/'+name+'.png',timeout:90000});console.log(name,await page.locator('#ui').innerText())}
 await page.getByText('Quick drop',{exact:true}).waitFor()
 await page.evaluate(()=>document.fonts.ready);await snap('menu')
 await page.getByText('Practice range').click()
 await page.waitForSelector('.hud')
 await snap('screenshot')
 if(!process.argv.includes('--fast')){
  await page.mouse.down();await frame(12);await page.mouse.up()
  await frame(2);console.log('Practice hit total:',await page.locator('.counters').innerText())
  await page.keyboard.press('3');await frame(3);await page.mouse.click(640,360)
  await page.waitForFunction(()=>document.querySelector('.vitals')?.innerText.includes('100'),null,{timeout:125000})
  console.log('Practice med restored health to 100')
  await page.keyboard.press('1');await frame(2)
  await page.keyboard.press('Tab');await snap('inventory')
  await page.keyboard.press('Tab')
  await page.keyboard.press('m');await snap('map');await page.keyboard.press('m')
  await page.keyboard.press('Escape')
  await page.getByText('Quick drop',{exact:true}).click()
  await page.waitForSelector('.flight');await snap('skiff')
  await page.keyboard.press('Space');await frame(2)
  if(!(await page.locator('.flight').innerText()).includes('FREEFALL'))await page.keyboard.press('Space')
  await page.waitForFunction(()=>document.querySelector('.flight')?.innerText.includes('FREEFALL'))
  await page.keyboard.press('z');await snap('sail')
  await page.waitForSelector('.vitals',{timeout:150000});await snap('solo')
 }
 if(errors.length)throw Error(errors.join('\n').slice(0,800))
}finally{await browser?.close();server.closeAllConnections();server.close()}
