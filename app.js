import {availableTools} from './progression.mjs'
import {connect} from './entry.mjs'
import {landmarks} from './mars/landmarks.mjs'
import {icons} from './icons.generated.mjs'
import {makeView} from './view.js'
import {MovementInput} from './movement-input.js'
import {MapPointers} from './map-pointers.js'
import {checkPlan} from './construction.mjs'
import {planStatus,planAt} from './build-feedback.mjs'
import {suggestFirstRoute,suggestRecoveryStage} from './first-harvest.mjs'
import {contractProgress,productionReport,stageLabel} from './production-report.mjs'
import {emotion,faces} from './emotions.js'
import {terrain,types,duration,capacity} from './world.mjs'
const $=id=>document.getElementById(id)
function icon(key){
 const src=icons[key]
 if(!src)throw new Error('Unrendered game icon: '+key)
 return '<img class="game-icon" src="'+src+'" alt="" aria-hidden="true" width="72" height="72" draggable="false">'
}
for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon)
const canvas=$('map')
let view
const fatal=(code,message)=>window.dispatchEvent(new CustomEvent('mm-fatal',{detail:{code,message}}))
try{view=makeView(canvas)}catch(e){fatal('RENDERER_INIT','Unable to initialize the 3D renderer. This game requires an available WebGL 2 graphics context.');throw e}
canvas.addEventListener('webglcontextlost',()=>fatal('RENDERER_LOST','The browser lost the graphics context. Reload to reconnect to the shared factory.'))
let state,stamp=0,mode='inspect',cat='Food',marks=[],inspect,drag,waiting=false,online=false,toastTimer,dialog='',lastFleet
const categories={Farm:['farm','garden'],Process:['grill','mill','oven','garage'],Route:['belt','road','remove'],Storage:['storage','port']}
const level=()=>state?.progression?.level||1
const categoryLabels={Farm:'Grow',Process:'Cook',Route:'Connect',Storage:'Store'}
const occupied=k=>state?.structures[k]||state?.belts.find(l=>l.path.slice(1,-1).includes(k))
const names={inspect:'Inspect',remove:'Salvage'}
const text=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v}
function notify(msg){text('toast',msg);$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2600)}
function choose(k){
 mode=k;marks=[];inspect=null
 $('slots').hidden=k==='inspect'
 for(const n of ['tabs','center','menu','return-menu'])$(n).hidden=k!=='inspect'

 for(const el of $('slots').children)el.setAttribute('aria-pressed',el.id===mode)
 update()
}
function tabs(name){
 cat=name
 for(const b of $('tabs').children)b.setAttribute('aria-pressed',b.id===name)
 $('slots').replaceChildren()
 const options=availableTools(categories[cat],level())
 for(const k of options){
  const el=document.createElement('button');el.id=k
  el.innerHTML=icon(k)+'<span class="slot-label">'+(types[k]?.label||names[k])+'</span><small>'+(types[k]?types[k].cost+' alloy':k==='remove'?'Refund':'Details')+'</small>'
  el.onclick=()=>choose(k===mode?'inspect':k);$('slots').append(el)
 }
 choose(options[0]||'inspect')
}
for(const name of Object.keys(categories)){
 const b=document.createElement('button');b.id=name;b.innerHTML=icon(({Farm:'farm',Process:'oven',Route:'belt',Storage:'storage'})[name])+'<span>'+categoryLabels[name]+'</span>';b.onclick=()=>tabs(name);$('tabs').append(b)
}

let operator,session=0,landingTimer,resuming=false,harvestGuide=true,lastLevel=0
try{operator=localStorage.getItem('mm.operator.v2')}catch{fatal('STORAGE','Allow site storage and reload to keep your operator.')}
let mainMenu=true,entering=false,descending=false,renderReady=false
const main=document.querySelector('main'),play=$('play')
function opening(){
 session++;mainMenu=true;entering=false;descending=false;view.menuPlanet()
 main.classList.add('main-menu');main.classList.remove('landing')
 menuReady()
}
function menuReady(){
 text('play',renderReady?(operator?'Resume':'Play'):'Loading…');play.disabled=!renderReady
 $('menu-status').hidden=renderReady; text('menu-status',renderReady?'':'Loading…')
}
opening()
play.onclick=async()=>{
 if(!mainMenu||entering||!renderReady)return
 resuming=!!operator
 if(!operator){
  try{const id=crypto.randomUUID();localStorage.setItem('mm.operator.v2',id);operator=id}
  catch{fatal('STORAGE','Allow site storage and reload to keep your operator.');return}
 }
 entering=true;online=false;touches.clear();drag=null;play.disabled=true;text('play','Connecting…')
 $('menu-status').hidden=false;text('menu-status','Connecting to the shared factory…')
 try{
  state=await connect(operator,left=>{
   text('play','Catching up…')
   text('menu-status','Replaying production · '+Math.ceil(left/60)+' min of factory time left')
  })
  stamp=performance.now();online=true;lastFleet=state.fleet;lastStatus=state.signed?.status
  text('play','Landing…');$('menu-status').hidden=true
  landingTimer=setTimeout(()=>fatal('LANDING_TIMEOUT','Factory view did not render. Reload to reconnect.'),10000)
 }catch(e){
  entering=false;play.disabled=false;text('play','Retry')
  const why=e instanceof TypeError?'Connection interrupted. Check your network and retry.':e instanceof SyntaxError?'Invalid server response. Reload the game.':e.message
  text('menu-status',why);console.warn('Factory connection:',why)
 }
}
$('return-menu').onclick=()=>{choose('inspect');opening()}
function startLanding(ms){
 mainMenu=false;entering=false;descending=true
 main.classList.remove('main-menu');main.classList.add('landing')
 view.beginDescent(ms,resuming||matchMedia('(prefers-reduced-motion: reduce)').matches,state)
}
async function sync(op){
 if(waiting||!operator||mainMenu||descending)return
 const current=session
 waiting=true
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000)
 try{
  const res=await fetch('/world',{method:op?'POST':'GET',headers:{'Content-Type':'application/json','X-Player':operator},body:op?JSON.stringify(op):undefined,cache:'no-store',signal:controller.signal})
  if(current!==session)return
  if(res.status===202){online=false;notify(op?'Catching up · order not sent. Retry when online.':'Catching up on production…');return}
  if(!res.ok)throw Error('HTTP '+res.status)
  const next=await res.json()
  if(current!==session)return
  state=next;stamp=performance.now();online=true
  if(state.signed?.status==='fulfilled'&&lastStatus==='active'&&lastFleet===state.fleet)notify('Cargo sealed · +'+state.signed.reward+' credits')
  lastStatus=state.signed?.status
  if(lastFleet&&lastFleet!==state.fleet)notify('Fleet launched · '+state.log[0].shipped+' burgers shipped')
  lastFleet=state.fleet
  if(state.error)notify(state.error)
  else if(op){
   choose('inspect')
   if(op.action==='pledge')notify('Manifest signed')
   else{
    inspect=harvestGuide&&op.action==='build'?null:op.cells[0]
    const count=op.cells.length,label=types[op.type]?.label||'Site'
    notify(op.action==='remove'?'Salvage queued · bots will recover alloy':op.type==='belt'?'Conveyor queued · bots will connect the route':count>1?count+' road tiles queued · bots will build them':label+' queued · bots will build it')
   }
  }
 }catch(e){if(current!==session)return;online=false;const why=e.name==='AbortError'?'Connection timed out':/^HTTP [0-9]{3}$/.test(e.message)?'World service '+e.message:'Connection interrupted'; console.warn('Mechanical Munchies world request: '+why);notify(why+' · reconnecting')}
 finally{clearTimeout(timeout);waiting=false;update()}
}
let queued
function submit(op){
 if(queued)return
 if(waiting){queued=op;const wait=setInterval(()=>{if(!waiting){clearInterval(wait);queued=null;sync(op)}},40)}
 else sync(op)
}
function countdown(deadline){
 const left=Math.max(0,Math.ceil(deadline-now()))
 return Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
}
function now(){return state.serverTime/1000+Math.min(1.5,(performance.now()-stamp)/1000)}
function action(label,desc,btn,disabled=false){
 text('mode',label);text('detail',desc)
 $('actions').hidden=!label
 $('controls').hidden=mode==='inspect'&&!inspect
 $('quick').hidden=true
 $('quick').disabled=false
 $('ok').hidden=!btn
 if(btn){text('ok',btn);$('ok').disabled=disabled}
}
function name(k){return types[state.structures[k]?.type]?.label||(occupied(k)?'Conveyor':'Site')}
let harvestState,harvestPlan
function getHarvestPlan(s){
 if(harvestState!==s){
  harvestState=s
  const p=s.firstHarvest,status=p?.status
  if(status==='delivered')harvestPlan={title:'First delivery!',detail:'Your conveyor delivered '+(p.item==='bun'?'a bun':p.item==='tomato'?'a tomato':p.item==='burger'?'a burger':p.item)+' to a working machine. Ready for fleet orders.',button:'Fleet orders',kind:'fleet'}
  else if(status==='queued'||status==='connected')harvestPlan={title:status==='queued'?'Crew building your route':'Your conveyor is running',detail:status==='queued'?'Watch a robot connect the tiles you selected.':'Watch for the first cargo to reach its destination.',button:'Follow',kind:'follow',cells:p.path}
  else{
   const recovery=suggestRecoveryStage(s),route=!recovery&&suggestFirstRoute(s)
   const wheat=Object.entries(s.structures).find(([,b])=>b.type==='farm'&&!b.removing)
   if(recovery?.type==='mill'&&wheat&&!wheat[1].output&&!s.plans.some(p=>p.type==='mill')){
    harvestPlan={title:'Watch your first harvest',detail:'The wheat will grow on its own. Your robots will take care of it.',kind:'wait',cells:[wheat[0]]}
    return harvestPlan
   }
   if(recovery){
    const type=recovery.type,label=types[type].label,grill=type==='grill'
    if(recovery.queued)harvestPlan={title:label+' is being built',detail:'Watch your robots do the work.',kind:'wait',cells:[recovery.queued]}
    else if(recovery.cell)harvestPlan={title:({farm:'Plant your first wheat',mill:'Turn wheat into flour',oven:'Bake some bread',garden:'Grow tomatoes',grill:'Make burgers',port:'Ship your food'})[type],detail:({farm:'Start with a small wheat field.',mill:'Your robots carry wheat to the mill.',oven:'The oven turns flour into buns.',garden:'Burgers need tomatoes as well as bread.',grill:'Combine buns and tomatoes into burgers.',port:'Send the burgers out to the fleet.'})[type],button:({farm:'Plant wheat',mill:'Build mill',oven:'Build oven',garden:'Plant tomatoes',grill:'Build grill',port:'Build spaceport'})[type],kind:type,cells:[recovery.cell]}
    else harvestPlan={title:'Restore the food chain',detail:s.stock<types[type].cost?'Not enough alloy for '+label+'. Salvage a building or conveyor to recover alloy.':'No reachable vacant site for '+label+'. Inspect the factory before building.',button:'Fleet',kind:'inspectFleet'}
   }else if(route)harvestPlan={title:status==='lost'?'Build a new route':'Your first conveyor',detail:name(route.cells[0])+' → '+name(route.cells.at(-1))+'. Preview the route, then place it to deliver real cargo.',button:'Plan route',kind:'belt',cells:route.cells}
   else {
    const plot=Object.keys(terrain).find(k=>!checkPlan(s,{action:'build',type:'farm',cells:[k]}).error)
    harvestPlan=plot?{title:'Grow your own wheat',detail:'Build another field to supply the shared factory.',button:'Plant wheat',kind:'farm',cells:[plot]}:{title:'Your first delivery',detail:'Find a free output or salvage a site to recover alloy.',button:'Fleet',kind:'inspectFleet'}
   }
  }
 }
 return harvestPlan
}
function showHarvest(s,invitation=false){
 const p=getHarvestPlan(s)
 action(p.title,p.detail)
 $('quick').hidden=!p.button;text('quick',p.button||'')
 $('quick').disabled=!online&&Object.hasOwn(types,p.kind)
}
function update(){
 if(!state)return
 const s=state
 const lvl=level(),xp=s.progression?.xp||0
 harvestGuide=!s.signed&&!s.me.last
 main.classList.toggle('discovery',lvl===1)
 text('level-label','LVL '+lvl);text('xp-label',xp+' XP')
 $('xp-fill').style.width=(xp%20)*5+'%'
 $('flight').hidden=lvl<5&&!s.signed&&!s.me.last&&s.firstHarvest?.status!=='delivered'
 $('resources').hidden=lvl<4
 $('bar').hidden=lvl<2
 for(const [category,items] of Object.entries(categories))$(category).hidden=!availableTools(items,lvl).length
 $('explore').hidden=lvl<3
 $('planet').hidden=lvl<2
 $('menu').hidden=lvl<6||mode!=='inspect'
 if(lastLevel&&lvl>lastLevel)notify('Level '+lvl+' · '+({2:'Grow',3:'Cook',4:'Connect',5:'Fleet orders',6:'Store and roads',7:'More robots'}[lvl]||'Nice work!'))
 lastLevel=lvl
 for(const item of ['wheat','tomato','burger']){
  text(item,Object.values(s.structures).reduce((sum,b)=>sum+(types[b.type].output===item?b.output:0),item==='burger'?s.delivered:0))
 }
 const order=s.signed,active=order?.status==='active'
 $('flight').classList.toggle('unsigned',!order)
 $('clock').hidden=!order
 $('contract-kind').hidden=!order
 $('flight-progress').hidden=!order
 text('clock',online?countdown(active?order.deadline:s.due):'Offline')
 const {total,loaded}=contractProgress(s)
 text('fleetname',!order?'Fleet orders':order.status==='fulfilled'?'Cargo sealed · +'+order.reward+' credits':order.status==='missed'?'Cutoff missed · +'+order.miss+' debt':'Deliver '+total+' Burgers')
 text('count',loaded+' / '+total)
 text('contract-kind',active?(order.rush?'Rush cutoff':'Signed contract'):'Launch in')
 $('fill').style.width=loaded/total*100+'%'
 const k=marks[0]
 if(mode==='remove'){
  const error=k?checkPlan(s,{action:'remove',cells:marks}).error:''
  action('Salvage',k?error||'Remove '+name(k)+' and its stock? Shared site.':'Tap a completed building. A bot recovers the alloy.','Remove',!online||!k||!!error)
 }else if(mode!=='inspect'){
  const bill=types[mode].cost*Math.max(1,marks.length-Number(mode==='belt'))
  const error=k?checkPlan(s,{action:'build',type:mode,cells:marks}).error:''
  const hint=mode==='belt'?'Drag from a machine that produces food to one that needs it.':mode==='road'?'Drag across free land to draw roads.':types[mode].desc+' Tap an empty plot.'
  const selected=mode==='belt'||mode==='road'?marks.length+' tiles · '+(mode==='belt'?'one-way cargo':'two-way path'):(terrain[k]?.rich?'Rich soil':'Grassland')+' · Ready to build'
  action(main.classList.contains('discovery')?types[mode].label:types[mode].label+' · '+bill+' of '+s.stock+' alloy',!online?'Offline · placement paused':!k?hint:error||selected,'Place',!online||!k||!!error)
 }else if(inspect){
  const b=s.structures[inspect],v=terrain[inspect],plan=planAt(s,inspect)
  if(plan){
   const job=planStatus(s,plan,now())
   const detail=job.phase==='queued'?'Queued · waiting for a free bot':job.phase==='travelling'?'Bot '+job.bot+' on the way · '+job.seconds+'s to site':'Bot '+job.bot+' '+job.phase+' · '+Math.floor(job.progress*100)+'%'+(job.seconds?' · '+job.seconds+'s left':' · finishing')
   action(types[plan.type].label+' · '+(plan.remove?'salvage':'construction'),(online?'':'Last known · ')+detail)
  }
  else if(b){
   const spec=types[b.type]
   const detail=spec.second?'Buns '+b.input+' + tomatoes '+b.second+' → burgers '+b.output:spec.output?[(spec.input?spec.input+' '+b.input+'/4':'Harvest'),spec.output+' '+b.output+'/'+capacity(b.type)].join(' → ')+' · '+(b.output===capacity(b.type)?'Full':spec.input&&!b.input?'Waiting':'Cycle '+b.progress+'/'+Math.ceil(duration(inspect,b.type))+'s'):b.type==='port'?s.delivered+' burgers ready for pickup':spec.desc
   action(spec.label,detail===spec.desc?detail:spec.desc+' · '+detail,'Salvage')
  }else if(occupied(inspect))action("Conveyor","Carries cargo every two seconds per tile.","Salvage")
  else action((v.rich?'Rich soil':'Grassland')+' · '+inspect,v.h+' m elevation · '+(v.rich?'Fast harvest':'Standard harvest'))
 }else if(harvestGuide)showHarvest(s)
 else action('','')
 if($('panel').open)dialogContent()
}
let lastStatus,reportState,reportCache,dialogHTML
function currentReport(s){if(reportState!==s){reportState=s;reportCache=productionReport(s)}return reportCache}
const fleetStages=['farm','mill','oven','garden','grill','port']
const fleetMarkup='<div class="fleet-summary"><strong id="fleet-cargo"></strong><span id="fleet-cargo-label"></span><small id="fleet-reservations"></small></div><div class="fleet-info"><span id="fleet-time"></span><span id="fleet-account"></span></div><p id="fleet-contract-status"></p><section class="production-focus"><small id="production-freshness"></small><b id="production-title"></b><p id="production-detail"></p></section><h3>Food chain</h3><div class="chain">'+fleetStages.map(t=>'<div class="chain-row">'+icon(t)+'<div><b>'+types[t].label+'</b><small id="stage-'+t+'"></small></div><span id="output-'+t+'"></span></div>').join('')+'</div><p class="crew-summary" id="crew-summary"></p><p id="fleet-last" hidden></p><section id="fleet-history" hidden><h3>Recent flights</h3>'+Array.from({length:5},(_,i)=>'<p id="flight-history-'+i+'" hidden></p>').join('')+'</section>'
function fleetContent(s){
 const report=currentReport(s),c=report.contract
 $('panel').classList.toggle('basic-fleet',level()<7)
 // Keep icons and rows mounted; clock and polling only update changed text.
 if(dialogHTML!==fleetMarkup){$('copy').innerHTML=fleetMarkup;dialogHTML=fleetMarkup}
 $('focus-production').hidden=!(report.focus.key||report.focus.build)
 $('sign').hidden=c.signed||!c.canSign;$('sign').disabled=!online
 const r=s.rush,o=s.signed
 $('rush').hidden=level()<7||!r||c.signed
 $('rush').disabled=!online||!!r&&now()>=r.closes
 if(r)text('rush','Sign rush · '+r.goal+' burgers in '+countdown(r.deadline)+'\n+'+r.reward+' credits on fill · Miss +'+(r.advance+r.penalty)+' debt')
 text('sign','Sign standard · '+c.total+' burgers in '+countdown(s.due)+'\n+8 credits on fill · Miss +5 debt')
 text('focus-production',report.focus.build?'Build '+types[report.focus.build].label:'Show affected site')
 text('fleet-cargo',c.loaded+' / '+c.total)
 text('fleet-cargo-label',c.signed?'Your cargo allocated':'Available for standard')
 text('fleet-reservations',s.delivered+' burgers loaded · '+c.earlier+' still owed to earlier signers')
 text('fleet-time','Flight '+s.fleet+' · '+countdown(s.due))
 text('fleet-account','Credit '+s.me.credit+' · Debt '+s.me.debt)
 const extra=o?.extra??Math.min(3,s.me.debt)
 const status=o?.status==='missed'?'Missed cutoff · +'+o.miss+' personal debt.':
  o?.status==='fulfilled'?'Cargo sealed · +'+o.reward+' credits paid.':
  o?(o.rush?'Rush':'Standard')+' · '+c.remaining+' needed in '+countdown(o.deadline)+'. Fill +'+o.reward+' credits · Miss +'+o.miss+' debt.':
  c.canSign?'Sign for +2 credits now.'+(r?' Rush signing closes in '+countdown(r.closes)+'.':''):'Signing opens next flight.'
 text('fleet-contract-status',status+(extra&&o?.status!=='missed'&&(o||c.canSign)?' Goal includes '+extra+' extra. Fill to clear '+extra+' debt at launch.':''))
 text('production-freshness',online?'Live production check':'Last known production check · offline')
 text('production-title',report.focus.title);text('production-detail',report.focus.detail)
 for(const r of report.rows){text('stage-'+r.type,stageLabel(r));text('output-'+r.type,r.type==='port'?s.delivered+' loaded':r.output+' ready')}
 text('crew-summary','Bots: '+report.crew.hauling+' hauling · '+report.crew.building+' building · '+report.crew.idle+' idle')
 $('fleet-last').hidden=!s.me.last
 if(s.me.last)text('fleet-last',(s.me.last.rush?'Last rush':'Last standard')+' · '+s.me.last.filled+'/'+s.me.last.goal+(s.me.last.goal===s.me.last.filled?' · Paid +'+(s.me.last.rush?20:8)+' credits':' · Missed +'+(s.me.last.rush?10:5)+' debt'))
 $('fleet-history').hidden=!s.log.length
 for(let i=0;i<5;i++){const f=s.log[i];$('flight-history-'+i).hidden=!f;if(f)text('flight-history-'+i,'Flight '+f.fleet+' · '+f.shipped+' shipped')}
}
const guideMarkup='<p class="guide-intro">Explore at your own pace. If you get stuck, pick a hint.</p><details class="guide-topic"><summary>Move around</summary><p>Drag to pan, pinch to zoom, twist two fingers to rotate. Center brings you back. Explore lets you walk among the bots: hold to walk and drag to look. On Mac, use V and WASD.</p></details><details class="guide-topic"><summary>Build something</summary><p>Choose a building, tap a plot, then place it. Tap a site to see what it needs. Drag a conveyor between compatible machines or draw roads to speed up bots.</p></details><details class="guide-topic"><summary>Food and orders</summary><p>Wheat becomes flour, then buns. Grills combine buns and tomatoes into burgers. A spaceport loads them for the fleet. Open Fleet to see and accept orders; missed signed deadlines can add debt.</p></details><details class="guide-topic"><summary>The shared world</summary><p>Every operator shares this valley; anyone can dismantle a building. Production catches up when players return. Planet opens the global view, with measured Martian terrain and fictional terraforming.</p></details>'
function dialogContent(){
 const s=state
 $('jobs').hidden=dialog!=='Fleet';$('east').hidden=dialog!=='Field guide'
 if(dialog==='Fleet'){fleetContent(s);$('jobs').hidden=level()<7;return}
 $('rush').hidden=true; $('sign').hidden=true; $('focus-production').hidden=true
 let body=''
 if(dialog==='Workers'){
  body=s.workers.map(w=>'<p><b>Bot '+w.id+' · '+faces[emotion(w,s,now())].label+'</b><br>'+(w.job?w.job.kind+' '+(w.job.item||'')+' → '+name(w.job.to)+' ('+w.job.to+')':'Available')+'</p>').join('')
 }else body=guideMarkup

 if(dialogHTML!==body){$('copy').innerHTML=body;dialogHTML=body}

}
function open(d){if(!state)return;$('panel').classList.remove('basic-fleet');dialog=d;text('title',d);dialogContent();$('panel').showModal()}
$('flight').onclick=()=>open('Fleet');$('jobs').onclick=()=>open('Workers');$('menu').onclick=()=>open('Field guide')
$('focus-production').onclick=()=>{
 if(!state)return
 const f=currentReport(state).focus
 $('panel').close()
 if(f.build){const category=Object.keys(categories).find(c=>categories[c].includes(f.build));if(category){tabs(category);choose(f.build)}}
 else if(f.key&&terrain[f.key]){choose('inspect');view.home(f.key);inspect=f.key;update()}
}
function sign(kind,goal){
 $('panel').close()
 submit({action:'pledge',kind,goal,fleet:state.fleet,ahead:state.ahead})
}
$('sign').onclick=()=>sign('standard',state.offer)
$('rush').onclick=()=>sign('rush',state.rush.goal)
$('close').onclick=()=>$('panel').close()
$('quick').onclick=()=>{
 if(!state||mode!=='inspect'||inspect)return
 const p=getHarvestPlan(state)
 if(p.kind==='fleet'){open('Fleet');return}
 if(p.kind==='inspectFleet'){open('Fleet');return}
 if(p.kind==='follow'){view.home(p.cells[Math.floor(p.cells.length/2)]);return}
 const error=checkPlan(state,{action:'build',type:p.kind,cells:p.cells}).error
 if(error){notify(error);return}
 const category=Object.keys(categories).find(c=>categories[c].includes(p.kind))
 if(!category)return
 tabs(category);choose(p.kind)
 marks=[...p.cells];view.home(marks[Math.floor(marks.length/2)]);update()
}
$('east').onclick=()=>{view.home('10,-2');$('panel').close()}
$('center').onclick=()=>view.home()
$('planet').onclick=()=>{choose('inspect');view.showPlanet()}
const picker=$('planet-place')
for(const [i,l] of landmarks.entries())picker.add(new Option(l.name,String(i)))
picker.onchange=()=>{if(picker.value!==''){view.focusLandmark(Number(picker.value));picker.value=''}}
const labels=landmarks.map(l=>{const el=document.createElement('span');el.className='mars-label';el.textContent=l.name;el.hidden=true;$('planet-labels').append(el);return el})
function refreshGeography(){
 const g=view.planetDetails();if(!g)return
 text('terrain-resolution',g.terrainStatus==='ready'?'NASA MOLA · ~'+(g.resolution>=1000?(g.resolution/1000).toFixed(1)+' km':g.resolution+' m')+' grid':g.terrainStatus==='loading'?'Loading measured terrain…':'Detailed terrain temporarily unavailable')
 text('planet-coordinate',Math.abs(g.lat).toFixed(2)+'° '+(g.lat<0?'S':'N')+' · '+g.lon.toFixed(2)+'° E · '+(g.height/1000).toFixed(2)+' km elevation')
 labels.forEach(el=>el.hidden=true)
 const occupied=[]
 for(const l of g.labels){
  const [x,y]=l.xy
  if(occupied.some(p=>Math.abs(p[0]-x)<100&&Math.abs(p[1]-y)<25))continue
  occupied.push(l.xy);const el=labels[l.i];el.hidden=false;el.style.left=x+'px';el.style.top=y+'px'
 }
}
$('cancel').onclick=()=>choose('inspect')
$('ok').onclick=()=>{
 if(mode!=='inspect'){const op={action:mode==='remove'?'remove':'build',type:mode,cells:marks.slice(),...(mode==='belt'&&state.firstHarvest?.status!=='delivered'?{firstHarvest:true}:{})};const {error}=checkPlan(state,op);if(online&&!error)submit(op);else notify(error||'Offline · placement paused')}
 else if(inspect){const k=inspect;choose('remove');marks=[k];update()}

 else open($('ok').textContent==='Fleet'?'Fleet':'Workers')
}
const touches=new MapPointers()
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
 if(!state||mainMenu||descending||$('panel').open)return
 if(firstPerson){
  firstPerson=false;view.leave();clearWalk();lookDrag=null
  if(document.pointerLockElement===canvas)document.exitPointerLock?.()
 }else{
  if(view.isPlanet()){notify('Return to the factory to explore on foot');return}
  if(!view.enter(state)){notify('No walkable ground near this viewpoint');return}
  firstPerson=true;touches.clear();drag=null
 }
 document.querySelector('main').classList.toggle('first-person',firstPerson)
 $('pov').hidden=!firstPerson
 canvas.setAttribute('aria-label',firstPerson?'First-person Mars view. WASD to walk; click and move the mouse to look. V to return.':'Mars factory. Drag to pan, pinch to zoom, twist two fingers to rotate. Tap a machine to inspect.')
}
function editable(el){return !!el?.closest?.('input, textarea, select, [contenteditable=true]')}
document.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||editable(e.target)||$('panel').open)return
 if(e.code==='KeyV'&&!e.repeat&&level()>=3){e.preventDefault();toggleView()}
 else if(firstPerson&&movement.has(e.code)){e.preventDefault();walkInput.press(e.code)}
})
document.addEventListener('keyup',e=>walkInput.release(e.code))
window.addEventListener('blur',()=>{clearWalk();lookDrag=null})
document.addEventListener('visibilitychange',()=>clearWalk())
document.addEventListener('mousemove',e=>{if(firstPerson&&document.pointerLockElement===canvas)view.aim(e.movementX,e.movementY)})
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas)clearWalk()})
$('exitpov').onclick=toggleView
$('explore').onclick=toggleView

function pick(x,y){const r=canvas.getBoundingClientRect();return view.pick(x-r.left,y-r.top,state,!['inspect','remove'].includes(mode))}
canvas.onpointerdown=e=>{
 if(descending||(!state&&!mainMenu))return
 if(firstPerson){
  // Drag-look is a supported input in addition to pointer lock (no synthetic events).
  if(lookDrag)return
  lookDrag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId)
  if(e.pointerType==='mouse'&&document.pointerLockElement!==canvas&&canvas.requestPointerLock){try{canvas.requestPointerLock()?.catch(()=>{})}catch{}}
  return
 }
 const x=e.clientX,y=e.clientY
 canvas.setPointerCapture(e.pointerId);touches.start(e.pointerId,x,y)
 if(touches.size>1){drag=null;return}
 drag={x,y,ox:x,oy:y,moved:false}
 if(['road','belt'].includes(mode)){const k=pick(x,y);marks=k?[k]:[];update()}
}
canvas.onpointermove=e=>{
 if(firstPerson){if(lookDrag?.id===e.pointerId&&document.pointerLockElement!==canvas){view.aim(e.clientX-lookDrag.x,e.clientY-lookDrag.y);lookDrag={id:e.pointerId,x:e.clientX,y:e.clientY}}return}
 if(!touches.has(e.pointerId))return
 const x=e.clientX,y=e.clientY
 const delta=touches.move(e.pointerId,x,y)
 if(touches.size>1){
  if(delta){const [dx,dy,factor,turn,x,y]=delta,r=canvas.getBoundingClientRect();view.gesture(dx,dy,factor,turn,x-r.left,y-r.top)}
  return
 }
 if(!drag)return
 const dx=x-drag.x,dy=y-drag.y
 if(Math.hypot(x-drag.ox,y-drag.oy)>7)drag.moved=true
 if(['road','belt'].includes(mode)&&!view.isPlanet()){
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
 if(!touches.has(e.pointerId))return
 if(touches.size>1){touches.end(e.pointerId);drag=null;return}
 canvas.onpointermove(e);touches.end(e.pointerId)
 if(!drag)return
 if(!view.isPlanet()&&!drag.moved&&!['road','belt'].includes(mode)){
  const k=pick(e.clientX,e.clientY)
  if(mode==='inspect')inspect=k
  else if(!k){marks=[];notify('Choose reachable land')}else marks=[k]
 }
 drag=null;update()
}
canvas.onpointercancel=e=>{if(lookDrag?.id===e.pointerId)lookDrag=null;if(touches.has(e.pointerId)){touches.end(e.pointerId);drag=null}}
canvas.onlostpointercapture=canvas.onpointercancel
canvas.onwheel=e=>{
 e.preventDefault()
 const r=canvas.getBoundingClientRect(),unit=e.deltaMode===1?16:e.deltaMode===2?r.height:1
 view.wheel(e.deltaY*unit,e.clientX-r.left,e.clientY-r.top,e.altKey)
}
let last=0,previousFrame=0,renderedFrame=0
function frame(ms){
 if(firstPerson&&ms-renderedFrame<1000/60-.5){requestAnimationFrame(frame);return}
 const dt=previousFrame?Math.min(.1,(ms-previousFrame)/1000):0;previousFrame=ms;renderedFrame=ms
 // The dialog owns input. Keep the live report and clock running without
 // submitting another full-resolution factory frame behind its backdrop.
 if($('panel').open){
  if(ms-last>200){last=ms;update()}
  requestAnimationFrame(frame);return
 }
 // Prepare the CPU-side district while the GPU finishes the menu globe.
 if(mainMenu&&entering&&state&&online)startLanding(stamp)
 if(!view.canDraw()){
  if(firstPerson)view.advance(walkInput.active(),dt,state)
  if(!mainMenu&&!descending&&ms-last>200){last=ms;update()}
  requestAnimationFrame(frame);return
 }
 if(descending&&!view.advanceDescent(performance.now())){descending=false;main.classList.remove('landing')}
 if(state||mainMenu||descending){
  view.advanceCamera(performance.now())
  const global=view.isPlanet()
  document.querySelector('main').classList.toggle('planet-view',global&&!view.ascending())
  if(global&&mode!=='inspect')choose('inspect')
  if(global){refreshGeography();const scale=view.planetScale();text('scale-label',scale.label);$('scale-line').style.width=scale.pixels+'px'}
  if(mainMenu||descending){
   view.render(state,0,[],false,ms/1000)
   if(!renderReady){renderReady=true; menuReady();window.dispatchEvent(new Event('mm-ready'))}
   requestAnimationFrame(frame);return
  }
  if(ms-last>200){last=ms;update()}
  const focus=marks[0]||inspect
  const flag=mode==='belt'?null:focus
  $('flag').hidden=firstPerson||global||!flag
  if(flag&&!firstPerson&&!global){
   const [x,y]=view.screen(flag,state.structures[flag]||mode==='grill'?6.4:1.7)
   const flagEl=$('flag'),r=canvas.getBoundingClientRect()
   flagEl.hidden=x<flagEl.offsetWidth/2+5||x>r.width-flagEl.offsetWidth/2-5||y<flagEl.offsetHeight+5||y>r.height
   flagEl.style.left=x+'px';flagEl.style.top=y+'px'
   text('flag',focus?(state.structures[flag]?name(flag):mode==='inspect'?'Land':types[mode]?.label):'Rich soil')
  }
  if(firstPerson)view.advance(walkInput.active(),dt,state)
  view.render(state,now(),firstPerson?[]:inspect?[inspect]:marks,firstPerson||mode==='inspect'?false:mode,ms/1000)
  if(landingTimer){clearTimeout(landingTimer);landingTimer=null}
 }
 requestAnimationFrame(frame)
}
setInterval(()=>{if(!document.hidden&&!mainMenu)sync()},850);document.addEventListener('visibilitychange',()=>sync())
requestAnimationFrame(frame)
