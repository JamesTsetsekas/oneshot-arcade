import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import assert from 'node:assert/strict';

process.env.PLAYWRIGHT_BROWSERS_PATH ||= resolve('.browser');
const { chromium } = await import('@playwright/test');
const prefix = '/play/gpt-6.2-sol-high/meridian/';
const root = resolve('dist');
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
const server = createServer(async (req,res) => {
  const {pathname} = new URL(req.url,'http://127.0.0.1');
  if(!pathname.startsWith(prefix)){res.writeHead(404).end();return;}
  const path = resolve(root,pathname.slice(prefix.length)||'index.html');
  if(!path.startsWith(root+sep)){res.writeHead(403).end();return;}
  try {const data = await readFile(path);res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'}).end(data);}
  catch { res.writeHead(404).end(); }
});
await new Promise((ready,reject)=>{server.once('error',reject);server.listen(5760,'127.0.0.1',ready);});
let browser;
try {
  browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const context=await browser.newContext({viewport:{width:1600,height:900},serviceWorkers:'allow'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',res=>{if(res.status()>=400)errors.push(res.status()+' '+res.url());});
  const url='http://127.0.0.1:5760'+prefix;
  await page.goto(url);
  await page.locator('#start').waitFor({state:'visible'}); console.log('Title loaded.');
  await page.waitForTimeout(850);
  await mkdir('oneshot',{recursive:true});
  await page.screenshot({path:'oneshot/title.png'});
  await page.locator('#start').click();
  await page.getByText('Mount your Kestrel',{exact:true}).waitFor();
  await page.waitForTimeout(600);
  await page.screenshot({path:'oneshot/first-shift.png'});
  await page.keyboard.press('e');
  await page.getByText('Ride to Tide Market',{exact:true}).waitFor();
  await page.keyboard.down('w');
  await page.waitForFunction(()=>Number(document.querySelector('#kmh').textContent)>60,{},{timeout:20000});
  await page.keyboard.up('w');
  await page.screenshot({path:'oneshot/screenshot.png'});
  await page.keyboard.down('w');
  try {await page.waitForFunction(()=>{
    const d=parseInt(document.querySelector('#distance').textContent,10);
    return d<=14;
  },{},{timeout:15000});} finally {await page.keyboard.up('w');}
  await page.keyboard.down('Space');
  await page.waitForFunction(()=>Number(document.querySelector('#kmh').textContent)===0,{},{timeout:12000});
  await page.keyboard.up('Space');
  await page.keyboard.press('f');
  await page.getByText('Hand over the parcel',{exact:true}).waitFor();
  const handoff=page.getByText('Hand over parcel',{exact:true});
  await page.waitForTimeout(240);
  if(!(await handoff.isVisible())){
    await page.keyboard.down('a');
    await page.waitForTimeout(850);
    await page.keyboard.up('a');
  }
  if(!(await handoff.isVisible())){
    for(const [key,time] of [['w',850],['s',1750],['w',900]]){
      if(await handoff.isVisible())break;
      await page.keyboard.down(key);
      try {await handoff.waitFor({timeout:time});} catch {} finally {await page.keyboard.up(key);}
    }
  }
  await handoff.waitFor({timeout:3000});
  await page.keyboard.press('e');
  await page.getByText('Delivery confirmed',{exact:true}).waitFor();
  assert.match(await page.locator('#cash').innerText(),/160 CR/); console.log('160 CR checkpoint confirmed.');
  await page.keyboard.press('m');
  await page.getByRole('heading',{name:'South Quay'}).waitFor();
  await page.screenshot({path:'oneshot/map.png'});
  await page.keyboard.press('m');
  await page.keyboard.press('e');
  await page.getByText('Copy the Port ledger',{exact:true}).waitFor();
  await page.reload();
  await page.getByRole('button',{name:/Continue/}).click();
  await page.getByText('Copy the Port ledger',{exact:true}).waitFor();
  assert.match(await page.locator('#cash').innerText(),/160 CR/); console.log('160 CR checkpoint confirmed.');
  console.log('Online checkpoint restored. Checking the offline cache.');
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{},{timeout:8000});
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button',{name:/Continue/}).click();
  await page.getByText('Copy the Port ledger',{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('Chromium '+browser.version()+': sub-path, visible HUD, bike controls, First Shift reward, full map, Lost Manifest acceptance, checkpoint reload, and offline checkpoint reload passed.');
} finally {
  try { await browser?.close(); } finally { await new Promise(done=>server.close(done)); }
}


