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
async function snapshot(name){
 if(!process.env.MUNCH_SMOKE_SCREENSHOTS)return
 await mkdir(process.env.MUNCH_SMOKE_SCREENSHOTS,{recursive:true})
 await p.screenshot({path:process.env.MUNCH_SMOKE_SCREENSHOTS+'/'+name+'.png'})
}
try{
 await p.goto(origin.href)
 await p.locator('#play:enabled').waitFor({timeout:32000})
 await p.locator('#play').click()
 await p.locator('#flight').waitFor({state:'visible',timeout:15000})
 await quick.filter({hasText:'Plan grill'}).waitFor({timeout:15000})
 const ready=Date.now()
 await snapshot('first-harvest-guide')
 await quick.click()
 await place.filter({hasText:'Place'}).waitFor()
 assert(await place.isEnabled())
 assert.match(await p.locator('#mode').textContent(),/Grill/)
 await snapshot('first-harvest-grill-preview')
 await place.click()
 await p.waitForFunction(()=>document.querySelector('#mode').textContent.includes('grill is being built')||document.querySelector('#mode').textContent==='Your first conveyor')
 const meaningful=Date.now()-ready
 assert(meaningful<60000)
 await quick.filter({hasText:'Plan route'}).waitFor({timeout:60000})
 await quick.click()
 assert(await place.isEnabled())
 await snapshot('first-harvest-conveyor-preview')
 await place.click()
 await mode.filter({hasText:/Crew building your route|Your conveyor is running|First delivery!/}).waitFor({timeout:20000})
 await mode.filter({hasText:'First delivery!'}).waitFor({timeout:120000})
 const complete=Date.now()-ready
 assert.equal(ops.length,2)
 assert.equal(ops[0].type,'grill')
 assert.equal(ops[1].type,'belt')
 assert.equal(ops[1].firstHarvest,true)
 assert.match(await p.locator('#detail').textContent(),/Your conveyor delivered/)
 await snapshot('first-harvest-completed')
 await quick.filter({hasText:'Fleet orders'}).click()
 await p.locator('#panel[open]').waitFor()
 await p.locator('#close').click()
 assert(await p.locator('#skip-harvest').isHidden())
 await p.reload()
 await p.locator('#play:enabled').waitFor({timeout:32000})
 await p.locator('#play').click()
 await p.locator('#flight').waitFor({state:'visible',timeout:15000})
 assert(await p.locator('#skip-harvest').isHidden())
 assert(await p.locator('#game-fatal').isHidden());assert.deepEqual(errors,[])
 console.log('PASS',portrait?'portrait':'desktop','first useful placement',meaningful+'ms','first actual route delivery',complete+'ms','two real build commands, no artificial cargo and progress persisted')
}finally{await browser.close()}
