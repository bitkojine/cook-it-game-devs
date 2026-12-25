import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
const origin=new URL(process.env.MUNCH_SMOKE_URL||'http://127.0.0.1:18483')
const local=['localhost','127.0.0.1'].includes(origin.hostname)
assert(local||origin.protocol==='https:')
const engine=process.env.MUNCH_SMOKE_ENGINE||'chromium'
const limit=setTimeout(()=>{console.error('Entry smoke exceeded 180s');process.exit(1)},180000)
const browser=await ({chromium,webkit})[engine].launch({...(engine==='chromium'?{executablePath:process.env.MUNCH_CHROMIUM_PATH,args:['--use-gl=angle','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']}:{}),...(!local&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})})
try{
 for(const [name,width,height] of [['portrait',390,844],['desktop',1100,850]]){
  const p=await browser.newPage({viewport:{width,height},isMobile:name==='portrait',hasTouch:name==='portrait'})
  p.setDefaultTimeout(15000)
  if(process.env.MUNCH_GREEN_TOKEN)await p.route(origin.origin+'/**',r=>r.continue({headers:{...r.request().headers(),'OAI-Sites-Authorization':'Bearer '+process.env.MUNCH_GREEN_TOKEN}}))
  await p.addInitScript(()=>{
   window.draws=0
   for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const gl=WebGL2RenderingContext.prototype,f=gl[n]
    gl[n]=function(...args){window.draws++;return f.apply(this,args)}
   }
  })
  const errors=[],statuses=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(new URL(r.url()).pathname==='/world')statuses.push(r.status())})
  p.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/world')errors.push('unexpected POST')})
  const play=p.locator('#play')
  async function enter(label){
   assert(await p.locator('#game-fatal').isHidden())
   assert.equal(await play.textContent(),label)
   const before=await p.evaluate(()=>window.draws),t=Date.now()
   statuses.length=0
   await play.click()
   await p.locator('#flight').waitFor({state:'visible'})
   await p.waitForFunction(n=>window.draws>n&&!document.querySelector('main').matches('.planet-view,.landing,.main-menu'),before)
   assert(statuses.includes(200))
   console.log(name,label,Date.now()-t,'ms',statuses.join(','))
   assert(await p.locator('#game-fatal').isHidden())
   if(label==='Play')await p.locator('#return-menu').click()
  }
  try{
   const t=Date.now()
   await p.goto(origin.href,{waitUntil:'domcontentloaded',timeout:35000})
   await p.locator('#play:enabled').waitFor({timeout:32000})
   console.log(name,'cold menu',Date.now()-t,'ms')
   if(local){
    // Exercise failures through Play without changing the local world.
    const world=origin.origin+'/world'
    await p.route(world,r=>r.fulfill({status:503,body:'offline'}),{times:1})
    await play.click()
    await p.locator('#play:enabled').filter({hasText:'Retry'}).waitFor()
    assert.match(await p.locator('#menu-status').innerText(),/503/)
    assert(await p.locator('#flight').isHidden())
    let checkpoint=0
    await p.route(world,async r=>{
     await new Promise(resolve=>setTimeout(resolve,300))
     await r.fulfill({status:202,json:{catching:true,remaining:++checkpoint===1?3601:1}})
    },{times:2})
    await enter('Retry')
    assert.equal(checkpoint,2)
    assert.deepEqual(statuses.slice(0,3),[202,202,200])
    await p.locator('#return-menu').click()
   }else await enter('Play')
   await enter('Resume')
   assert.deepEqual(errors,[])
  }catch(e){console.error(name,statuses,errors,await p.locator('#menu-status,#fatal-detail').allTextContents().catch(()=>[]));throw e}
  finally{await p.close()}
 }
}finally{await browser.close();clearTimeout(limit)}
