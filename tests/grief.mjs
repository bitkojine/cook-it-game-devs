// Destructive multiplayer scenario, strictly local and disposable.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
import {mkdir} from 'node:fs/promises'
const origin=new URL(process.env.MUNCH_SMOKE_URL||'http://127.0.0.1:8787')
assert(origin.protocol==='http:'&&['127.0.0.1','localhost'].includes(origin.hostname),'Requires disposable local world')
const griefer=crypto.randomUUID(),victim=crypto.randomUUID()
async function world(id,op){
 const r=await fetch(new URL('/world',origin),{method:op?'POST':'GET',headers:{'X-Player':id,'Content-Type':'application/json'},body:op&&JSON.stringify(op)})
 assert.equal(r.status,200);const s=await r.json();assert(!s.error,s.error);return s
}
async function until(fn,timeout=100000){const end=Date.now()+timeout;while(Date.now()<end){const s=await fn();if(s)return s;await delay(400)}throw Error('World state condition timed out')}
await world(victim,{action:'build',type:'farm',cells:['0,1']})
const start=await until(async()=>{const s=await world(victim);return s.structures['0,1']?s:null}),initial=Object.keys(start.structures)
assert.equal(initial.length,1)
// Real player commands; not a state overwrite or admin reset.
for(const k of initial)await world(griefer,{action:'remove',cells:[k]})
const cleared=await until(async()=>{const s=await world(griefer);return !Object.keys(s.structures).length&&!s.belts.length?s:null})
assert.equal(cleared.workers.length,3);assert.equal(cleared.stock,100)
console.log('Griefer dismantled',initial.length,'sites; survivor bots',cleared.workers.length,'alloy',cleared.stock)
const browser=await chromium.launch({executablePath:process.env.MUNCH_CHROMIUM_PATH,args:['--use-gl=angle','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true})
const errors=[],ops=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/world')ops.push(r.postDataJSON())})
async function shot(name){if(!process.env.MUNCH_SMOKE_SCREENSHOTS)return;await mkdir(process.env.MUNCH_SMOKE_SCREENSHOTS,{recursive:true});await p.screenshot({path:process.env.MUNCH_SMOKE_SCREENSHOTS+'/'+name+'.png'})}
try{
 await p.goto(origin.href);await p.locator('#play:enabled').waitFor({timeout:32000});await p.locator('#play').click();await p.locator('#actions').waitFor({state:'visible',timeout:15000})
 const quick=p.locator('#quick'),place=p.locator('#ok'),mode=p.locator('#mode')
 await mode.filter({hasText:'Plant your first wheat'}).waitFor();assert(await p.locator('#panel').isHidden())
 const ready=Date.now();await quick.filter({hasText:'Plant wheat'}).waitFor({timeout:15000});await shot('01-ruined-factory')
 for(const [type,label] of [['farm','Plant wheat'],['mill','Build mill'],['oven','Build oven'],['garden','Plant tomatoes'],['grill','Build grill'],['port','Build spaceport']]){
  await quick.filter({hasText:label}).waitFor({timeout:90000});await quick.click();await place.filter({hasText:'Place'}).waitFor();assert(await place.isEnabled());await place.click()
  await until(async()=>{const s=await world(griefer);return Object.values(s.structures).some(b=>b.type===type&&!b.removing)})
  console.log('New operator rebuilt',type,Date.now()-ready+'ms')
 }
 await quick.filter({hasText:'Plan route'}).waitFor({timeout:90000});await quick.click();assert(await place.isEnabled());await place.click()
 await mode.filter({hasText:'First delivery!'}).waitFor({timeout:120000});await shot('02-first-delivery-after-grief')
 assert.deepEqual(ops.map(op=>op.type),['farm','mill','oven','garden','grill','port','belt']);assert.equal(ops.at(-1).firstHarvest,true)
 assert.deepEqual(errors,[]);assert(await p.locator('#game-fatal').isHidden())
 console.log('PASS actual fresh browser rebuilt the factory and delivered cargo after full grief',Date.now()-ready+'ms')
}finally{await browser.close()}
