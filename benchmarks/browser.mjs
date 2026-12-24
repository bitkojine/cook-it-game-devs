import {createRequire} from 'node:module';
import {performance} from 'node:perf_hooks';
import {writeFile} from 'node:fs/promises';
import os from 'node:os';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);const {chromium}=require(process.env.MUNCH_PLAYWRIGHT_PATH||'playwright');
const url=new URL(process.env.MUNCH_BENCH_URL||'http://127.0.0.1:18787');assert.ok(['127.0.0.1','localhost'].includes(url.hostname),'Benchmark must use local isolated world only');
const profiles=[{name:'portrait-DPR3',viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true},{name:'desktop-DPR1',viewport:{width:1100,height:850},deviceScaleFactor:1}];
const duration=Number(process.env.MUNCH_BENCH_SAMPLE_MS||4500);
const results=[];const stats=xs=>{if(!xs.length)return {n:0,p50:null,p95:null,p99:null,max:null,mean:null};const a=xs.toSorted((a,b)=>a-b);const p=q=>+(a[Math.max(0,Math.ceil(q*a.length)-1)]||0).toFixed(2);return {n:a.length,p50:p(.5),p95:p(.95),p99:p(.99),max:p(1),mean:+(a.reduce((s,n)=>s+n,0)/Math.max(1,a.length)).toFixed(2)}};
for(const profile of profiles.filter(p=>!process.env.MUNCH_BENCH_PROFILE||p.name===process.env.MUNCH_BENCH_PROFILE)){
 const browser=await chromium.launch({...(process.env.MUNCH_CHROMIUM_PATH?{executablePath:process.env.MUNCH_CHROMIUM_PATH}:{}),headless:true,timeout:20000,args:[...(process.env.MUNCH_BENCH_SOFTWARE==='0'?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader']),'--disable-dev-shm-usage']});
 const {name,...device}=profile;const context=await browser.newContext({...device,reducedMotion:'reduce'});const errors=[],requests=[],unfinished=new Map(),scenarios=[];
 try{
 await context.addInitScript(()=>{
  const b=window.__bench={draws:0,log:[],long:[],fps:[],last:0,lastWall:0};
  new PerformanceObserver(e=>{for(const t of e.getEntries())b.long.push({start:t.startTime,duration:t.duration})}).observe({type:'longtask',buffered:true});
  const gl=WebGL2RenderingContext.prototype;
  for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const orig=gl[name];gl[name]=function(...args){const result=orig.apply(this,args);b.draws++;return result}}
  function raf(t){const wall=performance.now();if(b.lastWall)b.fps.push({t:wall,delta:wall-b.lastWall,rafDelta:t-b.last});b.last=t;b.lastWall=wall;requestAnimationFrame(raf)}requestAnimationFrame(raf);
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});const cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');await cdp.send('Network.enable');
 cdp.on('Network.requestWillBeSent',p=>{if(p.request.url.startsWith(url.origin))unfinished.set(p.requestId,{url:p.request.url,method:p.request.method,started:p.timestamp})});
 cdp.on('Network.responseReceived',p=>{const r=unfinished.get(p.requestId);if(r)r.status=p.response.status});
 cdp.on('Network.loadingFinished',p=>{const r=unfinished.get(p.requestId);if(r){requests.push({...r,ms:(p.timestamp-r.started)*1000,wireBytes:p.encodedDataLength});unfinished.delete(p.requestId)}});
 cdp.on('Network.loadingFailed',p=>{const r=unfinished.get(p.requestId);if(r){requests.push({...r,error:p.errorText,canceled:p.canceled});unfinished.delete(p.requestId)}});
 const start=performance.now();await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:45000});await page.waitForFunction(()=>!document.querySelector('#play').disabled||!document.querySelector('#game-fatal').hidden,{}, {timeout:90000});assert.ok(await page.locator('#game-fatal').isHidden());
 const bootMs=performance.now()-start;
 const gl=await page.evaluate(()=>{const canvas=document.querySelector('#map'),g=canvas.getContext('webgl2'),ext=g.getExtension('WEBGL_debug_renderer_info');return {renderer:ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),vendor:ext?g.getParameter(ext.UNMASKED_VENDOR_WEBGL):g.getParameter(g.VENDOR),canvas:[canvas.width,canvas.height],css:[canvas.clientWidth,canvas.clientHeight],dpr:devicePixelRatio}});
 async function sample(label,drive){
  const before=await page.evaluate(()=>({time:performance.now(),draws:window.__bench.draws}));const bmet=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(v=>[v.name,v.value]));
  const driveStart=performance.now();let driveError=null;try{if(drive)await Promise.race([drive(duration),new Promise((_,reject)=>setTimeout(()=>reject(new Error("Input dispatch exceeded sample window + 8 seconds")),duration+8000))]);else await new Promise(r=>setTimeout(r,duration));}catch(e){driveError=String(e)}
  const a=await page.evaluate(before=>({time:performance.now(),draws:window.__bench.draws,frames:window.__bench.fps.filter(x=>x.t>=before.time).map(x=>x.delta),long:window.__bench.long.filter(x=>x.start>=before.time).map(x=>x.duration),jsHeap:performance.memory?.usedJSHeapSize}),before);
  const amet=Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(v=>[v.name,v.value]));const period=a.time-before.time,frameGaps=a.frames.filter(x=>x<10000);const s={label,driveError,durationMs:+period.toFixed(1),wallMs:+(performance.now()-driveStart).toFixed(1),frameTimeMs:stats(frameGaps),fps:+(frameGaps.length/(period/1000)).toFixed(2),framesOver16_7ms:frameGaps.filter(x=>x>16.7).length,framesOver33_3ms:frameGaps.filter(x=>x>33.3).length,framesOver50ms:frameGaps.filter(x=>x>50).length,webGLDrawCalls:a.draws-before.draws,longTasks:stats(a.long),heapMB:+(amet.JSHeapUsedSize/2**20).toFixed(1),heapDeltaMB:+((amet.JSHeapUsedSize-bmet.JSHeapUsedSize)/2**20).toFixed(1),mainThreadTaskMs:+((amet.TaskDuration-bmet.TaskDuration)*1000).toFixed(1),domNodes:amet.Nodes};scenarios.push(s);console.log(JSON.stringify({profile:name,...s}));if(driveError)throw Error(driveError);
 }
 await sample('orbit-idle');
 const play=performance.now();await page.locator('#play').click({timeout:20000});await page.waitForFunction(()=>!document.querySelector('main').classList.contains('main-menu')&&!document.querySelector('main').classList.contains('landing'),{}, {timeout:90000});await page.locator('#flight').waitFor({state:'visible',timeout:45000});const playMs=performance.now()-play;
 await sample('factory-idle');
 await page.locator('#flight').click({timeout:15000,force:true});await page.locator('#panel[open]').waitFor({timeout:20000});await sample('fleet-dialog');await page.locator('#close').click({timeout:15000,force:true});
 if(!process.env.MUNCH_BENCH_CORE){const map=await page.locator('#map').boundingBox();const center=[map.x+map.width/2,map.y+map.height*.48];
 if(!process.env.MUNCH_BENCH_FAST)await sample('factory-pan',async(ms)=>{const end=performance.now()+ms;while(performance.now()<end){await page.mouse.move(center[0]-35,center[1]);await page.mouse.down();await page.mouse.move(center[0]+35,center[1]+18,{steps:1});await page.mouse.up();await page.mouse.move(center[0]+35,center[1]+18);await page.mouse.down();await page.mouse.move(center[0]-35,center[1],{steps:1});await page.mouse.up();}});
 if(!process.env.MUNCH_BENCH_FAST){await page.locator('#center').click({timeout:20000});await page.locator('#explore').click({timeout:20000});await page.waitForFunction(()=>document.querySelector('main').classList.contains('first-person'),{},{timeout:20000});
 await sample('first-person',async(ms)=>{await page.keyboard.down('KeyW');try{await new Promise(r=>setTimeout(r,ms/2));await page.keyboard.up('KeyW');await page.keyboard.down('KeyS');await new Promise(r=>setTimeout(r,ms/2))}finally{await page.keyboard.up('KeyW');await page.keyboard.up('KeyS')}});
 await page.locator('#exitpov').click({timeout:20000});}await page.locator('#planet').click({timeout:20000});await page.waitForFunction(()=>document.querySelector('main').classList.contains('planet-view'));
 await page.locator('#planet-place').selectOption({label:'Jezero crater'});await sample('regional-zoom-streaming');
 await page.waitForFunction(()=>document.querySelector('#terrain-resolution').textContent.includes('grid')&&!document.querySelector('#terrain-resolution').textContent.includes('14.8 km'),{},{timeout:process.env.MUNCH_BENCH_FAST?15000:120000}).catch(()=>{});await sample('regional-steady');}const regionalQuality=process.env.MUNCH_BENCH_CORE?'not sampled':await page.locator('#terrain-resolution').textContent();
 const network=Object.entries(Object.groupBy(requests,r=>new URL(r.url).pathname.startsWith('/terrain/')?'terrain':new URL(r.url).pathname)).map(([path,rs])=>({path,requests:rs.length,statuses:rs.reduce((s,r)=>(s[r.status??'failed']=(s[r.status??'failed']||0)+1,s),{}),requestMs:stats(rs.map(r=>r.ms).filter(Number.isFinite)),wireBytes:rs.reduce((s,r)=>s+(r.wireBytes||0),0),failed:rs.filter(r=>r.error&&!r.canceled).map(r=>({error:r.error,path:new URL(r.url).pathname}))}));
 const r={name,browser:browser.version(),gl,bootMs:+bootMs.toFixed(1),playMs:+playMs.toFixed(1),regionalQuality,scenarios,network,errors};results.push(r);console.log(JSON.stringify({name,gl,bootMs,playMs,regionalQuality,network,errors}));
 }catch(e){results.push({name,error:String(e),scenarios,errors,requests});console.error(name,e)}finally{
 await writeFile(process.env.MUNCH_BENCH_OUT||'browser-baseline.json',JSON.stringify({schema:1,at:new Date().toISOString(),sourceCommit:process.env.MUNCH_SOURCE_SHA||'record separately',note:'Chromium software WebGL (SwiftShader) on local cloud Linux, not native iOS GPU; page rAF cadence, not display compositor FPS. Fixture and regional network use local dev HTTP and public NASA elevation source.',cpu:os.cpus()[0].model,logicalCPUs:os.availableParallelism(),profiles:results},null,2));
 await Promise.race([browser.close().catch(()=>{}),new Promise(r=>setTimeout(r,3000))]);}
}
if(results.some(r=>r.error||r.errors?.length))process.exitCode=1;
