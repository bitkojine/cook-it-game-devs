// Run only against an isolated, disposable local factory, never production.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
const origin=new URL(process.env.MUNCH_SMOKE_URL||'http://127.0.0.1:8787')
assert(origin.protocol==='http:'&&['127.0.0.1','localhost'].includes(origin.hostname),'Requires disposable local world')
const portrait=process.env.MUNCH_SMOKE_PROFILE!=='desktop'
const browser=await chromium.launch({executablePath:process.env.MUNCH_CHROMIUM_PATH,args:['--use-gl=angle','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const p=await browser.newPage({viewport:portrait?{width:390,height:844}:{width:1100,height:850},deviceScaleFactor:portrait?3:1,isMobile:portrait,hasTouch:portrait})
const errors=[],ops=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/world')ops.push(r.postDataJSON())})
const quick=p.locator('#quick'),mode=p.locator('#mode'),place=p.locator('#ok')
async function snapshot(name){if(!process.env.MUNCH_SMOKE_SCREENSHOTS)return;await mkdir(process.env.MUNCH_SMOKE_SCREENSHOTS,{recursive:true});await p.screenshot({path:process.env.MUNCH_SMOKE_SCREENSHOTS+'/'+name+'.png'})}
try{
 await p.goto(origin.href);await p.locator('#play:enabled').waitFor({timeout:32000});await p.locator('#play').click()
 await mode.filter({hasText:'Plant your first wheat'}).waitFor()
 const hidden=async()=>{for(const id of ['flight','resources','bar','menu','explore','planet','Storage'])assert(await p.locator('#'+id).isHidden(),id+' must not overwhelm a beginner')}
 await hidden();assert.equal(await p.locator('#more').count(),0);assert.equal(await p.locator('#level-label').textContent(),'LVL 1');assert(await p.locator('#panel').isHidden())
 await snapshot('clean-slate')
 const start=Date.now()
 await quick.filter({hasText:'Plant wheat'}).click();assert(await place.isEnabled());assert.equal(ops.length,0);await snapshot('plant-preview')
 await p.locator('#cancel').click();await quick.filter({hasText:'Plant wheat'}).click();await place.click()
 await mode.filter({hasText:/Wheat is being built|Watch your first harvest|Turn wheat into flour/}).waitFor()
 await quick.filter({hasText:'Build mill'}).waitFor({timeout:35000});await hidden();assert.equal(await p.locator('#xp-label').textContent(),'10 XP');await snapshot('first-harvest')
 const first=Date.now()-start
 assert.equal(ops.length,1);assert.equal(ops[0].type,'farm')
 // The UI reveals only a single useful step at a time; all operations are real.
 for(const [type,label] of [['mill','Build mill'],['oven','Build oven'],['garden','Plant tomatoes'],['grill','Build grill'],['port','Build spaceport']]){
  await quick.filter({hasText:label}).waitFor({timeout:60000})
  await quick.click();assert(await place.isEnabled());await place.click()
  const expected={mill:'LVL 2',oven:'LVL 2',garden:'LVL 3',grill:'LVL 3',port:'LVL 4'}[type]
  await p.locator('#level-label').filter({hasText:expected}).waitFor()
  assert(await p.locator('#flight').isHidden());assert(await p.locator('#Storage').isHidden())
 }
 await quick.filter({hasText:'Plan route'}).waitFor({timeout:90000});await quick.click();assert(await place.isEnabled());await place.click()
 await mode.filter({hasText:'First delivery!'}).waitFor({timeout:120000})
 assert.deepEqual(ops.map(x=>x.type),['farm','mill','oven','garden','grill','port','belt']);assert.equal(ops.at(-1).firstHarvest,true)
 await snapshot('first-delivery')
 await quick.filter({hasText:'Fleet orders'}).click();await p.locator('#panel[open]').waitFor();assert(await p.locator('.chain').isHidden());assert(await p.locator('#rush').isHidden());await p.locator('#close').click()
 assert(await p.locator('#flight').isVisible());assert(await p.locator('#bar').isVisible());assert.equal(await p.locator('#level-label').textContent(),'LVL 5');assert.equal(await p.locator('#xp-label').textContent(),'90 XP');assert(await p.locator('#menu').isHidden());assert(await p.locator('#slots').isHidden())
 await p.reload();await p.locator('#play:enabled').waitFor({timeout:32000});await p.locator('#play').click();await p.locator('#flight').waitFor({state:'visible',timeout:15000})
 assert(await p.locator('#game-fatal').isHidden());assert.deepEqual(errors,[])
 console.log('PASS',portrait?'portrait':'desktop','first crop',first+'ms','first actual delivery',(Date.now()-start)+'ms','seven real build commands, no artificial cargo and progress persisted')
}finally{await browser.close()}
