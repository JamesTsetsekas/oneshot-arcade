import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dist=join(root,'dist');
const prefix='/play/gpt-6.2-sol-high/crownfall/';
const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.png':'image/png'};
const server=createServer((req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/favicon.ico'){res.writeHead(204).end();return;}
  if(!path.startsWith(prefix)){res.writeHead(404).end();return;}
  const document=resolve(dist,path.slice(prefix.length)||'index.html');
  if(!document.startsWith(dist+sep)||!existsSync(document)){res.writeHead(404).end();return;}
  const type=Object.entries(mime).find(([ext])=>document.endsWith(ext))?.[1]??'application/octet-stream';
  res.writeHead(200,{'Content-Type':type});
  createReadStream(document).pipe(res);
});
const profile=await mkdtemp(join(root,'oneshot','.edge-'));
let browser,port;
const issues=[];
try {
  for(let i=5740;i<5750;i++){
    try {await new Promise((ok,no)=>{server.once('error',no);server.listen(i,'127.0.0.1',()=>{server.removeListener('error',no);ok();});});port=i;break;}
    catch(error){if(error.code!=='EADDRINUSE')throw error;}
  }
  assert.ok(port,'A reserved port is available');
  browser=await chromium.launchPersistentContext(profile,{
    channel:'msedge',headless:true,viewport:{width:1600,height:900},deviceScaleFactor:1,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--no-first-run']
  });
  const page=browser.pages()[0]??await browser.newPage();
  page.on('pageerror',err=>issues.push(err.message));
  page.on('response',r=>{if(r.status()>=400)issues.push(r.status()+' '+r.url());});
  await page.goto('http://127.0.0.1:'+port+prefix,{waitUntil:'load'});
  await page.getByRole('heading',{name:'Crownfall',exact:true}).waitFor();
  await page.getByRole('button',{name:'Field Tutorial'}).click();
  await page.getByRole('heading',{name:'Choose your hero'}).waitFor();
  await page.getByRole('button',{name:'Oru Controller'}).click();
  await page.getByText('Luminous Swarm',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Suri Vale Marksman'}).click();
  await page.getByRole('button',{name:'Enter the island'}).click();
  await page.getByText('Equip your first item').waitFor();
  await page.keyboard.press('p');
  await page.locator('[data-buy="spoke"]').click();
  await page.locator('[data-undo="spoke"]').click();
  await page.locator('[data-buy="spoke"]').click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+q');
  await page.getByText('Join the wave',{exact:true}).waitFor();
  await page.mouse.move(800,450);
  await page.keyboard.press('4');
  await page.locator('#slot-6.cooling').waitFor({timeout:3000});
  await page.keyboard.press('Tab');
  await page.getByRole('heading',{name:'Scoreboard'}).waitFor();
  await page.keyboard.press('Tab');
  await page.keyboard.press('m');
  await page.getByRole('heading',{name:'Tactical map'}).waitFor();
  await page.keyboard.press('Escape');
  const box=await page.locator('#minimap').boundingBox();
  assert.ok(box);
  const target={x:box.x+(113-5*1.72)/226*box.width,y:box.y+(68.5+24*1.64)/137*box.height};
  await page.mouse.click(target.x,target.y,{button:'right'});
  await page.getByText('Land a last hit',{exact:true}).waitFor();
  await page.waitForFunction(()=>Number(document.querySelector('#clock').textContent.split(':')[1])>=14,{},{timeout:60000});
  await page.mouse.move(1060,585);
  await page.keyboard.down('Alt');
  await page.keyboard.down('q');
  await page.locator('#slot-0.aim').waitFor();
  await page.screenshot({path:join(root,'oneshot','screenshot.png')});
  await page.keyboard.up('q');
  await page.keyboard.up('Alt');
  await page.locator('#slot-0.cooling').waitFor();
  await page.setViewportSize({width:1280,height:720});
  await page.keyboard.press('Escape');
  await page.getByRole('heading',{name:'Field manual'}).waitFor();
  await page.locator('[data-speed="4"]').click();
  await page.getByRole('button',{name:'Resume match'}).click();
  await page.locator('#minimap').waitFor();
  await page.evaluate(()=>{
    const raf=window.requestAnimationFrame.bind(window);
    let offset=0;
    window.requestAnimationFrame=callback=>raf(now=>{offset+=153;callback(now+offset);});
  });
  await page.getByRole('heading',{name:/^(Victory|Defeat)$/}).waitFor({timeout:150000});
  await page.screenshot({path:join(root,'oneshot','results.png')});
  await page.getByRole('button',{name:'Return to menu'}).click();
  await page.getByRole('button',{name:'Match History'}).click();
  await page.locator('.modal .timeline').first().waitFor();
  await page.getByRole('button',{name:'Close',exact:true}).click();
  await page.getByRole('button',{name:'Play Practice'}).click();
  await page.getByRole('heading',{name:'Choose your hero'}).waitFor();
  assert.deepEqual(issues,[]);
  console.log('Edge WebGL 2 passed at 1600×900 and 1280×720. Production sub-path, hero selection, rank, buy/undo, controls, minimap move, scoreboard, ward and aimed cast verified. Match completion, history and repeat draft verified at 4× speed with accelerated frame timestamps. Screenshots saved.');
} finally {
  try {if(browser)await browser.close();} finally {
    if(server.listening)await new Promise(ok=>server.close(ok));
    try {assert.ok(resolve(profile).startsWith(join(root,'oneshot')+sep));await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:250});}
    catch(error){console.warn('Temporary browser profile cleanup:',error.message);}
  }
}

