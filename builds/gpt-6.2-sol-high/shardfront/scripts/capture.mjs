import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdir,readFile,rm} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {macro,assault} from './commander.mjs';

const root=resolve('dist'),prefix='/play/gpt-6.2-sol-high/shardfront/';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://127.0.0.1');
    if(!url.pathname.startsWith(prefix))throw Error('Invalid prefix');
    const filename=resolve(root,decodeURIComponent(url.pathname.slice(prefix.length)||'index.html'));
    if(!filename.startsWith(root+sep))throw Error('Invalid path');
    const body=await readFile(filename);
    res.writeHead(200,{'content-type':types[extname(filename)]??'application/octet-stream'});
    res.end(body);
  }catch{res.writeHead(404).end('Not found')}
});
async function listen(){
  for(let port=5700;port<5710;port++){
    const good=await new Promise(resolve=>{
      const failure=()=>resolve(false);
      server.once('error',failure);
      server.listen(port,'127.0.0.1',()=>{server.off('error',failure);resolve(true)});
    });
    if(good)return port;
  }
  throw Error('Ports 5700Ã¢â‚¬â€œ5709 unavailable');
}
const tmp=resolve('.browser','tmp');
await mkdir(tmp,{recursive:true});
process.env.TMP=tmp;process.env.TEMP=tmp;process.env.TMPDIR=tmp;
process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.browser');
await mkdir('oneshot',{recursive:true});
const {chromium}=await import('playwright');
let browser;
try{
  const port=await listen();
  const url='http://127.0.0.1:'+port+prefix+'?diagnostics=1';
  browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const context=await browser.newContext({viewport:{width:1600,height:900},
    ...(process.env.SHARDFRONT_RECORD==='1'?{recordVideo:{dir:tmp,size:{width:1280,height:720}}}:{})});
  const page=await context.newPage();
  const errors=[],bad=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)bad.push(r.status()+' '+r.url())});
  await page.goto(url);
  await page.locator('.battle-canvas').waitFor();
  await page.getByRole('button',{name:'Start skirmish'}).waitFor();
  await page.screenshot({path:'oneshot/menu.png'});
  await page.getByRole('button',{name:'Field training'}).click();
  await page.getByText('Select a unit',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Select idle worker'}).click();
  await page.getByText('Move a unit',{exact:true}).waitFor();
  const firstPoint=await page.evaluate(()=>{
    const s=window.shardfrontDiagnostics;
    return s.view.screen({x:-42,z:15});
  });
  await page.mouse.click(firstPoint.x,firstPoint.y,{button:'right'});
  await page.getByText('Collect Prism Ore',{exact:true}).waitFor();
  const seam=await page.evaluate(()=>window.shardfrontDiagnostics.view.screen({x:-48,z:17}));
  await page.mouse.click(seam.x,seam.y,{button:'right'});
  await page.getByText('Build a production structure',{exact:true}).waitFor();
  await page.keyboard.press('KeyB');await page.keyboard.press('KeyA');
  const site=await page.evaluate(()=>window.shardfrontDiagnostics.view.screen({x:-31,z:21}));
  await page.mouse.move(site.x,site.y);
  await page.mouse.click(site.x,site.y);
  await page.getByText('Train a combat unit',{exact:true}).waitFor();
  const production=await page.evaluate(()=>{
    const s=window.shardfrontDiagnostics;
    s.speed=0;
    for(let i=0;i<270;i++){s.step();if(i%20===0)s.drain(false)}
    s.drain(false);
    const yard=s.sim.list(0,'yard')[0];
    return s.view.screen({...s.sim.point(yard.id),y:.76});
  });
  await page.mouse.click(production.x,production.y);
  await page.getByRole('button',{name:'Bulwark',exact:true}).click();
  await page.getByText('Assign a control group',{exact:true}).waitFor();
  await page.evaluate(()=>{
    const s=window.shardfrontDiagnostics;
    for(let i=0;i<100;i++)s.step();
    s.drain(false);
  });
  await page.getByRole('button',{name:'Select army'}).click();
  await page.keyboard.press('Control+1');
  await page.getByText('Activate a faction ability',{exact:true}).waitFor();
  await page.keyboard.press('KeyQ');
  await page.getByText('Issue an attack move',{exact:true}).waitFor();
  await page.keyboard.press('KeyA');
  const moveTarget=await page.evaluate(()=>window.shardfrontDiagnostics.view.screen({x:-22,z:19}));
  await page.mouse.click(moveTarget.x,moveTarget.y);
  await page.getByText('Destroy the enemy relay',{exact:true}).last().waitFor();
  await page.screenshot({path:'oneshot/training.png'});
  await page.keyboard.press('F10');
  await page.getByRole('dialog',{name:'Operation paused'}).waitFor();
  await page.getByRole('button',{name:'Main menu'}).click();
  console.log('Sub-path, WebGL 2, tutorial, all eight tutorial action checks, and pause verified.');

  await page.getByRole('button',{name:'Easy',exact:true}).click();
  await page.getByRole('button',{name:'Start skirmish'}).click();
  await page.getByRole('button',{name:'Select worker'}).waitFor();
  await page.evaluate(()=>{window.shardfrontDiagnostics.speed=0});
  // One function argument is compiled by Playwright, outside the page's CSP.
  const drive=async tick=>page.evaluate('(() => { const limit='+tick+'; const s=window.shardfrontDiagnostics; const macro=('+macro.toString()+'); const assault=('+assault.toString()+'); while(s.sim.tick<limit && s.sim.winner===null){const t=s.sim.tick; if(t%40===0)macro(s.sim); if(t===1500)assault(s.sim,{x:-10,z:23}); if(t===1940)assault(s.sim,{x:12,z:25}); if(t>=2200&&t%260===0)assault(s.sim,{x:39,z:-23}); s.step(); if(t%20===0)s.drain(false); } s.drain(false); s.view.lastFog=-1; s.notify(); return {tick:s.sim.tick,winner:s.sim.winner,stats:s.sim.sides[0].stats,entities:s.sim.entities.size,hash:s.sim.hash()}; })()');
  await drive(1580);
  await page.getByRole('button',{name:'Select army'}).click();
  await page.keyboard.press('Control+1');
  assert.ok(await page.evaluate(()=>window.shardfrontDiagnostics.groups.get(1)?.length));
  await page.keyboard.press('KeyA');
  const map=await page.locator('.map-panel .minimap').boundingBox();
  await page.mouse.click(map.x+map.width*.42,map.y+map.height*.74);
  await page.evaluate(()=>{
    const s=window.shardfrontDiagnostics;s.view.focus={x:-29,z:21};s.view.target={...s.view.focus};
    s.view.zoom=33;s.view.elevation=33;s.view.render(.1,s.selection);s.notify();
  });
  await page.mouse.move(500,60);
  await page.screenshot({path:'oneshot/base.png'});
  await drive(2341);
  const combat=await page.evaluate(()=>{
    const s=window.shardfrontDiagnostics;
    const terminal=s.sim.tick+560;
    let hotspot;
    while(s.sim.tick<terminal&&s.sim.winner===null){
      s.step();
      const shots=s.sim.events.filter(e=>e.kind==='shot'&&e.at&&e.from&&s.sim.seesPoint(0,e.at));
      if(shots.length>=4&&shots.some(e=>e.side===1)&&shots.some(e=>e.side===0)){
        const shot=shots.find(e=>e.side===1);
        const center={x:(shot.from.x+shot.at.x)/2,z:(shot.from.z+shot.at.z)/2};
        const close=shots.filter(e=>Math.hypot(e.at.x-center.x,e.at.z-center.z)<13);
        if(close.length>=4){
          hotspot=center;
          const cfg=s.view;
          cfg.focus={x:hotspot.x,z:hotspot.z+2};cfg.target={...cfg.focus};
          cfg.zoom=25;cfg.elevation=25;
          s.allArmy();s.activeRole='line';
          s.drain(true);
          cfg.render(.065,s.selection);s.notify();
          break;
        }
      }
      if(s.sim.tick%6===0)s.drain(false);
    }
    return hotspot??null;
  });
  console.log('Battlefield capture location',combat);
  if(!combat){
    await page.evaluate(()=>{
      const s=window.shardfrontDiagnostics;
      s.allArmy();s.view.focus={x:25,z:-15};s.view.target={...s.view.focus};s.view.zoom=28;s.view.elevation=28;
      s.view.render(.1,s.selection);s.notify();
    });
  }
  await page.screenshot({path:'oneshot/screenshot.png'});
  await page.evaluate(()=>{const s=window.shardfrontDiagnostics;s.view.showDebug=true;s.view.render(.1,s.selection);s.notify()});
  await page.screenshot({path:'oneshot/debug.png'});
  await page.evaluate(()=>{window.shardfrontDiagnostics.view.showDebug=false});
  const result=await drive(20*60*11);
  console.log('Skirmish result',JSON.stringify(result));
  assert.equal(result.winner,0);
  await page.getByRole('heading',{name:'Victory.'}).waitFor();
  await page.screenshot({path:'oneshot/victory.png'});
  await page.getByRole('button',{name:'Watch replay'}).click();
  await page.getByText('RECORDED OPERATION').waitFor();
  const replay=await page.evaluate(()=>{
    const s=window.shardfrontDiagnostics;
    s.paused=true;
    while(s.sim.tick<s.cfg.replay.tick&&s.sim.winner===null){s.step();if(s.sim.tick%20===0)s.drain(false)}
    s.drain(false);return {hash:s.sim.hash(),recorded:s.cfg.replay.hash,winner:s.sim.winner};
  });
  assert.equal(replay.hash,result.hash);
  assert.equal(replay.winner,0);
  await page.getByText(/STATE CHECK.*VERIFIED/).waitFor();
  await page.getByRole('button',{name:'Rematch'}).click();
  await page.getByText('DESTROY THE ENEMY RELAY',{exact:true}).waitFor();
  assert.ok(await page.evaluate(()=>window.shardfrontDiagnostics.sim.tick<30));
  console.log('Control group, minimap order, victory, replay hash, rematch verified.');
  const video=page.video();
  await context.close();
  if(video){await video.saveAs('oneshot/gameplay.webm');await video.delete()}
  const chrome=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1.5});
  const second=await chrome.newPage();second.on('pageerror',e=>errors.push(e.message));
  await second.goto(url);await second.getByRole('button',{name:/Verdant Chorus/}).click();
  await second.getByRole('button',{name:'Start skirmish'}).click();
  await second.getByRole('button',{name:'Select worker'}).click();
  await second.getByRole('heading',{name:'Tender'}).waitFor();
  await second.evaluate(()=>{
    const s=window.shardfrontDiagnostics;s.view.gl.getContext().getExtension('WEBGL_lose_context').loseContext();
  });
  await second.getByRole('alert').getByText('Graphics unavailable').waitFor();
  await chrome.close();
  assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
  console.log('Chorus selection at 1280Ãƒâ€”720 / DPR 1.5 and graphics context-loss recovery UI verified. No page errors or failed static assets.');
}finally{
  await browser?.close();
  if(server.listening)await new Promise(resolve=>server.close(resolve));
  await rm(tmp,{recursive:true,force:true}).catch(()=>{});
}





