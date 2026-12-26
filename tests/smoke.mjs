const smokeDeadline=setTimeout(()=>{console.error('WebGL smoke exceeded 240 seconds');process.exit(1)},240000);smokeDeadline.unref()
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdir} from 'node:fs/promises'
const require=createRequire(import.meta.url)
const {chromium,webkit}=require('playwright')
const origin=process.env.MUNCH_SMOKE_URL||'http://127.0.0.1:8787'
const url=new URL(origin)
assert.ok(url.protocol==='https:'||['127.0.0.1','localhost'].includes(url.hostname),'Only HTTPS or local dev origin')
const engine=process.env.MUNCH_SMOKE_ENGINE||'chromium'
const profiles=[{name:'portrait',viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true},{name:'desktop',viewport:{width:1100,height:850},deviceScaleFactor:1}];
for(const profile of profiles.filter(p=>!process.env.MUNCH_SMOKE_PROFILE||p.name===process.env.MUNCH_SMOKE_PROFILE)){
const browser=await (engine==='webkit'?webkit:chromium).launch({headless:true,...(url.protocol==='https:'&&process.env.HTTPS_PROXY?{proxy:{server:process.env.HTTPS_PROXY}}:{}),...(process.env.MUNCH_CHROMIUM_PATH?{executablePath:process.env.MUNCH_CHROMIUM_PATH}:{}),...(engine==='chromium'?{args:['--use-gl=angle','--in-process-gpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']}: {})})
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
  page.on('pageerror',e=>errors.push(e.stack||e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('requestfailed',r=>{if(new URL(r.url()).origin===url.origin&&!(new URL(r.url()).pathname.startsWith('/terrain/')&&r.failure()?.errorText==='net::ERR_ABORTED'))failures.push(r.failure()?.errorText)});page.on('request',r=>{if(r.method()==='POST'&&new URL(r.url()).pathname==='/world')posts.push(r.url())})
  try{
   const response=await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:45000});assert.equal(response?.status(),200)
   assert.equal(new URL(page.url()).origin,url.origin,'Unexpected redirect')
   await page.waitForFunction(()=>!document.querySelector('#play').disabled||!document.querySelector('#game-fatal').hidden,{},{timeout:45000})
   assert.ok(await page.locator('#game-fatal').isHidden(),await page.locator('#fatal-detail').textContent())
   assert.equal(await page.locator('#play').textContent(),'Play');assert.ok(await page.locator('#map').isVisible());assert.ok(await page.locator('#menu-status').isHidden());assert.ok(await page.locator('#planet-labels').isHidden());assert.equal((await page.locator('#start-menu').innerText()).replace(/\s+/g,' ').trim(),'Mechanical Munchies The Last Harvest Play')
   console.log(name+': planet ready');const initial=await page.evaluate(()=>window.__mmSmoke.draws);assert.ok(initial>0,'Planet must perform a genuine WebGL draw')
   const globe=await page.evaluate(()=>({textures:window.__mmSmoke.textures,canvas:[document.querySelector('#map').width,document.querySelector('#map').height],dpr:devicePixelRatio,css:[document.querySelector('#map').clientWidth,document.querySelector('#map').clientHeight]}));assert.ok(globe.textures.some(([w,h])=>w===1440&&h===720),'Globe must sample the full measured MOLA grid on the GPU');assert.deepEqual(globe.canvas,globe.css.map(n=>Math.floor(n*globe.dpr)),'Globe must draw at display backing resolution')
   if(process.env.MUNCH_SMOKE_SCREENSHOTS){await mkdir(process.env.MUNCH_SMOKE_SCREENSHOTS,{recursive:true});await page.screenshot({path:`${process.env.MUNCH_SMOKE_SCREENSHOTS}/${profile.name}-globe.png`})}
   await page.locator('#play').click({timeout:15000});await page.waitForFunction(()=>!document.querySelector('main').classList.contains('main-menu')&&!document.querySelector('main').classList.contains('landing'),{},{timeout:90000})
   await page.locator('#actions').waitFor({state:'visible',timeout:15000});assert(await page.locator('#flight').isHidden());assert(await page.locator('#bar').isHidden());assert(await page.locator('#resources').isHidden());assert(await page.locator('#panel').isHidden(),'No modal should interrupt discovery')
   assert(await page.locator('#mode').textContent());assert.equal(await page.locator('#more').count(),0)
   assert.equal(await page.locator('#level-label').textContent(),'LVL 1');assert.equal(await page.locator('#xp-label').textContent(),'0 XP')
   console.log(name+': factory visible');await page.waitForFunction(n=>window.__mmSmoke.draws>n,initial,{timeout:15000});const after=await page.evaluate(()=>window.__mmSmoke.draws);assert.ok(after>initial,'Factory must render after Play')
   const quick=page.locator('#quick')
   if(await quick.isVisible()&&/Plant|Build|Plan route/.test(await quick.textContent())){
    await quick.click();await page.locator('#ok:enabled').waitFor();await page.locator('#cancel').click()
    console.log(name+': first action preview and cancel')
   }
   assert(await page.locator('#bar').isHidden());assert(await page.locator('#flight').isHidden())
   const map=await page.locator('#map').boundingBox();await page.mouse.move(map.x+map.width/2,map.y+map.height*.46)
   const scales=[];const cdp=name==='portrait'&&engine==='chromium'?await context.newCDPSession(page):null
   async function zoom(inward){
    if(!cdp){await page.mouse.wheel(0,inward?-1600:1600);return}
    const cx=map.x+map.width/2,cy=map.y+map.height*.46
    // Combine a pinch with a small twist on the first orbit step.
    const points=(radius,turn=0)=>[-1,1].map((sign,i)=>({
     x:cx+sign*radius*Math.cos(turn),y:cy+sign*radius*Math.sin(turn),id:i+1
    }))
    const start=inward?20:100,end=inward?100:20
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(start)})
    for(let i=1;i<=5;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(start+(end-start)*i/5,scales.length===1?.06*i:0)})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
   }
   await zoom(false);await page.waitForFunction(()=>document.querySelector('main').classList.contains('planet-view'))
   // Beginners can reach the globe by gesture alone, without an unlocked Planet button.
   const orbitalScale=name==='portrait'?'1000 km':'500 km'
   for(let i=0;i<12&&(await page.locator('#scale-label').textContent())!==orbitalScale;i++){
    const scale=await page.locator('#scale-label').textContent();await zoom(false)
    await page.waitForFunction(s=>document.querySelector('#scale-label').textContent!==s,scale,{timeout:30000})
   }
   assert.equal(await page.locator('#scale-label').textContent(),orbitalScale,'Must reach full-planet scale by actual gestures')
   const verifyNative=async()=>{const v=await page.evaluate(()=>({w:document.querySelector('#map').width,h:document.querySelector('#map').height,cw:document.querySelector('#map').clientWidth,ch:document.querySelector('#map').clientHeight,dpr:devicePixelRatio}));assert.equal(v.w,Math.floor(v.cw*v.dpr));assert.equal(v.h,Math.floor(v.ch*v.dpr))}
   for(let i=0;i<9;i++){
    const scale=await page.locator('#scale-label').textContent();scales.push(scale);console.log(name+': zoom step '+i+' '+scale);await verifyNative()
    if(process.env.MUNCH_SMOKE_SCREENSHOTS)await page.screenshot({path:`${process.env.MUNCH_SMOKE_SCREENSHOTS}/${profile.name}-scale-${i}.png`,timeout:90000})
    const before=await page.evaluate(()=>window.__mmSmoke.draws)
    await zoom(true)
    await page.waitForFunction(s=>!document.querySelector('main').classList.contains('planet-view')||document.querySelector('#scale-label').textContent!==s,scale,{timeout:60000})
    await page.waitForFunction(n=>window.__mmSmoke.draws>n,before,{timeout:60000})
    if(!await page.locator('main').evaluate(el=>el.classList.contains('planet-view')))break
   }
   assert.ok(scales.length>=6&&new Set(scales).size===scales.length,'Zoom must traverse distinct globe, regional and local scales');assert.ok(!await page.locator('main').evaluate(el=>el.classList.contains('planet-view'))||scales.some(s=>/^\d+ m$/.test(s)),'Zoom must reach metre-scale terrain');if(await page.locator('main').evaluate(el=>el.classList.contains('planet-view'))){await page.locator('#center').click();await page.waitForFunction(()=>!document.querySelector('main').classList.contains('planet-view'))}await verifyNative()
   console.log(name+': native-resolution zoom sweep '+scales.join(' → '))
   await zoom(false);await page.waitForFunction(()=>document.querySelector('main').classList.contains('planet-view'))
   await verifyNative()
   if(process.env.MUNCH_REQUIRE_TERRAIN==='1'){
    // Anchor a measured regional view via a real landmark UI, then wait for
    // validated signed tiles to be resident and the actual GPU atlas to render.
    await page.locator('#planet-place').selectOption({label:'Jezero crater'})
    await page.waitForFunction(()=>document.querySelector('#terrain-resolution').textContent.includes('grid')&&!document.querySelector('#terrain-resolution').textContent.includes('14.8 km')&&window.__mmSmoke.textures.some(([w,h])=>w===780&&h===780),{},{timeout:180000})
    console.log(name+': measured regional terrain loaded '+await page.locator('#terrain-resolution').textContent())
   }
   await page.locator('#center').click();await page.waitForFunction(()=>!document.querySelector('main').classList.contains('planet-view'))
   await page.locator('#return-menu').click();assert.equal(await page.locator('#play').textContent(),'Resume');await page.locator('#play').click();await page.waitForFunction(()=>!document.querySelector('main').classList.contains('main-menu')&&!document.querySelector('main').classList.contains('landing'),{},{timeout:90000});await page.locator('#actions').waitFor({state:'visible',timeout:90000})
   assert.ok(await page.locator('#game-fatal').isHidden());assert.equal(posts.length,0,'Live smoke must not mutate the shared world');assert.deepEqual(errors,[]);assert.deepEqual(failures,[])
   if(process.env.MUNCH_SMOKE_SCREENSHOTS){await mkdir(process.env.MUNCH_SMOKE_SCREENSHOTS,{recursive:true});await page.screenshot({path:`${process.env.MUNCH_SMOKE_SCREENSHOTS}/${profile.name}.png`})}
   console.log(`PASS ${engine} ${profile.name}: ${initial} planet draws, ${after-initial} additional draws, Play → factory → first action → Resume; no world mutations`)
  }catch(e){try{console.error('UI state:',await page.locator('#menu-status').textContent(),await page.locator('#fatal-detail').textContent(),errors,failures)}catch{};throw e}finally{await context.close()}
 }
}finally{await browser.close()}
}
