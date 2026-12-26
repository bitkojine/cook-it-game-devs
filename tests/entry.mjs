import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
const origin=new URL(process.env.MUNCH_SMOKE_URL||'http://127.0.0.1:8787')
const local=['localhost','127.0.0.1'].includes(origin.hostname)
assert(local||origin.protocol==='https:')
const engine=process.env.MUNCH_SMOKE_ENGINE||'chromium'
const profile=process.env.MUNCH_SMOKE_PROFILE
const profiles=[['portrait',390,844],['desktop',1100,850]].filter(([name])=>!profile||profile===name)
assert(profiles.length,'Unknown MUNCH_SMOKE_PROFILE')
const limit=setTimeout(()=>{console.error('Entry smoke exceeded 180s');process.exit(1)},180000)
const browser=await ({chromium,webkit})[engine].launch({...(engine==='chromium'?{executablePath:process.env.MUNCH_CHROMIUM_PATH,args:['--use-gl=angle','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']}:{}),...(!local&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{})})
try{
 for(const [name,width,height] of profiles){
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:name==='portrait'?3:1,isMobile:name==='portrait',hasTouch:name==='portrait'})
  p.setDefaultTimeout(15000)
  if(process.env.MUNCH_GREEN_TOKEN)await p.route(origin.origin+'/**',r=>r.continue({headers:{...r.request().headers(),'OAI-Sites-Authorization':'Bearer '+process.env.MUNCH_GREEN_TOKEN}}))
  await p.addInitScript(()=>{
   window.draws=0
   addEventListener('click',e=>{
    if(e.target.id==='play'){window.enterAt=performance.now();window.firstFactory=null;window.completed=null;window.widePass=false}
   },true)
   const gl2=WebGL2RenderingContext.prototype,wait=gl2.clientWaitSync
   gl2.clientWaitSync=function(...args){
    const result=wait.apply(this,args)
    if(window.firstFactory&&!window.completed&&(result===this.ALREADY_SIGNALED||result===this.CONDITION_SATISFIED))
     window.completed=performance.now()
    return result
   }
   for(const n of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
    const gl=WebGL2RenderingContext.prototype,f=gl[n]
    gl[n]=function(...args){window.draws++
     if(document.querySelector('main.landing:not(.planet-view)'))window.widePass=true
     if(window.enterAt&&!window.firstFactory&&!document.querySelector('main').matches('.planet-view,.landing,.main-menu'))window.firstFactory=performance.now()
     return f.apply(this,args)}
   }
  })
  const errors=[],statuses=[],network=[]
  const worldEvent=(event,r,extra={})=>{if(new URL(r.url()).pathname==='/world')network.push({event,at:Date.now(),method:r.method(),...extra})}
  p.on('request',r=>worldEvent('request',r))
  p.on('requestfinished',r=>worldEvent('finished',r))
  p.on('requestfailed',r=>worldEvent('failed',r,{reason:r.failure()?.errorText}))
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(new URL(r.url()).pathname==='/world'){statuses.push(r.status());worldEvent('response',r.request(),{status:r.status()})}})
  p.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/world')errors.push('unexpected POST')})
  const play=p.locator('#play')
  async function enter(label){
   assert(await p.locator('#game-fatal').isHidden())
   assert.equal(await play.textContent(),label)
   const before=await p.evaluate(()=>window.draws),t=Date.now()
   statuses.length=0
   await play.click()
   await p.locator('#return-menu').waitFor({state:'visible'})
   await p.waitForFunction(n=>window.draws>n&&!document.querySelector('main').matches('.planet-view,.landing,.main-menu'),before)
   assert(statuses.includes(200))
   const elapsed=Date.now()-t
   await p.waitForFunction(()=>window.completed!==null)
   const timing=await p.evaluate(()=>{
    const requests=performance.getEntriesByType('resource').filter(r=>r.name.endsWith('/world')&&r.startTime>=window.enterAt&&r.startTime<window.firstFactory)
    const received=requests.at(-1)?.responseEnd
    return {widePass:window.widePass,clickToFence:Math.round(window.completed-window.enterAt),clickToDraw:Math.round(window.firstFactory-window.enterAt),clickToData:received?Math.round(received-window.enterAt):null,dataToDraw:received?Math.round(window.firstFactory-received):null}
   })
   assert(!timing.widePass,'Unplayable local factory drawn during descent')
   assert(timing.clickToFence>=timing.clickToDraw)
   assert(timing.clickToDraw>=0,'Missing first factory frame')
   console.log(name,label,elapsed,'ms',statuses.join(','),timing)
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
     worldEvent('mock fulfill',r.request(),{checkpoint:++checkpoint})
     await r.fulfill({status:202,json:{catching:true,remaining:checkpoint===1?3601:1}})
     worldEvent('mock fulfilled',r.request(),{checkpoint})
    },{times:2})
    await enter('Retry')
    assert.equal(checkpoint,2)
    assert.deepEqual(statuses.slice(0,3),[202,202,200])
    await p.locator('#return-menu').click()
   }else await enter('Play')
   await enter('Resume')
   // Take the ordinary Play/Resume timings first, then exercise the
   // background lifecycle separately in the same returning player's page.
   await p.addInitScript(()=>{
   // Reproduce Safari's background-tab startup: hidden documents receive no
   // rendering frames. The test holds that state through the 30s deadline.
   let hidden=true
   Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden})
   Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>hidden?'hidden':'visible'})
   const frame=window.requestAnimationFrame.bind(window),cancelFrame=window.cancelAnimationFrame.bind(window)
   let next=-1
   const pending=new Map()
   window.requestAnimationFrame=cb=>{if(!hidden)return frame(cb);const id=next--;pending.set(id,cb);return id}
   window.cancelAnimationFrame=id=>{if(id<0)pending.delete(id);else cancelFrame(id)}
   window.revealStartup=()=>{hidden=false;document.dispatchEvent(new Event('visibilitychange'));for(const cb of pending.values())frame(cb);pending.clear()}
   })
   await p.reload({waitUntil:'domcontentloaded',timeout:35000})
   await new Promise(resolve=>setTimeout(resolve,31000))
   assert(await p.locator('#game-fatal').isHidden(),'Hidden startup spent foreground deadline')
   assert(await p.locator('#play').isDisabled(),'Play enabled before first frame')
   const revealedAt=Date.now()
   await p.evaluate(()=>window.revealStartup())
   await p.locator('#play:enabled').waitFor({timeout:32000})
   assert(await p.locator('#game-fatal').isHidden())
   console.log(name,'menu after 31s hidden startup',Date.now()-revealedAt,'ms')
   await enter('Resume')
   assert.deepEqual(errors,[])
  }catch(e){console.error(name,statuses,errors,JSON.stringify(network.slice(-80)),await p.locator('#menu-status,#fatal-detail').allTextContents().catch(()=>[]));throw e}
  finally{await p.close()}
 }
}finally{await browser.close();clearTimeout(limit)}
