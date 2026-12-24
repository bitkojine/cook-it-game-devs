// Pure authoritative simulation spike, not wired to the live Worker or UI.
// Time is server milliseconds. Event budget is resumable: never discard elapsed time.
export const TICK_MS=1000, BUILD_MS=5000, DISMANTLE_MS=3500;
const key=(q,r)=>`${q},${r}`;
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const positionOK=p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isSafeInteger(n)&&Math.abs(n)<100_000);
const distance=(a,b)=>{const q=a[0]-b[0],r=a[1]-b[1];return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));};
const own=(o,k)=>Object.hasOwn(o,k);
export function freshRegion(now=0){if(!integer(now))throw new RangeError('time');return {version:1,time:now,sequence:0,events:[],operators:{},robots:{},buildings:{},orders:{},contracts:{},accepted:{}};}
export function addOperator(s,id,credit=10){if(typeof id!=='string'||!id||id.length>120||own(s.operators,id)||!integer(credit))throw new Error('operator');Object.defineProperty(s.operators,id,{value:{credit,debt:0},enumerable:true,writable:true,configurable:true});}
export function addRobot(s,id,operator,at){if(!own(s.operators,operator)||typeof id!=='string'||!id||id.length>120||own(s.robots,id)||!positionOK(at))throw new Error('robot');Object.defineProperty(s.robots,id,{value:{operator,at:[...at],busy:null},enumerable:true,writable:true,configurable:true});}
function event(s,time,type,data){if(!integer(time)||time<s.time)throw new Error('event time');s.events.push({time,seq:++s.sequence,type,data});s.events.sort((a,b)=>a.time-b.time||a.seq-b.seq);}
// Plan IDs and times originate from the server, not from user-supplied prices.
const plans={farm:{cost:3,build:BUILD_MS},oven:{cost:5,build:BUILD_MS+3000},storage:{cost:4,build:BUILD_MS}};
export function order(s,operator,id,kind,at,type){
  if(!own(s.operators,operator)||typeof id!=='string'||!id||id.length>120||!positionOK(at)||!['build','demolish'].includes(kind))return {error:'Invalid order'};
  if(own(s.orders,id)){const old=s.orders[id];return old.operator===operator&&old.kind===kind&&key(...old.at)===key(...at)&&old.type===type?{order:old,replayed:true}:{error:'Conflicting order ID'};}
  const location=key(...at),existing=s.buildings[location];
  if(Object.values(s.orders).some(x=>x.status!=='complete'&&key(...x.at)===location))return {error:'Work already scheduled'};
  if(kind==='build'&&(!own(plans,type)||existing))return {error:'Invalid blueprint or occupied cell'};
  if(kind==='demolish'&&(!existing||type!==existing.type))return {error:'No such building'};
  const robotEntry=Object.entries(s.robots).filter(([,r])=>r.operator===operator&&!r.busy).sort((a,b)=>distance(a[1].at,at)-distance(b[1].at,at)||a[0].localeCompare(b[0]))[0];
  if(!robotEntry)return {error:'No available worker'};
  const [robot,r]=robotEntry,account=s.operators[operator],cost=kind==='build'?plans[type].cost:0;
  if(account.credit<cost)return {error:'Insufficient build credit'};
  account.credit-=cost; const arrive=s.time+distance(r.at,at)*TICK_MS;
  const o={id,operator,kind,type,at:[...at],robot,status:'travelling',started:s.time,arrive,finish:arrive+(kind==='build'?plans[type].build:DISMANTLE_MS)};
  Object.defineProperty(s.orders,id,{value:o,enumerable:true,writable:true,configurable:true});r.busy=id;
  event(s,arrive,'arrive',{id});event(s,o.finish,'finish',{id});return {order:o,replayed:false};
}
// Trusted contract templates/issuance; amount, advance, penalty, deadline cannot be client-edited.
export function issue(s,{id,amount,deadline,advance,penalty,reward}){
  if(typeof id!=='string'||!id||id.length>120||own(s.contracts,id)||!integer(amount)||!amount||!integer(deadline)||deadline<=s.time||![advance,penalty,reward].every(integer))throw Error('contract');
  Object.defineProperty(s.contracts,id,{value:{id,amount,deadline,advance,penalty,reward,operator:null,delivered:0,status:'open'},enumerable:true,writable:true,configurable:true});event(s,deadline,'deadline',{id});
}
export function accept(s,operator,id){if(!own(s.operators,operator)||!own(s.contracts,id))return false;const c=s.contracts[id];if(c.status==='active'&&c.operator===operator)return true;if(c.status!=='open'||s.time>=c.deadline)return false;c.operator=operator;c.status='active';s.operators[operator].credit+=c.advance;return true;}
// In integration incoming cargo is a server-verified shipment event. Never expose this as a client action.
export function deliver(s,operator,id,shipmentId,amount){
  if(!own(s.contracts,id)||!own(s.operators,operator)||typeof shipmentId!=='string'||!shipmentId||shipmentId.length>120||!integer(amount)||!amount)return false;
  if(own(s.accepted,shipmentId)){const prior=s.accepted[shipmentId];return prior.operator===operator&&prior.id===id&&prior.amount===amount;}
  const c=s.contracts[id];if(c.operator!==operator||c.status!=='active'||s.time>=c.deadline||amount>c.amount-c.delivered)return false;
  Object.defineProperty(s.accepted,shipmentId,{value:{operator,id,amount},enumerable:true,writable:true,configurable:true});c.delivered+=amount;
  if(c.delivered===c.amount){c.status='fulfilled';s.operators[operator].credit+=c.reward;}return true;
}
function handle(s,e){const {id}=e.data;
  if(e.type==='deadline'){const c=s.contracts[id];if(c.status==='open')c.status='expired';else if(c.status==='active'){c.status='missed';s.operators[c.operator].debt+=c.advance+c.penalty;}return;}
  const o=s.orders[id],r=s.robots[o.robot];
  if(e.type==='arrive'){r.at=[...o.at];o.status='working';return;}
  if(e.type==='finish'){const loc=key(...o.at);if(o.kind==='build')s.buildings[loc]={type:o.type,constructed:s.time};else delete s.buildings[loc];o.status='complete';r.busy=null;return;}
  throw Error('Unknown event type');
}
export function advance(s,target,maxEvents=10_000){
  if(!integer(target)||target<s.time||!integer(maxEvents)||!maxEvents)throw RangeError('advance');
  let processed=0;while(s.events.length&&s.events[0].time<=target&&processed<maxEvents){const e=s.events.shift();s.time=e.time;handle(s,e);processed++;}
  const caughtUp=!s.events.length||s.events[0].time>target;
  if(caughtUp)s.time=target;return {caughtUp,processed,time:s.time,nextDue:s.events[0]?.time??null};
}
