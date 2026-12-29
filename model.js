const planAllocator=typeof module==='undefined'?routePlan:require('./routes').routePlan
const policies=['예약 유지','시간 기준','장애 시 보류']
function policyScores(grace,late,fault){
 const inputs=[
 ['A','노쇼',null,false,4],['B','지연',late,false,6],
 ['C','정시',0,fault,3],['D','노쇼',null,fault,5],
 ['E','지연',7,false,2],['F','정시',0,false,1]]
 return policies.map((name,i)=>{
  const rows=inputs.map(([room,type,arrival,offline,people])=>{
   const empty=arrival===null||arrival>grace
   const release=i===1?(offline||empty):i===2&&!offline&&empty
   const error=release&&arrival!==null
   return {room,type,arrival,offline,people,error,release,
    minutes:release&&!error?60-grace:0,moved:error?people:0}
  })
  const sum=k=>rows.reduce((s,r)=>s+Number(r[k]),0)
  return {name,rows,minutes:sum('minutes'),errors:sum('error'),moved:sum('moved')}
 })
}
function simulate(grace,late,fault,closed=false,limit=12,speed=1.2,plan=null){
 return policyScores(grace,late,fault).map(score=>assignSeats(score,closed,limit,speed,plan))
}
function assignSeats(score,closed=false,limit=12,speed=1.2,plan=null){
 return {...score,...(plan?planAllocator(score.rows,plan,limit,speed):allocate(score.rows,closed,limit,speed))}
}

// Compare policy outcomes before computing any seat paths.
function recommendPolicy(late,fault,budget,currentGrace){
 const options=[]
 for(let grace=5;grace<=25;grace++){
  policyScores(grace,late,fault).forEach((p,index)=>{
   if(p.errors<=budget)options.push({...p,index,grace:index===0?currentGrace:grace})
  })
 }
 return options.sort((a,b)=>b.minutes-a.minutes||a.errors-b.errors||
  a.moved-b.moved||b.index-a.index)[0]
}
// Scenario weights in points, independent of grace-period recommendations.
function releaseThreshold(policy,cost,budget,rates){
 const excess=Math.max(0,policy.errors-budget)
 const threshold=policy.minutes>0?cost/policy.minutes:null
 const minimum=threshold===null||excess?null:rates.find(rate=>rate*policy.minutes>=cost)??null
 return {threshold,excess,minimum}
}
function recoveryCost(score,roomRate,interruption,unseated){
 const benefit=score.minutes*roomRate
 const disruption=score.moved*interruption
 const walking=score.walk
 const shortage=score.missing*unseated
 const cost=disruption+walking+shortage
 return {benefit,disruption,walking,shortage,cost,net:benefit-cost}
}
// Attribute assignment costs to the displaced team's original room.
function roomScores(policy,speed,...weights){
 return policy.rows.map(row=>{
  const paths=policy.paths.filter(path=>path.room===row.room)
  const walk=paths.reduce((sum,path)=>sum+path.meters,0)/speed/60
  const missing=row.moved-paths.length
  const score=recoveryCost({...row,walk,missing},...weights)
  return {...row,walk,missing,...score}
 })
}
// Rank observed consequences first. Suggestions change one scenario input at a time.
function roomPriorities(scores,policy,grace,late,fault){
 const checks=[]
 for(const row of scores){
  const missed=row.arrival===null&&!row.release
  if(!row.error&&!row.offline&&!missed)continue
  const rank=row.missing?0:row.error?1:row.offline?2:3
  let action,preview=null
  if(row.offline){
   action='센서 복구 후 재판정'
   preview=policyScores(grace,late,false)[policy]
  }else if(row.error){
   if(row.arrival<=25){
    action='유예 '+row.arrival+'분으로 변경'
    preview=policyScores(row.arrival,late,fault)[policy]
   }else action='최대 유예 25분 초과 · 입실 의사 확인'
  }else{
   action='장애 시 보류 정책 검토'
   preview=policyScores(grace,late,fault)[2]
  }
  checks.push({...row,rank,missed,action,preview})
 }
 return checks.sort((a,b)=>a.rank-b.rank||b.missing-a.missing||b.cost-a.cost||
  b.moved-a.moved||a.room.localeCompare(b.room))
}
if(typeof module!=='undefined')module.exports=Object.assign(simulate,{bookingMoment,releaseThreshold,assignSeats,recommendPolicy,recoveryCost,roomScores,roomPriorities})

// Coordinates in metres. Only the three vertical connectors cross the core.
function allocate(rows,closed,limit,speed){
 const seats=Array.from({length:12},(_,i)=>({
  id:i+1,x:5+10*(i%6),y:i<6?34:44,available:i<limit
 }))
 const groups=rows.filter(r=>r.error).sort((a,b)=>a.arrival-b.arrival)
 const paths=[]
 let missing=0
 for(const group of groups){
  const x=5+10*('ABCDEF'.indexOf(group.room))
  const choices=[0,1].map(bank=>seats.filter(s=>s.available&&!s.room&&Math.floor((s.id-1)/6)===bank)
   .map(seat=>{
    const bridges=closed?[0,60]:[0,30,60]
    return bridges.map(v=>{
     const points=[[x,3],[x,9],[v,9],[v,39],[seat.x,39],[seat.x,seat.y]]
     const meters=6+30+5+Math.abs(x-v)+Math.abs(seat.x-v)
     return {seat,points,meters,room:group.room}
    }).sort((a,b)=>a.meters-b.meters)[0]
   }).sort((a,b)=>a.meters-b.meters).slice(0,group.people))
  const total=list=>list.reduce((sum,p)=>sum+p.meters,0)
  const best=choices.filter(c=>c.length===group.people).sort((a,b)=>total(a)-total(b))[0]
  if(!best){missing+=group.people;continue}
  for(const path of best){
   path.seat.room=group.room
   paths.push(path)
  }
 }
 const distance=paths.reduce((sum,p)=>sum+p.meters,0)
 return {paths,seats,distance,missing,walk:distance/speed/60}
}

// Read one simulated booking without using a future arrival as evidence.
function bookingMoment(row,grace,minute){
 const arrived=row.arrival!==null&&row.arrival<=minute
 const released=row.release&&minute>=grace
 const phase=released?(arrived?'displaced':'returned'):arrived?'entered':minute===60?'unused':'waiting'
 const sensor=row.offline?'unknown':arrived?'detected':'quiet'
 return {phase,sensor,ended:minute===60,remaining:Math.max(0,grace-minute)}
}
