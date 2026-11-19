// Exercise the live UI only. Enemy nameplates and the gate prompt drive mouse targeting.
import {captureFrame} from './highlights.mjs'
export async function playthrough(page,frames){
 await page.setViewportSize({width:1280,height:720});await page.keyboard.down('Alt')
 const trace=[];let region='',pass=false,shot=false,veteran=false
 for(let n=0;n<1050;n++){
  const state=await page.evaluate(()=>{const pos=el=>{const b=el.getBoundingClientRect();return {x:b.x+b.width*.5,y:b.bottom,w:b.width}};return {region:document.querySelector('h1').innerText,quest:document.querySelector('#quest').textContent,hp:+document.querySelector('#hp').textContent,focus:+document.querySelector('#fp').textContent,overlay:document.querySelector('#overlay').hidden?'':document.querySelector('.panelTitle')?.textContent,gate:pos(document.querySelector('.gate')),enemies:[...document.querySelectorAll('.tag.enemy')].filter(el=>el.style.display!=='none').map(el=>({...pos(el),name:el.querySelector('span').innerText})),hint:document.querySelector('#hint').textContent}})
  if(n%16===0)await captureFrame(page,frames);if(region!==state.region){region=state.region;if(region!=='The Soot March'){await page.keyboard.press('i');const btn=page.getByRole('button',{name:'Equip',exact:true}).first();if(await btn.count())await btn.click();await page.keyboard.press('k');const invest=page.getByRole('button',{name:'Invest point',exact:true}).first();if(await invest.count())await invest.click();await page.keyboard.press('Escape')}trace.push(region);console.log('Playing',region)}
  if(state.overlay==='Covenant fulfilled'){await captureFrame(page,frames);if(veteran){pass=true;break}await page.screenshot({path:'oneshot/victory.png'});await page.getByText('Begin Veteran 1',{exact:true}).click();await page.waitForFunction(()=>document.querySelector('#tier').textContent==='VETERAN 1');await page.keyboard.press('q');veteran=true;continue}
  if(state.overlay==='The ash remembers'){throw Error('Warden fell during UI playthrough in '+region)}
  if(state.overlay){await page.keyboard.press('Escape');continue}
  if(state.quest==='The way is open'){if(state.hint.includes('Enter ')||state.hint.includes('Claim the Covenant'))await page.keyboard.press('f');else if(state.gate.x>10&&state.gate.x<1270&&state.gate.y>10&&state.gate.y<610)await page.mouse.click(state.gate.x,state.gate.y+5);else{await page.keyboard.down('w');await page.waitForTimeout(450);await page.keyboard.up('w')}}
  else{const enemies=state.enemies.filter(e=>e.y>-5&&e.y<600&&e.x>10&&e.x<1270).sort((a,b)=>Math.hypot(a.x-630,a.y-379)-Math.hypot(b.x-630,b.y-379));if(enemies.length){const e=enemies[0];await page.mouse.click(e.x,Math.max(10,e.y+(e.name.includes('Engine')?60:28)));if(n%3===0)await page.keyboard.press('q');if(n%5===0)await page.keyboard.press('e');if(state.hp<78)await page.keyboard.press('1');if(region==='The Soot March'&&n===4){await page.keyboard.press('e');await page.screenshot({path:'oneshot/skirmish.png'})}if(region==='The Star Chamber'&&!shot&&state.focus<77){await page.screenshot({path:'oneshot/engine.png'});shot=true}}else{await page.keyboard.down('w');await page.waitForTimeout(380);await page.keyboard.up('w')}}
  if(n%30===0)console.log('UI step',n,state.quest,state.hp,state.enemies.length,state.hint)
  await page.waitForTimeout(240)
 }
 await page.keyboard.up('Alt');if(!pass)throw Error('UI route timed out: '+trace.join(', '));console.log('Live playthrough completed: '+trace.join(' -> ')+' -> Veteran victory.')
}
