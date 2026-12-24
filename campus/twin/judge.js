'use strict'
// What one booked room shows t minutes after 10:00, and whether its booking may be released. All inputs are simulated.
const END=60,PROOF=10
function assess(room,t,p,base){
 const signals=sample(p.mode,t,room.area,p.devices,base)
 const network=FixtureBLE.simulate('R'+room.id,['L1','L2','L3','L4'],signals.people,signals.ble,p.link)
 // A restored feed or a visit cannot prove that the room was empty before that moment.
 for(const start of [p.onlineAt,p.visit?.at]){
  if(start!=null)signals.emptyMinutes=Math.min(signals.emptyMinutes,Math.max(0,t-start))
 }
 const result=decide({...signals,ble:network.heard})
 if(network.hold&&network.online<4&&!signals.people){
  result.candidate=false;result.light=null;result.status='신호 누락'
 }
 return {signals,network,result}
}
// One reason per room. `check` marks the rooms that somebody has to look at now.
function judge(room,t,p,base){
 const {signals,network,result}=assess(room,t,p,base)
 const {people,co2,emptyMinutes:minutes}=signals
 const facts={signals,network,result,check:false,release:false}
 if(p.releasedAt!=null)return {...facts,kind:'released',at:p.releasedAt,left:END-p.releasedAt}
 if(people==null)return {...facts,kind:'lost',since:LOST_AT,check:true}
 if(network.online<4)return {...facts,kind:'receivers',online:network.online,check:true}
 if(people>0)return {...facts,kind:p.visit?'met':'used',people,co2,air:result.vent==='환기 강화'}
 if(result.status==='현장 확인')return {...facts,kind:'mixed',devices:signals.ble,check:true}
 if(result.candidate)return {...facts,kind:'free',minutes,visited:p.visit?.at,check:true,release:true}
 const until=t+PROOF-minutes
 return {...facts,kind:'waiting',minutes,until:until<END?until:null,visited:p.visit?.at}
}
// The last ten completed minutes as runs of one kind each, oldest first.
function lastTen(room,t,p,base){
 const proven=Math.max(p.onlineAt??0,p.visit?.at??0)
 const now=judge(room,t,p,base).kind
 let link=p.link,j=(p.links||[]).length-1
 const cells=[]
 for(let m=t-1;m>=t-PROOF;m--){
  if(m<0){cells.unshift({m,kind:'before'});continue}
  while(j>=0&&p.links[j].at>m)link=p.links[j--].before
  const past=p.visit&&m<p.visit.at?p.visit:p
  const s=sample(past.mode,m,room.area,past.devices,base)
  let kind=s.people==null?'lost':link!=='normal'?'receivers':s.people>0?'used':s.ble||s.checked||!s.doorClear?'mixed':'empty'
  if(p.releasedAt!=null&&m>=p.releasedAt)kind='released'
  if(kind==='empty'&&(m<proven||!['free','waiting','released'].includes(now)))kind='earlier'
  cells.unshift({m,kind})
 }
 const runs=[]
 for(const {m,kind} of cells){
  if(kind==='before')continue
  if(runs.at(-1)?.kind===kind)runs.at(-1).to=m+1
  else runs.push({kind,from:m,to:m+1})
 }
 return {cells,runs}
}
if(typeof module!=='undefined'){
 Object.assign(globalThis,require('./model'),{FixtureBLE:require('./ble')})
 module.exports={assess,judge,lastTen}
}
