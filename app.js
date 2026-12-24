import {makeView} from './view.js'
import {MovementInput} from './movement-input.js'
import {checkPlan} from './construction.mjs'
import {emotion,faces} from './emotions.js'
import {terrain,types,duration,capacity} from './world.mjs'
const $=id=>document.getElementById(id)
const shapes={
 farm:'M12 22V5M12 12Q3 12 4 4Q12 6 12 12M12 17Q21 17 20 9Q12 10 12 17M3 22H21',
 mill:'M6 22L8 10H16L18 22ZM12 10L20 2M4 2L20 18M4 18L12 10M10 22V17H14V22',
 oven:'M3 6H21V22H3ZM7 18V11H17V18ZM7 2V6M16 2V6M9 14H15',
 port:'M7 17V9Q7 5 12 2Q17 5 17 9V17ZM7 12L3 17V21L7 18M17 12L21 17V21L17 18M12 20V23M10 9H14',
 garage:'M2 9L12 3L22 9V21H2ZM6 21V12H18V21M6 16H18',
 road:'M3 22L7 2H17L21 22M12 4V7M12 11V14M12 18V21',
 menu:'M4 6H20M4 12H20M4 18H20',list:'M9 5H21M9 12H21M9 19H21M3 5H4M3 12H4M3 19H4',
 center:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15M8 12H16M12 8V16',
 remove:'M4 6H20M9 3H15M6 6L7 21H17L18 6M10 10V17M14 10V17',
 inspect:'M17 10A7 7 0 1 1 3 10A7 7 0 1 1 17 10M15 15L22 22',
}
const fills={farm:'#ffbe39',mill:'#49b9b1',oven:'#f9783f',port:'#ffa43b',garage:'#7eb9ec',road:'#d8ba88',remove:'#ff9473',inspect:'#90d4c3'}
function icon(k){
 const path=shapes[k]
 const wheat='<path stroke="#945220" stroke-width="2" d="M5 23L18 4"/>'+[0,1,2].map(i=>'<g transform="translate('+i*3+' '+(-i*5)+') rotate(30 8 16)"><ellipse fill="#ffb400" cx="6" cy="15" rx="2.5" ry="4"/><ellipse fill="#ffdc4c" cx="11" cy="15" rx="2.5" ry="4"/></g>').join('')
 const burger='<path fill="#d77310" d="M2 14h20q0 8-10 8T2 14"/><rect x="1" y="12" width="22" height="6" rx="3" fill="#783214"/><path fill="#72b620" d="M1 11h22l-5 5-6-2-5 2z"/><path fill="#ffb62b" d="M1 11Q2 2 12 2t11 9Q13 15 1 11"/><path stroke="#fff1ab" d="M7 7h1m4-2h1m2 3h1"/>'
 const tomato='<circle fill="#e52b12" cx="12" cy="14" r="9"/><path fill="#4a9918" d="M12 7l7-3-3 5 4 3-8-2-6 2 2-4-4-4 7 3V1h2z"/><circle fill="white" cx="7" cy="13" r="1.5"/>'
 const machine='<path fill="#944619" d="M2 10l13-5 7 3v12l-8 3-12-3z"/><path fill="#fff1d2" d="M2 8l7-4 13 3-8 4z"/><path fill="#ffaf27" d="M14 11l8-4v12l-8 4z"/><path fill="#eee7d0" d="M2 8l12 3v12L2 20z"/><path fill="#3c4448" d="M4 13l8 2v6l-8-2z"/><path fill="#ff9518" d="M5 15l6 1v3l-6-1z"/>'
 const belt='<path fill="#e78b17" d="M1 16l14-10 8 3v4L9 23l-8-3z"/><path fill="#3d4347" d="M1 16L15 6l8 3L9 19z"/><path stroke="#d7d0c0" d="M5 14l7 3m-4-5 7 3m-4-5 7 3m-4-5 7 3"/>'
 
 const art={
 alloy:'<path fill="#bcdbe6" d="M2 14l5-8h14l-5 8z"/><path fill="#6ba6c4" d="M2 14h14v5H2zm14 0 5-8v5l-5 8z"/>',
 bot:'<rect x="2" y="6" width="20" height="15" rx="4" fill="#ffb332"/><rect x="5" y="10" width="14" height="7" rx="3" fill="#153044"/><path stroke="#bafbf2" d="M9 13v1m6-1v1"/><path stroke="#ffb332" d="M12 3v3"/>',
 wheat,burger,tomato,garden:tomato,grill:burger,belt,garage:machine,
 farm:'<path fill="#7fa42a" d="M1 15l11-5 11 5v4l-11 5-11-5z"/>'+[0,5,10].map(i=>'<g transform="translate('+i+',0) scale(.61 .78)">'+wheat+'</g>').join(''),
 oven:machine+'<path fill="#8f4928" d="M9 7V2h5v6z"/><path fill="#3d4244" d="M8 1h7v3H8z"/>',
 storage:'<path fill="#f3e5cf" d="M4 5h16v15q-8 5-16 0z"/><ellipse fill="#8e9295" cx="12" cy="5" rx="8" ry="4"/><path fill="#252e37" d="M9 2h6v3H9z"/><path stroke="#d0811f" d="M12 19v-7m0 4-3-3m3 1 3-3"/>',
 menu:'<path stroke-width="4" d="M12 5v.1M12 12v.1M12 19v.1"/>'
 }
 return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(art[k]?'<g stroke="#183444" stroke-width="1">'+art[k]+'</g>':'<path d="'+path+'" fill="'+(fills[k]||'none')+'"/>')+'</svg>'
}
for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon)
const canvas=$('map')
let view
try{view=makeView(canvas)}catch(e){$('detail').textContent='This build needs WebGL 2. Open it in Safari or Chrome.';throw e}
let state,stamp=0,mode='inspect',cat='Food',marks=[],inspect,drag,pinch,waiting=false,online=false,toastTimer,dialog='',lastFleet
const categories={Farm:['farm','garden'],Process:['grill','mill','oven','garage'],Route:['belt','road','remove'],Storage:['storage','port']}
const occupied=k=>state?.structures[k]||state?.belts.find(l=>l.path.slice(1,-1).includes(k))
const names={inspect:'Inspect',remove:'Salvage'}
const text=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v}
function notify(msg){text('toast',msg);$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2600)}
function choose(k){
 mode=k;marks=[];inspect=null
 $('slots').hidden=k==='inspect'
 for(const n of ['tabs','center','menu'])$(n).hidden=k!=='inspect'

 for(const el of $('slots').children)el.setAttribute('aria-pressed',el.id===mode)
 update()
}
function tabs(name){
 cat=name
 for(const b of $('tabs').children)b.setAttribute('aria-pressed',b.textContent===name)
 $('slots').replaceChildren()
 for(const k of categories[cat]){
  const el=document.createElement('button');el.id=k
  el.innerHTML=icon(k)+(types[k]?.label||names[k])+'<small>'+(types[k]?types[k].cost+' alloy':k==='remove'?'Refund':'Details')+'</small>'
  el.onclick=()=>choose(k===mode?'inspect':k);$('slots').append(el)
 }
 choose(categories[cat][0])
}
for(const name of Object.keys(categories)){
 const b=document.createElement('button');b.id=name;b.innerHTML=icon(({Farm:'farm',Process:'oven',Route:'belt',Storage:'storage'})[name])+name;b.onclick=()=>tabs(name);$('tabs').append(b)
}

let operator=localStorage.getItem('mm.operator')
if(!operator){operator=crypto.randomUUID();localStorage.setItem('mm.operator',operator)}
async function sync(op){
 if(waiting)return
 waiting=true
 try{
  const res=await fetch('/world',{method:op?'POST':'GET',headers:{'Content-Type':'application/json','X-Player':operator},body:op?JSON.stringify(op):undefined,cache:'no-store'})
  if(res.status===202){notify('Catching up on production…');return}
  if(!res.ok)throw Error('offline')
  state=await res.json();stamp=performance.now();online=true
  if(lastFleet&&lastFleet!==state.fleet)notify('Fleet launched · '+state.log[0].shipped+' burgers shipped')
  lastFleet=state.fleet
  if(state.error)notify(state.error)
  else if(op){choose('inspect');notify(op.action==='pledge'?'Manifest signed':'Work queued · '+op.cells.length+' site'+(op.cells.length===1?'':'s'))}
 }catch{online=false;notify('Reconnecting · check site before retrying')}
 finally{waiting=false;update()}
}
let queued
function submit(op){
 if(queued)return
 if(waiting){queued=op;const wait=setInterval(()=>{if(!waiting){clearInterval(wait);queued=null;sync(op)}},40)}
 else sync(op)
}
function now(){return state.serverTime/1000+Math.min(1.5,(performance.now()-stamp)/1000)}
function action(label,desc,btn,disabled=false){
 text('mode',label);text('detail',desc)
 $('actions').hidden=!label
 $('controls').hidden=mode==='inspect'&&!inspect
 $('quick').hidden=btn!=='Build grill'
 if(btn==='Build grill')text('quick',btn)
 $('ok').hidden=!btn
 if(btn){text('ok',btn);$('ok').disabled=disabled}
}
function name(k){return types[state.structures[k]?.type]?.label||(occupied(k)?'Conveyor':'Site')}
function update(){
 if(!state)return
 const s=state
 for(const item of ['wheat','tomato','burger']){
  text(item,Object.values(s.structures).reduce((sum,b)=>sum+(types[b.type].output===item?b.output:0),item==='burger'?s.delivered:0))
 }
 const left=Math.max(0,Math.ceil(s.due-now()))
 text('clock',online?Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'Offline')
 const total=s.pledge||12
 const loaded=Math.min(total,Math.max(0,s.delivered-(s.pledge?s.ahead:0)))
 text('fleetname','Deliver '+total+' Burgers')
 text('count',loaded+' / '+total)
 $('fill').style.width=loaded/total*100+'%'
 const k=marks[0]
 if(mode==='remove'){
  const error=k?checkPlan(s,{action:'remove',cells:marks}).error:''
  action('Salvage',k?error||'Remove '+name(k)+' and its stock? Shared site.':'Tap a completed building. A bot recovers the alloy.','Remove',!online||!k||!!error)
 }else if(mode!=='inspect'){
  const bill=types[mode].cost*Math.max(1,marks.length-Number(mode==='belt'))
  const error=k?checkPlan(s,{action:'build',type:mode,cells:marks}).error:''
  const hint=mode==='belt'?'Drag from a producing machine to its matching input.':mode==='road'?'Drag across free land to draw roads.':'Tap your preferred plot to preview the building.'
  const selected=mode==='belt'||mode==='road'?marks.length+' tiles · '+(mode==='belt'?'one-way cargo':'two-way path'):(terrain[k]?.rich?'Rich soil':'Grassland')+' · Ready to build'
  action(types[mode].label+' · '+bill+' of '+s.stock+' alloy',!online?'Offline · placement paused':!k?hint:error||selected,'Place',!online||!k||!!error)
 }else if(inspect){
  const b=s.structures[inspect],v=terrain[inspect],plan=s.plans.find(p=>p.k===inspect)
  if(plan)action(types[plan.type].label,plan.bot?'Bot '+plan.bot+' · '+(plan.remove?'Salvaging':'Building'):'Waiting for a free bot')
  else if(b){
   const spec=types[b.type]
   const detail=spec.second?'Buns '+b.input+' + tomatoes '+b.second+' → burgers '+b.output:spec.output?[(spec.input?spec.input+' '+b.input+'/4':'Harvest'),spec.output+' '+b.output+'/'+capacity(b.type)].join(' → ')+' · '+(b.output===capacity(b.type)?'Full':spec.input&&!b.input?'Waiting':'Cycle '+b.progress+'/'+Math.ceil(duration(inspect,b.type))+'s'):b.type==='port'?s.delivered+' burgers ready for pickup':spec.desc
   action(spec.label+' · '+inspect,detail,'Salvage')
  }else if(occupied(inspect))action("Conveyor","Carries cargo every two seconds per tile.","Salvage")
  else action((v.rich?'Rich soil':'Grassland')+' · '+inspect,v.h+' m elevation · '+(v.rich?'Fast harvest':'Standard harvest'))
 }else if(!Object.values(s.structures).some(b=>b.type==='grill')&&!s.plans.some(p=>p.type==='grill'))action('First order','Combine buns and tomatoes.','Build grill')
 else if(s.plans.length)action('Crew working · '+s.plans.length+' queued','Tap a site to check progress.')
 else action('','')
 if($('panel').open)dialogContent()
}
function dialogContent(){
 const s=state
 $('sign').hidden=true; $('jobs').hidden=dialog==='Workers';$('east').hidden=dialog!=='Mechanical Munchies'
 let body=''
 if(dialog==='Fleet'){
  const n=s.pledge||s.offer
  body='<b>Flight '+s.fleet+' · '+$('clock').textContent+'</b><p>'+s.delivered+' burgers loaded. Every three minutes, each burger earns one shared alloy.</p><p>Your credits '+s.me.credit+' · Debt '+s.me.debt+'. Orders fill in signing order. '+s.ahead+' burgers reserved ahead of you.</p>'
  if(s.pledge)body+='<b>Signed for '+n+' burgers</b>'
  else if(s.due-s.now>=45){$('sign').hidden=false;text('sign','Sign for '+n+' burgers');body+='Earn 2 credits now and 8 on completion. Miss the flight and take 5 debt. Clear up to 3 debt with an extra burger per point on your next successful order.'}
  else body+='Signing opens on the next flight.'
  if(s.me.last)body+='<p>Last contract · '+s.me.last.filled+'/'+s.me.last.goal+'</p>'
  body+=s.log.map(f=>'<br>Flight '+f.fleet+' · '+f.shipped+' shipped').join('')
 }else if(dialog==='Workers'){
  body=s.workers.map(w=>'<p><b>Bot '+w.id+' · '+faces[emotion(w,s,now())].label+'</b><br>'+(w.job?w.job.kind+' '+(w.job.item||'')+' → '+name(w.job.to)+' ('+w.job.to+')':'Available')+'</p>').join('')
 }else body='<b>Green Mars · '+s.stock+' alloy · '+s.workers.length+' bots</b><p>Mill wheat, bake buns and grill them with tomatoes. Bots deliver burgers to the rocket. Tap the objective to sign a contract. Drag a conveyor between compatible machines to free up bots.</p><p>Drag to pan and pinch to zoom. Tap Explore to walk around Mars. On phones, hold the directional buttons and drag to look. On Mac, V toggles the view, WASD moves, and click or drag to look. Select a building, tap land, then confirm. Draw roads with one finger. Roads cut travel time in half. Tap any site to inspect or salvage it.</p><p>All operators share this shared valley. Anyone can dismantle any building. Debt follows this browser. The server replays elapsed time when players return.</p>'
 if($('copy').innerHTML!==body)$('copy').innerHTML=body
}
function open(d){if(!state)return;dialog=d;text('title',d);dialogContent();$('panel').showModal()}
$('flight').onclick=()=>open('Fleet');$('jobs').onclick=()=>open('Workers');$('menu').onclick=()=>open('Mechanical Munchies')
$('sign').onclick=()=>{$('panel').close();submit({action:'pledge'})}
$('close').onclick=()=>$('panel').close()
$('quick').onclick=()=>tabs('Process')
$('east').onclick=()=>{view.home('10,-2');$('panel').close()}
$('center').onclick=()=>view.home()
$('cancel').onclick=()=>choose('inspect')
$('ok').onclick=()=>{
 if(mode!=='inspect'){const op={action:mode==='remove'?'remove':'build',type:mode,cells:marks.slice()};const {error}=checkPlan(state,op);if(online&&!error)submit(op);else notify(error||'Offline · placement paused')}
 else if(inspect){const k=inspect;choose('remove');marks=[k];update()}

 else open($('ok').textContent==='Fleet'?'Fleet':'Workers')
}
const touches=new Map()
const walkInput=new MovementInput()
let firstPerson=false,lookDrag=null
const movement=new Set(['KeyW','KeyA','KeyS','KeyD'])
const walkButtons=[...document.querySelectorAll('[data-walk]')]
function refreshWalkButtons(){for(const b of walkButtons)b.dataset.held=String(walkInput.active().has(b.dataset.walk))}
function clearWalk(){walkInput.clear();refreshWalkButtons()}
for(const b of walkButtons){
 b.onpointerdown=e=>{if(!firstPerson)return;e.preventDefault();b.setPointerCapture(e.pointerId);walkInput.start(e.pointerId,b.dataset.walk);refreshWalkButtons()}
 const stop=e=>{walkInput.end(e.pointerId);refreshWalkButtons()}
 b.onpointerup=stop;b.onpointercancel=stop;b.onlostpointercapture=stop
 b.oncontextmenu=e=>e.preventDefault()
}
function toggleView(){
 if(!state||$('panel').open)return
 if(firstPerson){
  firstPerson=false;view.leave();clearWalk();lookDrag=null
  if(document.pointerLockElement===canvas)document.exitPointerLock?.()
 }else{
  if(!view.enter(state)){notify('No walkable ground near this viewpoint');return}
  firstPerson=true;touches.clear();drag=null;pinch=null
 }
 document.querySelector('main').classList.toggle('first-person',firstPerson)
 $('pov').hidden=!firstPerson
 canvas.setAttribute('aria-label',firstPerson?'First-person Mars view. WASD to walk; click and move the mouse to look. V to return.':'Mars factory. Drag to pan, pinch to zoom. Tap a machine to inspect.')
}
function editable(el){return !!el?.closest?.('input, textarea, select, [contenteditable=true]')}
document.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||editable(e.target)||$('panel').open)return
 if(e.code==='KeyV'&&!e.repeat){e.preventDefault();toggleView()}
 else if(firstPerson&&movement.has(e.code)){e.preventDefault();walkInput.press(e.code)}
})
document.addEventListener('keyup',e=>walkInput.release(e.code))
window.addEventListener('blur',()=>{clearWalk();lookDrag=null})
document.addEventListener('visibilitychange',()=>clearWalk())
document.addEventListener('mousemove',e=>{if(firstPerson&&document.pointerLockElement===canvas)view.aim(e.movementX,e.movementY)})
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas)clearWalk()})
$('exitpov').onclick=toggleView
$('explore').onclick=toggleView

function measure(){const [a,b]=[...touches.values()];return [Math.hypot(a.x-b.x,a.y-b.y),(a.x+b.x)/2,(a.y+b.y)/2]}
function pick(x,y){const r=canvas.getBoundingClientRect();return view.pick(x-r.left,y-r.top,state,!['inspect','remove'].includes(mode))}
canvas.onpointerdown=e=>{
 if(!state)return
 if(firstPerson){
  // Drag-look is a supported input in addition to pointer lock (no synthetic events).
  if(lookDrag)return
  lookDrag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)
  if(e.pointerType==='mouse'&&document.pointerLockElement!==canvas&&canvas.requestPointerLock){try{canvas.requestPointerLock()?.catch(()=>{})}catch{}}
  return
 }
 const x=e.clientX,y=e.clientY
 canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x,y})
 if(touches.size>1){drag=null;pinch=measure();return}
 drag={x,y,ox:x,oy:y,moved:false}
 if(['road','belt'].includes(mode)){const k=pick(x,y);marks=k?[k]:[];update()}
}
canvas.onpointermove=e=>{
 if(firstPerson){if(lookDrag?.id===e.pointerId&&document.pointerLockElement!==canvas){view.aim(e.clientX-lookDrag.x,e.clientY-lookDrag.y);lookDrag={id:e.pointerId,x:e.clientX,y:e.clientY}}return}
 if(!touches.has(e.pointerId))return
 const x=e.clientX,y=e.clientY
 touches.set(e.pointerId,{x,y})
 if(touches.size>1){
  const a=measure();view.pan(a[1]-pinch[1],a[2]-pinch[2],a[0]/Math.max(1,pinch[0]));pinch=a;return
 }
 if(!drag)return
 const dx=x-drag.x,dy=y-drag.y
 if(Math.hypot(x-drag.ox,y-drag.oy)>7)drag.moved=true
 if(['road','belt'].includes(mode)){
  const n=Math.ceil(Math.hypot(dx,dy)/6)
  for(let i=1;i<=n;i++){
   const k=pick(drag.x+i*dx/n,drag.y+i*dy/n)
   if(!k)continue
   if(marks.includes(k))marks.length=marks.indexOf(k)+1
   else if(!marks.length||terrain[marks.at(-1)].neighbors.includes(k))marks.push(k)
  }
  update()
 }else if(drag.moved)view.pan(dx,dy)
 drag.x=x;drag.y=y
}
canvas.onpointerup=e=>{
 if(firstPerson){if(lookDrag?.id===e.pointerId)lookDrag=null;return}
 canvas.onpointermove(e);touches.delete(e.pointerId)
 if(!drag)return
 if(!drag.moved&&!['road','belt'].includes(mode)){
  const k=pick(e.clientX,e.clientY)
  if(mode==='inspect')inspect=k
  else if(!k){marks=[];notify('Choose reachable land')}else marks=[k]
 }
 drag=null;update()
}
canvas.onpointercancel=e=>{if(lookDrag?.id===e.pointerId)lookDrag=null;touches.delete(e.pointerId);drag=null}
canvas.onwheel=e=>{e.preventDefault();view.pan(0,0,Math.exp(-e.deltaY*.001))}
let last=0,previousFrame=0,renderedFrame=0
function frame(ms){
 if(firstPerson&&ms-renderedFrame<1000/60-.5){requestAnimationFrame(frame);return}
 const dt=previousFrame?Math.min(.1,(ms-previousFrame)/1000):0;previousFrame=ms;renderedFrame=ms
 if(state){
  if(ms-last>200){last=ms;update()}
  const focus=marks[0]||inspect
  const flag=mode==='belt'?null:focus||((mode==='farm'||(!state.sent&&!state.plans.length&&mode==='inspect'))&&!Object.values(state.structures).some(b=>b.type==='farm')?'-2,0':null)
  $('flag').hidden=firstPerson||!flag
  if(flag&&!firstPerson){
   const [x,y]=view.screen(flag,state.structures[flag]||mode==='grill'?6.4:1.7)
   const flagEl=$('flag'),r=canvas.getBoundingClientRect()
   flagEl.hidden=x<flagEl.offsetWidth/2+5||x>r.width-flagEl.offsetWidth/2-5||y<flagEl.offsetHeight+5||y>r.height
   flagEl.style.left=x+'px';flagEl.style.top=y+'px'
   text('flag',focus?(state.structures[flag]?name(flag):mode==='inspect'?'Land':types[mode]?.label):'Rich soil')
  }
  if(firstPerson)view.advance(walkInput.active(),dt,state)
  view.render(state,now(),firstPerson?[]:inspect?[inspect]:marks,firstPerson||mode==='inspect'?false:mode,ms/1000)
 }
 requestAnimationFrame(frame)
}
sync();setInterval(()=>{if(!document.hidden)sync()},850);document.addEventListener('visibilitychange',()=>sync())
requestAnimationFrame(frame)
