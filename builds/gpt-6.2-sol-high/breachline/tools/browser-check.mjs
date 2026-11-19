import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, sep, extname } from 'node:path';
import { chromium } from 'playwright';

const prefix='/play/gpt-6.2-sol-high/breachline/';
const dist=resolve('dist');
const requests=[];
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
const server=createServer(async (req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  if(!path.startsWith(prefix)) {res.writeHead(404).end();return;}
  const file=resolve(join(dist,decodeURIComponent(path.slice(prefix.length))||'index.html'));
  if(!file.startsWith(dist+sep)){res.writeHead(403).end();return;}
  try{const data=await readFile(file);requests.push(path);res.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream'}).end(data);}
  catch{res.writeHead(404).end();}
});
await new Promise((ok,fail)=>server.once('error',fail).listen(5720,'127.0.0.1',ok));
let browser;
try {
  browser=await chromium.launch({channel:process.env.BREACHLINE_BROWSER||'msedge',headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio']});
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  page.on('console',msg=>{if(msg.type()==='error') errors.push(msg.text()+' '+msg.location().url);});
  page.setDefaultTimeout(30000);
  await page.goto('http://127.0.0.1:5720'+prefix);
  await page.getByRole('button',{name:'Deploy to K-17'}).waitFor();
  await page.waitForTimeout(600);
  await page.screenshot({path:'oneshot/lobby.png'});
  await page.bringToFront();
  await page.getByRole('button',{name:'Deploy to K-17'}).click();
  const isLocked=()=>document.pointerLockElement===document.querySelector('canvas.world');
  for(let retry=0;retry<3;retry++){
    try{await page.waitForFunction(isLocked,null,{timeout:5000});break;}
    catch(error){
      if(retry===2) throw new Error('Pointer lock failed: '+(await page.locator('body').innerText()).slice(-780)+' '+errors.join(' | '),{cause:error});
      await page.bringToFront();
      await page.getByRole('button',{name:'Resume',exact:true}).click({timeout:8000});
    }
  }
  await page.locator('.warmup').waitFor({state:'hidden'});
  await page.keyboard.down('KeyW');
  await page.waitForFunction(()=>document.querySelector('.timer')?.textContent==='02:59');
  await page.keyboard.down('KeyD');
  await page.waitForFunction(()=>document.querySelector('.timer')?.textContent==='02:58');
  await page.keyboard.up('KeyD');
  await page.keyboard.down('ShiftLeft');
  await page.waitForFunction(()=>document.querySelector('.timer')?.textContent==='02:56');
  await page.keyboard.up('ShiftLeft');
  await page.keyboard.up('KeyW');
  await page.evaluate(()=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:-144,movementY:-16})));
  await page.waitForTimeout(500);
  await page.keyboard.down('Tab');
  await page.getByText('LIVE SCOREBOARD').waitFor();
  await page.keyboard.up('Tab');
  await page.waitForTimeout(350);
  await page.screenshot({path:'oneshot/screenshot.png'});
  await page.mouse.down();
  await page.waitForTimeout(570);
  await page.mouse.up();
  await page.waitForFunction(()=>Number(document.querySelector('.ammo strong')?.textContent)<30);
  const ammo=Number(await page.locator('.ammo strong').innerText());
  assert.ok(ammo<30 && ammo>=0,'Firing reduced the magazine');
  await page.keyboard.press('KeyR');
  await page.waitForFunction(()=>document.querySelector('.ammo strong')?.textContent==='30');
  await page.mouse.down({button:'right'});await page.waitForTimeout(350);await page.mouse.up({button:'right'});
  await page.evaluate(()=>document.exitPointerLock());
  await page.getByRole('heading',{name:'Match paused'}).waitFor();
  await page.getByRole('button',{name:'Settings',exact:true}).click();
  await page.getByLabel('Graphics').selectOption('Performance');
  await page.getByRole('button',{name:'Resume'}).click();
  await page.waitForFunction(()=>document.pointerLockElement===document.querySelector('canvas.world'));
  console.log('Verified launch, pointer lock, movement input, scoreboard, ammo, reload, ADS input, pause, resume and screenshot at 1280x720.');
  if(!process.argv.includes('--capture-only')) {
    await page.getByRole('button',{name:'Play again'}).waitFor({timeout:240000});
    await page.screenshot({path:'oneshot/results.png'});
    const profile=await page.evaluate(()=>JSON.parse(localStorage.getItem('breachline.profile')));
    assert.equal(profile.matches,1);assert.ok(profile.xp>=120);
    await page.getByRole('button',{name:'Play again'}).click();
    await page.locator('.warmup').waitFor({state:'visible'});
    console.log('Verified results, persisted match XP and requeue with a fresh countdown.');
  }
  assert.ok(requests.some(path=>path.startsWith(prefix+'assets/')&&path.endsWith('.js')));
  assert.deepEqual(errors,[]);
  console.log('Verified production sub-path assets and no page or WebGL console errors.');
} finally {
  try { if(browser) await browser.close(); }
  finally { await new Promise(ok=>server.close(ok)); }
}

