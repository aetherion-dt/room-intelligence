'use strict'
// Try a release rule on one recorded day. A run is [from, to, estimated people, recorded people] in seconds.
// The rule only sees the estimate. The recorded count decides afterwards whether a release was right.
const measured={
 open:9*3600,close:21*3600,
 // Assume that the sensor was silent for a while. The recorded count stays, so the outcome can still be judged.
 outage(runs,from,to){
  if(!(to>from))return runs
  return runs.flatMap(([a,b,seen,count])=>[[a,Math.min(b,from),seen,count],[Math.max(a,from),Math.min(b,to),null,count],[Math.max(a,to),b,seen,count]].filter(r=>r[1]>r[0]))
 },
 // Fixed replay. The reference count is never an input to the release rule.
 noon(runs,minute,mask){
  const start=12*3600,now=start+minute*60
  const feed=mask?measured.outage(runs,start-45*60,start+15*60):runs
  const sample=feed.find(([a,b])=>a<=now&&now<b)
  const decision=hold=>{
   const at=measured.release(feed,start,start+1800,10,hold)
   if(at!==null&&at<=now)return 'released'
   if(sample[2]===null&&hold)return 'hold'
   return sample[2]>0?'keep':'wait'
  }
  return {count:sample[3],estimate:sample[2],timed:decision(false),safe:decision(true)}
 },
 // The moment a booking is released: the room looked empty for the whole waiting time. Silence either restarts the wait or counts as empty.
 release(runs,start,end,wait,hold){
  let since=null
  for(const [a,b,seen] of runs){
   if(b<=start)continue
   if(a>=end)break
   if(seen>0||hold&&seen===null){since=null;continue}
   since??=Math.max(a,start)
   if(Math.min(b,end)-since>=wait*60){
    const at=Math.max(a,start,since+wait*60)
    return at<end?at:null
   }
  }
  return null
 },
 // Seconds between two moments that a test on the recorded count accepts. Silence has no count and is never empty.
 spent(runs,from,to,test){
  return runs.reduce((n,[a,b,,count])=>test(count)?n+Math.max(0,Math.min(b,to)-Math.max(a,from)):n,0)
 },
 countAt(runs,at){
  let last=0
  for(const [a,,,count] of runs){
   if(a>at)break
   if(count!==null)last=count
  }
  return last
 },
 judge(runs,start,end,wait,hold){
  const at=measured.release(runs,start,end,wait,hold)
  const inside=runs.filter(r=>r[1]>start&&r[0]<end&&r[3]>0)
  const first=inside.length?Math.max(start,inside[0][0]):null
  const last=inside.length?Math.min(end,inside.at(-1)[1]):null
  const empty=from=>measured.spent(runs,from,end,n=>n===0),silent=from=>measured.spent(runs,from,end,n=>n===null)
  const booking={start,end,at,first,last,kind:'used',back:0,blank:0}
  if(at===null){
   const other=hold?measured.release(runs,start,end,wait,false):null
   if(other!==null){
    const later=inside.find(r=>r[1]>other)
    return {...booking,kind:'held',other,mistake:!!later,missed:later?0:empty(other)}
   }
   return {...booking,kind:first===null?'idle':'used'}
  }
  const after=inside.find(r=>r[1]>at)
  if(!after)return {...booking,kind:'freed',back:empty(at),blank:silent(at)}
  const people=measured.countAt(runs,at)
  return {...booking,kind:'wrong',after:Math.max(at,after[0]),people,inside:people>0}
 },
 day(runs,{wait,length,hold}){
  const bookings=[]
  for(let t=measured.open;t+length*60<=measured.close;t+=length*60)bookings.push(measured.judge(runs,t,t+length*60,wait,hold))
  const of=kind=>bookings.filter(b=>b.kind===kind)
  const sum=key=>of('freed').reduce((n,b)=>n+b[key],0)
  return {bookings,back:sum('back'),blank:sum('blank'),freed:of('freed').length,wrong:of('wrong'),held:of('held')}
 },
 // Compare only clock hours that are covered on all three dates. A gap is not recovered time.
 evening(runs,{length,wait,rule,outage=null}){
  const first=16*3600,last=21*3600
  if(![30,60].includes(length)||![0,1,2].includes(rule)||!Number.isInteger(wait)||wait<5||wait>25)
   throw RangeError('Invalid release setting')
  if(!runs.length||runs[0][0]!==first||runs.at(-1)[1]!==last||
   runs.some(([a,b],i)=>a>=b||(i&&runs[i-1][1]!==a)))throw RangeError('Incomplete observation window')
  const data=outage===null?runs:measured.outage(runs,outage,outage+3600)
  const summary={back:0,wrong:0,released:0,bookings:0,
   unknown:measured.spent(data,first,last,n=>n===null),
   occupied:measured.spent(data,first,last,n=>n>0)}
  for(let start=first;start<last;start+=length*60){
   summary.bookings++
   if(!rule)continue
   const b=measured.judge(data,start,start+length*60,wait,rule===2)
   if(b.at!==null)summary.released++
   if(b.kind==='wrong')summary.wrong++
   if(b.kind==='freed')summary.back+=b.back
  }
  return summary
 },
 // Only suggest a longer grace period when no date has more wrong releases.
 compareWait(dates,settings){
  if(!dates.length)throw RangeError('No comparison dates')
  const at=wait=>{
   const days=dates.map(rows=>measured.evening(rows,{...settings,wait}))
   return {wait,days,wrong:days.reduce((s,r)=>s+r.wrong,0),back:days.reduce((s,r)=>s+r.back,0)}
  }
  const now=at(settings.wait)
  if(now.wrong)for(let w=settings.wait+1;w<=25;w++){
   const next=at(w)
   if(next.wrong<now.wrong&&next.days.every((r,i)=>r.wrong<=now.days[i].wrong))return {now,next}
  }
  return {now,next:null}
 },
 // The same day for every waiting time, and the shortest longer wait that makes fewer mistakes.
 curve(runs,{length,hold},waits){
  return waits.map(wait=>{
   const {back,wrong}=measured.day(runs,{wait,length,hold})
   return {wait,back,wrong:wrong.length}
  })
 },
 safer(points,wait){
  const now=points.find(p=>p.wait===wait)
  return points.find(p=>p.wait>wait&&p.wrong<now.wrong)??null
 },
 // The shortest wait that makes no more mistakes than this one.
 shorter(points,wait){
  const now=points.find(p=>p.wait===wait),best=points.find(p=>p.wrong<=now.wrong)
  return best.wait<wait?best:null
 }
}
if(typeof module!=='undefined')module.exports=measured
