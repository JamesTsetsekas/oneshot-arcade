import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,sep} from 'node:path'
process.env.PLAYWRIGHT_BROWSERS_PATH=resolve('.browser')
const {chromium}=await import('playwright')
const base='/play/gpt-6.3-astra-high/ashfall/'
const srv=createServer(async (req,res)=>{
 try{
  const url=req.url.split('?')[0]
  const path=resolve('dist',url.slice(base.length)||'index.html')
  if(!url.startsWith(base)||!path.startsWith(resolve('dist')+sep))throw Error()
  const data=await readFile(path)
  res.setHeader('content-type',({html:'text/html',js:'text/javascript',css:'text/css',woff2:'font/woff2',woff:'font/woff'})[path.split('.').at(-1)]||'application/octet-stream')
  res.end(data)
 }catch{res.writeHead(404);res.end()}
})
await new Promise(ok=>srv.listen(5810,'127.0.0.1',ok))
let browser
try{
 browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,500));errors.push(m.text())}})
 page.setDefaultTimeout(55000)
 await page.goto('http://127.0.0.1:5810'+base)
 const wait=ms=>page.waitForTimeout(ms)
 const click=text=>page.getByText(text,{exact:false}).first().click()
 const key=key=>page.keyboard.press(key)
 const shot=async name=>{await page.screenshot({path:'oneshot/'+name+'.png',timeout:50000});console.log(name)}
 await page.getByText('Create Warden',{exact:false}).waitFor()
 await page.evaluate(()=>document.fonts.ready)
 await wait(900)
 await shot('creation')
 await click('Create Warden')
 await click('Enter Ember Refuge')
 await wait(800)
 await shot('refuge')
 await key('f')
 await click('Accept the covenant')
 await wait(450)
 await shot('accepted')
 await key('k');await shot('skills');await key('Escape')
 await page.mouse.click(884,152)
 await page.getByText('The Soot March',{exact:true}).first().waitFor()
 await wait(400)
 await shot('march')
 await page.mouse.move(895,219)
 await key('w')
 await wait(500)
 await shot('combat')
 await wait(220)
 await shot('after')
 await key('Escape')
 await click('Save & title')
 await click('Continue')
 await page.getByText('The Soot March',{exact:true}).first().waitFor()
 await page.reload()
 await click('Continue')
 await page.getByText('The Soot March',{exact:true}).first().waitFor()
 await shot('reload')
 if(errors.length)throw Error(errors.length+' errors')
}finally{await browser?.close();srv.closeAllConnections();srv.close()}

