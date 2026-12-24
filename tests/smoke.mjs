import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdir} from 'node:fs/promises'
const require=createRequire(import.meta.url)
const {chromium,webkit}=require('playwright')
const origin=process.env.MUNCH_SMOKE_URL||'http://127.0.0.1:8787'
const url=new URL(origin)
assert.ok(url.protocol==='https:'||['127.0.0.1','localhost'].includes(url.hostname),'Only HTTPS or local dev origin')
const engine=process.env.MUNCH_SMOKE_ENGINE||'chromium'
const profiles=[{name:'portrait',viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true},{name:'desktop',viewport:{width:1100,height:850},deviceScaleFactor:1}];
for(const profile of profiles.filter(p=>!process.env.MUNCH_SMOKE_PROFILE||p.name===process.env.MUNCH_SMOKE_PROFILE)){
const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(url.protocol==='https:'&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{}),...(process.env.MUNCH_CHROMIUM_PATH?{executablePath:process.env.MUNCH_CHROMIUM_PATH}:{}),...(engine==='chromium'?{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']}: {})})
try {
 {
  const {name,...device}=profile; const context=await browser.newContext({...device, reducedMotion:name==='portrait'?'no-preference':'reduce'})
  if(process.env.MUNCH_GREEN_TOKEN) await context.route('**/*',route=>{const target=new URL(route.request().url());return route.continue({headers:{...route.request().headers(),...(target.origin===url.origin?{'OAI-Sites-Authorization':'Bearer '+process.env.MUNCH_GREEN_TOKEN}:{})}})})
  // Count genuine GPU draw calls, without replacing the renderer or responses.
  await context.addInitScript(()=>{
   window.__mmSmoke={draws:0,textures:[]};const gl=WebGL2RenderingContext.prototype;
   const storage=gl.texStorage2D;gl.texStorage2D=function(...args){window.__mmSmoke.textures.push([args[3],args[4]]);return storage.apply(this,args)};
   const upload=gl.texImage2D;gl.texImage2D=function(...args){if(args.length>=9)window.__mmSmoke.textures.push([args[3],args[4]]);return upload.apply(this,args)};
   for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
    const original=gl[name];gl[name]=function(...args){const result=original.apply(this,args);window.__mmSmoke.draws++;return result}
   }
  })
  const page=await context.newPage();const errors=[];const failures=[];const posts=[]
  page.on('pageerror',e=>errors.push(e.stack||e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('requestfailed',r=>{if(new URL(r.url()).origin===url.origin)failures.push(r.failure()?.errorText)});page.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/world')posts.push(r.url())})
  try{
   const response=await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:45000});assert.equal(response?.status(),200)
   assert.equal(new URL(page.url()).origin,url.origin,'Unexpected redirect')
   await page.waitForFunction(()=>!document.querySelector('#play').disabled||!document.querySelector('#game-fatal').hidden,{},{timeout:45000})
   assert.ok(await page.locator('#game-fatal').isHidden(),await page.locator('#fatal-detail').textContent())
   assert.equal(await page.locator('#play').textContent(),'Play');assert.ok(await page.locator('#map').isVisible())
   console.log(name+': planet ready');const initial=await page.evaluate(()=>window.__mmSmoke.draws);assert.ok(initial>0,'Planet must perform a genuine WebGL draw')
   const globe=await page.evaluate(()=>({textures:window.__mmSmoke.textures,canvas:[document.querySelector('#map').width,document.querySelector('#map').height],dpr:devicePixelRatio,css:[document.querySelector('#map').clientWidth,document.querySelector('#map').clientHeight]}));assert.ok(globe.textures.some(([w,h])=>w===1440&&h===720),'Globe must sample the full measured MOLA grid on the GPU');assert.deepEqual(globe.canvas,globe.css.map(n=>Math.floor(n*Math.min(2,globe.dpr))),'Globe must draw at display backing resolution')
   if(process.env.MUNCH_SMOKE_SCREENSHOTS){await mkdir(process.env.MUNCH_SMOKE_SCREENSHOTS,{recursive:true});await page.screenshot({path:`${process.env.MUNCH_SMOKE_SCREENSHOTS}/${profile.name}-globe.png`})}
   await page.locator('#play').click({timeout:15000});await page.waitForFunction(()=>!document.querySelector('main').classList.contains('main-menu')&&!document.querySelector('main').classList.contains('landing'),{},{timeout:90000})
   await page.locator('#flight').waitFor({state:'visible',timeout:15000});assert.match(await page.locator('#fleetname').textContent(),/Deliver \d+ Burgers/)
   console.log(name+': factory visible');await page.waitForFunction(n=>window.__mmSmoke.draws>n,initial,{timeout:15000});const after=await page.evaluate(()=>window.__mmSmoke.draws);assert.ok(after>initial,'Factory must render after Play')
   await page.locator('#flight').click();await page.locator('#panel[open]').waitFor();assert.match(await page.locator('#copy').textContent(),/burgers loaded/);await page.locator('#close').click()
   console.log(name+': Fleet inspected');
   await page.locator('#planet').click();await page.waitForFunction(()=>document.querySelector('main').classList.contains('planet-view'))
   const originalScale=await page.locator('#scale-label').textContent();const map=await page.locator('#map').boundingBox();await page.mouse.move(map.x+map.width/2,map.y+map.height*.46);await page.mouse.wheel(0,-1600)
   await page.waitForFunction(s=>document.querySelector('#scale-label').textContent!==s,originalScale)
   const closer=await page.locator('#scale-label').textContent();await page.mouse.wheel(0,1600);await page.waitForFunction(s=>document.querySelector('#scale-label').textContent!==s,closer)
   await page.locator('#center').click();await page.waitForFunction(()=>!document.querySelector('main').classList.contains('planet-view'))
   await page.locator('#return-menu').click();assert.equal(await page.locator('#play').textContent(),'Resume');await page.locator('#play').click();await page.locator('#flight').waitFor({state:'visible',timeout:90000})
   assert.ok(await page.locator('#game-fatal').isHidden());assert.equal(posts.length,0,'Live smoke must not mutate the shared world');assert.deepEqual(errors,[]);assert.deepEqual(failures,[])
   if(process.env.MUNCH_SMOKE_SCREENSHOTS){await mkdir(process.env.MUNCH_SMOKE_SCREENSHOTS,{recursive:true});await page.screenshot({path:`${process.env.MUNCH_SMOKE_SCREENSHOTS}/${profile.name}.png`})}
   console.log(`PASS ${engine} ${profile.name}: ${initial} planet draws, ${after-initial} additional draws, Play → factory → Fleet interaction → Resume; no world mutations`)
  }catch(e){try{console.error('UI state:',await page.locator('#menu-status').textContent(),await page.locator('#fatal-detail').textContent(),errors,failures)}catch{};throw e}finally{await context.close()}
 }
}finally{await browser.close()}
}
