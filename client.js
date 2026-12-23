import {createView} from './scene.js'
import {tiles,hub,labels,cost,tech,advance,apply,fresh,power,adjacent,valid} from './rules.js'
const $=id=>document.getElementById(id)
const [c,crew,copy,help,panel,heading,next,hint,dial,tool,clock,score,night,sound]=['c','crew','copy','help','panel','heading','next','hint','dial','tool','clock','score','night','sound'].map($)
function modal(title,msg,label='Back',fn=()=>{}){
 panel.hidden=false;heading.textContent=title;copy.innerHTML=msg;next.textContent=label;next.onclick=()=>{panel.hidden=true;fn()}
}
const room=location.hash.match(/^#join=([a-f0-9-]{36})$/)?.[1], player=crypto.randomUUID()
let busy=false,ready=false,online=0
window.onhashchange=()=>location.reload()
async function api(data){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000)
 try{
 const res=await fetch('/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:room,player,...data}),signal:controller.signal})
 if(!res.ok)throw Error(res.status===404?'Room not found':res.status===403?'Room full':'Connection lost')
 return await res.json()
 }finally{clearTimeout(timeout)}
}
function leaveRoom(){window.history.replaceState(null,'',location.pathname);location.reload()}
function shareRoom(){
 modal('Crew • '+online+' online','Anyone with the link can build and dismantle machines.<br><br><button id="invite">Share link</button> <button id="solo">Leave room</button><br><input readonly aria-label="Room link" style="width:100%;margin-top:12px;font-size:16px;user-select:text">')
 const input=copy.querySelector('input');input.value=location.href;input.onclick=()=>input.select()
 document.getElementById('solo').onclick=leaveRoom
 document.getElementById('invite').onclick=async e=>{
 try{if(navigator.share)await navigator.share({title:'Join my cook it game devs crew',url:location.href})
 else{await navigator.clipboard.writeText(location.href);e.target.textContent='Copied!'}}catch{input.select()}}
}
crew.onclick=()=>room?shareRoom():modal('Co-op','Enter a shared factory for up to 8 players. Your solo factory stays on this device.','Create room',async()=>{
 crew.disabled=true
 try{const r=await api({op:'create'});try{sessionStorage.setItem('newRoom',r.id)}catch{};location.hash='join='+r.id}
 catch{crew.disabled=false;modal('Could not create room','Check your connection and try again.')}
})
let s=fresh(),selected=0,drag=null,offset=0,notice='',until=0,pending=[],ended=false
const key='cook.works.v3'
if(!room)try{s=JSON.parse(localStorage.getItem(key))||s}catch{}
function save(){if(!room)try{localStorage.setItem(key,JSON.stringify(s))}catch{}}
function now(){return Date.now()+offset}
function say(text,ms=1900){notice=text;until=now()+ms}
async function sync(){
 if(!room||busy||document.hidden)return
 busy=true
 const msg=pending[0]
 try{
  const a=await api(msg||{})
  if(msg)pending.shift()
  offset=a.now-Date.now()
  if(a.error)say(a.error)
  s=a
  for(const p of pending)apply(s,p,now())
  online=a.players;ready=true;crew.textContent='Crew '+online
  try{if(sessionStorage.getItem('newRoom')===room){sessionStorage.removeItem('newRoom');shareRoom()}}catch{}
 }catch(e){ready=false;crew.textContent='Retry';say(e.message+' • reconnecting')}
 finally{busy=false;if(ready&&pending.length)sync()}
}
function act(m){
 const error=apply(s,m,now())
 if(error){say(error);tone(170);return false}
 if(room){pending.push(m);sync()}else save()
 tone(500);return true
}
let audio
sound.onclick=()=>{
 if(!audio){
  audio=new AudioContext()
 }else if(audio.state==='running'){audio.suspend();sound.textContent='Audio off';return}
 audio.resume();sound.textContent='Audio on'
}
function tone(hz){
 if(!audio||audio.state!=='running')return
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
 o.type='sine';o.frequency.value=hz
 g.gain.value=.16;g.gain.exponentialRampToValueAtTime(.001,t+.25)
 o.connect(g).connect(audio.destination);o.start();o.stop(t+.26)
}
const modes=['hand','collect','belt','wash','power','inspect']
const names=['Hand','Intake','Belt','Wash','Power','Info']
const symbols=['✋','◆','❯❯','◉','ϟ','?']
const buttons=modes.map((mode,i)=>{
 const b=document.createElement('button'),a=i*Math.PI/3
 b.style.left=50+34*Math.sin(a)+'%';b.style.top=50-34*Math.cos(a)+'%'
 b.textContent=symbols[i];b.setAttribute('aria-label',names[i]);dial.append(b)
 b.onclick=()=>select(i);return b
})
function select(i){
 selected=i;buttons.forEach((b,j)=>b.className=i===j?'on':'')
 $('remove').className=i===6?'on':''
 tool.textContent=names[i]||'Erase';tone(320);until=0
}
select(0)
function turn(e){
 const r=dial.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
 if(Math.hypot(x,y)>20)select((Math.round(Math.atan2(x,-y)*3/Math.PI)+6)%6)
}
dial.onpointerdown=e=>{dial.setPointerCapture(e.pointerId);turn(e)}
dial.onpointermove=e=>{if(dial.hasPointerCapture(e.pointerId))turn(e)}
$('remove').onclick=()=>select(selected===6?0:6)
help.onclick=()=>modal('Kitchen Works',`<b>01 · Bootstrap</b><br>Tap copper scrap three times with Hand. Select ◆ Intake and tap the pile to build a vacuum. Select ❯❯ Belt and drag from the vacuum into the red depot. Each load becomes a part.<br><br><b>02 · Production</b><br>Use Intake on blue suds and dirty dishes. Build a dynamo and a washer on empty tiles. Draw two belts into the washer and one from it to the depot.<br><br><b>03 · Expand</b><br>Research upgrades with each shipment. Ship 50 clean plates, then keep building. Power overload stops the whole line. Remove refunds machines.<br><br>Drag with Hand to pan. Pinch or scroll to zoom. Two fingers pan while building. Tap ? on the dial to inspect.`)
$('lab').onclick=()=>{
 modal('Research · '+s.science+' points',tech.map(([title,n,desc],i)=>'<button id="tech'+i+'" '+(s.tech.includes(i)||s.science<n?'disabled':'')+'>'+title+' · '+(s.tech.includes(i)?'Online':n+' pts')+'</button><br>'+desc+'<br>').join('')+'<br>Each clean plate delivered earns one point.')
 tech.forEach((_,i)=>$('tech'+i).onclick=()=>{act({op:'tech',i});panel.hidden=true})
}
let view,target=hub
try{view=createView(c)}catch(e){modal('WebGL 2 required','Use a WebGL 2 browser.','Reload',()=>location.reload());throw e}
$('home').onclick=()=>view.home()
const itemNames={dust:'Copper scrap',plate:'Dirty dishes',soap:'Suds',clean:'Clean plate'}
function tap(k){
 if(!valid(k))return say('Choose an accessible floor tile')
 target=k
 const kind=tiles[k].kind,type=s.machines[k],mode=modes[selected]
 if(selected===6){if(act({op:'remove',k}))say('Tile cleared');return}
 if(mode==='inspect'||type||mode==='hand'&&kind!=='dust'){
  const bin=s.bins[k]
  say((labels[type]||itemNames[kind]||(s.links[k]?'Belt':'Open floor'))+(bin?' · '+bin.plate+' dishes / '+bin.soap+' suds':'')+(s.cargo[k]?' · '+itemNames[s.cargo[k]]:'')+(s.links[k]?' → '+s.links[k].join(' / '):''),3200)
  return
 }
 if(mode==='hand'){act({op:'gather',k});return}
 if(mode==='collect'&&!kind)return say('Choose copper scrap, blue suds or dishes')
 if(mode==='belt')return say('Drag from the output to the receiving machine')
 const machine=mode==='collect'?kind:mode
 if(act({op:'build',k,type:machine})){select(machine==='dust'||machine==='wash'?2:0);say(labels[machine]+' installed',850)}
}
const fingers=new Map()
function measure(){
 const [a,b]=[...fingers.values()]
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}
}
let pinch
c.onpointerdown=e=>{
 if(!panel.hidden||room&&!ready)return
 const x=e.clientX,y=e.clientY,k=view.pick(x,y)
 c.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x,y})
 if(fingers.size>1){drag=null;pinch=measure();return}
 drag={x,y,k,id:e.pointerId,path:selected===2&&valid(k)?[k]:[],moved:false,startX:x,startY:y}
}
c.onpointermove=e=>{
 const x=e.clientX,y=e.clientY
 if(!fingers.has(e.pointerId))return
 fingers.set(e.pointerId,{x,y})
 if(fingers.size>1){
  const m=measure();view.pan(m.x-pinch.x,m.y-pinch.y,m.d/Math.max(1,pinch.d));pinch=m;return
 }
 if(!drag||drag.id!==e.pointerId)return
 const dx=x-drag.x,dy=y-drag.y
 if(Math.hypot(x-drag.startX,y-drag.startY)>7)drag.moved=true
 if(drag.moved&&selected!==2)view.pan(dx,dy)
 if(selected===2&&drag.path.length){
  const n=Math.ceil(Math.hypot(dx,dy)/5)
  for(let i=1;i<=n;i++){
   const k=view.pick(drag.x+dx*i/n,drag.y+dy*i/n),p=drag.path
   if(!adjacent(p.at(-1),k))continue
   if(p.includes(k))p.length=p.indexOf(k)+1
   else p.push(k)
  }
 }
 drag.x=x;drag.y=y
}
c.onpointercancel=e=>{fingers.delete(e.pointerId);drag=null}
c.onpointerup=e=>{
 c.onpointermove(e);fingers.delete(e.pointerId)
 if(!drag||e.pointerId!==drag.id)return
 const {path,moved,k}=drag;drag=null
 if(path.length>1){if(act({op:'belt',path})){target=path.at(-1);if(target===hub)select(0);say('Belt installed',700)}}
 else if(!moved)tap(k)
}
c.onwheel=e=>{e.preventDefault();view.pan(0,0,Math.exp(-e.deltaY*.001)) }
if(room){sync();setInterval(sync,350)}
function guidance(load,cap){
 if(load>cap)return ['Overload! Build a dynamo ϟ on open floor (4 parts).']
 const find=t=>Object.keys(s.machines).find(k=>s.machines[k]===t)
 const vacuum=find('dust')
 if(selected===6)return ['Tap a machine or belt to remove it. Full refund.']
 if(selected===5)return ['Tap any machine to inspect its inventory.']
 if(selected===4)return ['Dynamo · 4 parts · Tap open floor for +6 power.']
 if(selected===3)return ['Washer · 5 parts · Place between dishes and suds.']
 if(selected===2&&vacuum&&s.links[vacuum]&&!find('wash'))return ['Select Hand to pan or ◆ Intake to add a collector.']
 if(!vacuum&&s.parts<3)return ['Hand · Tap the copper pile '+(3-s.parts)+' more times.','-3,1']
 for(const [kind,k,name] of [['dust','-3,1','copper'],['plate','-1,-2','dishes'],['soap','3,-2','blue suds']]){
  const a=find(kind)
  if(!a)return [s.parts<3?'Earn 3 parts from your vacuum or tap scrap with Hand.':'Select ◆ Intake, then tap '+name+' (3 parts).',k]
  if(kind==='dust'&&!s.links[a])return ['Belt · Drag from the vacuum to the red depot.',hub]
 }
 if(!find('power'))return ['Select ϟ and build a dynamo for 4 parts.']
 if(!find('wash'))return ['Select ◉ and place a washer for 5 parts.']
 for(const t of ['plate','soap','wash'])if(!s.links[find(t)])return ['Belt · Drag from '+labels[t]+' to '+(t==='wash'?'the depot':'the washer')+'.',find(t==='wash'?'hub':'wash')]
 return [s.shipped>=50?'50 shipped · Expand your lines and maximize output.':'Ship 50 clean plates · Research upgrades to speed up.']
}
let saved=0
function frame(ms){
 const time=now();advance(s,time)
 if(ms-saved>2000){save();saved=ms}
 const [load,cap]=power(s),[msg,focus]=guidance(load,cap)
 for(const [el,value] of [[night,s.parts+' PARTS'],[clock,'ϟ '+load+'/'+cap],[score,s.shipped+' SHIPPED'],[hint,time<until?notice:msg]]){
  if(el.textContent!==value)el.textContent=value
 }
 clock.style.color=load>cap?'#ff8b67':''
 view.draw(s,time,drag?.path||[],target,focus)
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
