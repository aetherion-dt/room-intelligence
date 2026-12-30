const findRoutes=typeof module==='undefined'?routePlan:require('./routes').routePlan
const rooms=[
 ['A','여울',4,'화면 · 화상',610,8],['B','숲',6,'화면 · 보드',780,13],
 ['C','마루',8,'화면 · 화상 · 보드',920,15],['D','뜰',4,'보드',680,9],
 ['E','달',6,'화면 · 화상',840,11],['F','별',10,'화면 · 화상 · 보드',710,7]
].map(([id,name,size,gear,co2,pm])=>({id,name,size,gear,co2,pm}))
function newDay(){
 return {now:540,grace:10,closed:0,signals:['비어 있음','비어 있음','재실','비어 있음','미상','비어 있음'],
  bookings:[[0,585,615],[1,540,600],[2,540,600],[4,540,600]].map(([room,start,end])=>({room,start,end,people:3,status:'예약',mine:false})),
  tickets:[],events:[],requested:[],checked:[],seen:{},told:{},visit:-1,step:0}
}
const clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
const live=b=>['예약','체크인'].includes(b.status)
const active=(s,b)=>live(b)&&b.start<=s.now&&s.now<b.end
const meets=(b,a,z)=>live(b)&&a<b.end&&z>b.start
const overlap=(s,r,a,z,except)=>s.bookings.some(b=>b!==except&&(b.room===r||b.mine)&&meets(b,a,z))
// The room is free, but the same person already has another one at that time.
const ownTime='내 예약과 겹침'
function availability(s,r,a,d,n,gear){
 const room=(s.inventory||rooms)[r]
 if(!room||![a,d,n].every(Number.isInteger)||a<s.now||d<=0||a+d>1080||n<1)return '시간·인원 확인'
 if(n>room.size||!room.gear.includes(gear))return '조건 불일치'
 if(s.bookings.some(b=>b.room===r&&meets(b,a,a+d)))return '예약 중복'
 if(r===0&&s.closed===2)return '입구 차단'
 if(overlap(s,r,a,a+d))return ownTime
 return ''
}
// Room vacancy is independent of the visitor's own reservations elsewhere.
function freeWindows(s,r){
 if(!rooms[r]||r===0&&s.closed===2)return []
 const windows=[]
 let cursor=s.now
 const busy=s.bookings.filter(b=>live(b)&&b.room===r).sort((a,b)=>a.start-b.start)
 for(const b of busy){
  if(cursor<b.start)windows.push([cursor,b.start])
  cursor=Math.max(cursor,b.end)
 }
 if(cursor<1080)windows.push([cursor,1080])
 return windows
}
function alternatives(s,r,{start,duration,n,gear}){
 const choices=[]
 for(const direction of [1,-1]){
  for(let t=start+5*direction;t>=s.now&&t+duration<=1080;t+=5*direction){
   if(!availability(s,r,t,duration,n,gear)){
    choices.push(t)
    break
   }
  }
 }
 return choices.sort((a,b)=>Math.abs(a-start)-Math.abs(b-start))
}
function diagnosis(s,r){
 const b=s.bookings.find(b=>b.room===r&&active(s,b))
 const sensor=s.signals[r]
 if(!['비어 있음','재실'].includes(sensor))return '센서 미상 · 현장 확인'
 if(!b)return sensor==='재실'?'예약 없이 재실':'예약 없음'
 if(b.status==='체크인')return sensor==='재실'?'정상 이용':'체크인 · 재실 불일치'
 if(sensor==='재실')return '재실 · 체크인 누락'
 return s.now>=b.start+s.grace?'노쇼 확인 필요':'유예 중'
}
function logEvent(s,text){s.events.unshift(clock(s.now)+'　'+text);return text}
function reserve(s,r,a,d,n,gear){
 const error=availability(s,r,a,d,n,gear)
 if(error)return error
 s.bookings.push({room:r,start:a,end:a+d,people:n,gear,status:'예약',mine:true})
 return logEvent(s,(s.inventory||rooms)[r].id+'실 '+clock(a)+' 예약 완료')
}
function advance(s,minutes){
 s.now=Math.min(1080,s.now+minutes)
 for(const b of s.bookings)if(live(b)&&b.end<=s.now){
  b.status='시간 종료'
  logEvent(s,rooms[b.room].id+'실 예약 시간 종료')
 }
}
function changeBooking(s,b,action){
 if(!b||!live(b))return '종료된 예약입니다'
 const r=b.room
 if(action==='확인 해제'){
  if(!handoff(s,b).eligible)return '해제 조건 미충족'
  b.status='노쇼 해제';b.releasedAt=s.now
 }else if(action==='현장 체크인'){
  if(!active(s,b)||diagnosis(s,r)!=='재실 · 체크인 누락')return '현재 상태에서 변경할 수 없습니다'
  b.status='체크인';b.checkedAt=s.now
 }else if(!b.mine)return '내 예약만 변경 가능합니다'
 else if(action==='취소'&&b.status==='예약'){b.status='취소';b.cancelledAt=s.now}
 else if(!active(s,b))return '예약 시간에 이용하세요'
 else if(action==='체크인'&&b.status==='예약'){b.status='체크인';b.checkedAt=s.now}
 else if(action==='퇴실'&&b.status==='체크인')b.status='퇴실'
 else if(action==='15분 연장'&&b.status==='체크인'){
  if(b.end+15>1080||overlap(s,r,b.end,b.end+15,b))return '연장 불가 · 다음 예약 충돌 또는 운영 종료'
  b.end+=15
 }else return '현재 상태에서 변경할 수 없습니다'
 return logEvent(s,rooms[r].id+'실 '+action+' · '+clock(b.start)+'–'+clock(b.end))
}
// Move one booking to another room or start. The old slot is free for its own replacement.
function moveBooking(s,b,r,start){
 if(!b?.mine||b.status!=='예약')return '현재 상태에서 변경할 수 없습니다'
 const length=b.end-b.start
 const error=availability({...s,bookings:s.bookings.filter(x=>x!==b)},r,start,length,b.people,b.gear||'')
 if(error)return error
 Object.assign(b,{room:r,start,end:start+length})
 return logEvent(s,rooms[r].id+'실 '+clock(start)+' 변경 완료')
}
// What someone saw at the door replaces the sensor reading until the next change.
function inspectRoom(s,r,occupied){
 s.signals[r]=occupied?'재실':'비어 있음'
 return logEvent(s,rooms[r].id+'실 현장 확인 · '+s.signals[r])
}

// All coordinates are metres. Room doors are terminal destinations.
function directions(r,closed,n){
 const nodes=[['L',5,21],['junction',5,12],['junction',25,12],['junction',45,12],
  ['junction',5,29],['junction',45,29],['junction',25,29],
  ...rooms.map((_,i)=>['seat',5+i%3*20,i<3?4:37]),
  ...Array.from({length:4},(_,i)=>['seat',12+i*6,21])]
  .map(([kind,x,y],index)=>({kind,x,y,index}))
 const edges=[[0,1],[0,4],[1,2],[2,3],[3,5],[4,6],[6,5],[2,6],
  [1,7],[2,8],[3,9],[4,10],[6,11],[5,12],[1,13],[2,14],[2,15],[3,16]]
  .map(([a,b],i)=>({a,b,closed:(closed>=1&&i===0)||(closed===2&&i===8)}))
 const plan={nodes,edges,meters:1,scale:[{x:0,y:0},{x:1,y:0}]}
 const row={room:'L',error:true,arrival:0,people:1}
 // Request all reachable terminals using the existing team allocation.
 const count=closed===2?9:10
 const all=findRoutes([{...row,people:count}],plan,10,1.2).paths
 const door=all.find(a=>a.seat.id===r+1)
 const alternatives=all.filter(a=>a.seat.id>6)
 return {nodes,edges,door,paths:door?[door]:alternatives.length>=n?alternatives.slice(0,n):[]}
}
if(typeof module!=='undefined')module.exports={availability,freeWindows,alternatives,newDay,reserve,advance,changeBooking,diagnosis,directions}

function operations(s){
 const releases=s.bookings.filter(b=>b.status==='노쇼 해제')
 const checks=s.bookings.filter(b=>Number.isInteger(b.checkedAt))
 const impact=[5,10,15,20].map(grace=>{
  const candidates=s.bookings.filter(b=>active(s,b)&&handoff({...s,grace},b).eligible)
  return {grace,count:candidates.length,minutes:candidates.reduce((m,b)=>m+b.end-s.now,0)}
 })
 return {releases:releases.length,turnover:checks.length/rooms.length,checks:checks.length,impact}
}
function undoCancel(s,b){
 if(!b?.mine||b.status!=='취소'||s.now!==b.cancelledAt)return '취소한 시각에만 복원할 수 있습니다.'
 const error=availability(s,b.room,Math.max(s.now,b.start),b.end-Math.max(s.now,b.start),b.people,'')
 if(error)return '복원 불가 · '+error
 b.status='예약'
 delete b.cancelledAt
 return logEvent(s,rooms[b.room].id+'실 예약 복원')
}
if(typeof module!=='undefined')Object.assign(module.exports,{operations,undoCancel,moveBooking,inspectRoom})

// One-way lobby trip for the whole party. Capacity left inside a booked
// room is a planning measure, not independently bookable inventory.
function roomImpact(s,r,length,n){
 const door=directions(r,s.closed,n).door
 return {
  meters:door?.meters??null,
  personMinutes:door?door.meters*n/1.2/60:null,
  spareSeatMinutes:(rooms[r].size-n)*length
 }
}
if(typeof module!=='undefined')module.exports.roomImpact=roomImpact

// A hypothetical second team wants the same room for 30 minutes now.
// The original team arrives now and needs its whole remaining slot.
function handoff(s,b){
 const r=b.room,left=b.end-s.now
 const conflict=s.bookings.some(x=>x!==b&&x.room===r&&meets(x,s.now,b.end))
 const eligible=active(s,b)&&!s.requested?.includes(r)&&!conflict&&diagnosis(s,r)==='노쇼 확인 필요'
 const slot=freeWindows(s,r).find(([a,z])=>z-a>=30)
 const fits=left>=30&&!(r===0&&s.closed===2)
 const other=rooms.findIndex((room,k)=>k!==r&&room.size>=b.people&&room.gear.includes(b.gear||'')&&s.signals[k]==='비어 있음'&&freeWindows(s,k).some(([a,z])=>a===s.now&&z-a>=30))
 return {eligible,conflict,left,wait:slot?slot[0]-s.now:null,other,fits}
}
if(typeof module!=='undefined')module.exports.handoff=handoff
