'use strict'
const {bins,evaluate}=require('./field-bookings')

// Historical checks operate on labelled slots. Only a previous month can set
// the next month's wait. The decision for an individual slot sees sensors only.
function month(date){
 const [year,m]=date.split('-').map(Number)
 if(!Number.isInteger(year)||!Number.isInteger(m)||m<1||m>12)throw RangeError('Expected calendar date')
 return year*12+m-1
}
function eligible(days) {
 const used=days.filter(d=>d.released>0)
 const n=used.reduce((a,d)=>a+d.released,0),e=used.reduce((a,d)=>a+d.wrong,0)
 return n>=40&&used.length>=10&&20*e<=n&&used.every(d=>20*(e-d.wrong)<=n-d.released)
}
const policy=wait=>({model:'active',policy:'arrival',wait})
function plan(history,room,target){
 const groups=new Map()
 for(const slot of history){
  const record=slot.block[0],age=month(target)-month(record.date)
  if(record.room!==room||age<1||age>2)continue
  if(!groups.has(record.date))groups.set(record.date,[])
  groups.get(record.date).push(slot)
 }
 let best=null
 for(const wait of [5,10,15,20,25]){
  const days=Array.from(groups.values(),slots=>evaluate(slots,5,policy(wait)).totals)
  if(!eligible(days))continue
  const minutes=days.reduce((s,d)=>s+d.minutes,0)
  if(!best||minutes>=best.minutes)best={wait,minutes}
 }
 return best?.wait??null
}

function review(periods,length){
 const past=periods.find(p=>p.name==='validation')
 const current=periods.find(p=>p.name==='Aalborg')
 if(past.step!==5||current.step!==5)throw RangeError('Expected five minute data')
 const test=bins(current.rows,5,length)
 const history=[...bins(past.rows,5,length),...test]
 const months=[...new Set(current.rows.map(r=>r.date.slice(0,7)))].sort()
 const rooms=[...new Set(current.rows.map(r=>r.room))].sort()
 const result={}
 for(const room of rooms){
  const records=[]
  for(const target of months){
   const wait=plan(history,room,target)
   const slots=test.filter(s=>s.block[0].room===room&&s.block[0].date.startsWith(target+'-'))
   const {observed,released,wrong,minutes}=evaluate(slots,5,policy(wait??10)).totals
   records.push({target,wait,observed,released:wait?released:0,wrong:wait?wrong:0,minutes:wait?minutes:0})
  }
  result[room]=records
 }
 result.Aalborg=Object.values(result).flat()
 return Object.fromEntries(Object.entries(result).map(([k,records])=>{
  const sum=fn=>records.reduce((s,r)=>s+fn(r),0)
  return [k,{observed:sum(r=>r.observed),manual:sum(r=>r.wait?0:r.observed),
    released:sum(r=>r.released),wrong:sum(r=>r.wrong),minutes:sum(r=>r.minutes),
    waits:k==='Aalborg'?null:records.map(r=>r.wait)}]
 }))
}
module.exports={eligible,plan,review}
