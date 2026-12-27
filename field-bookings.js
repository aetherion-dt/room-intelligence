'use strict'
const measured=require('./measured')

// All samples are interpreted as half-open bins. Decide at the END of an
// observed prefix, never by looking at later activity or the reference count.
function bins(rows,step,length) {
 if (![1,5].includes(step)||![30,60,90,120].includes(length)) throw RangeError('Invalid grid')
 const slots=new Map()
 for(const r of rows){
  const start=480+Math.floor((r.minute-480)/length)*length
  const key=[r.room,r.date,start].join('/')
  if(!slots.has(key))slots.set(key,{key,start,block:[]})
  slots.get(key).block.push(r)
 }
 return [...slots.values()].map(({key,start,block})=>{
  const full=block.length*step===length&&block.every((r,i)=>r.minute===start+i*step)
  return {key,block,full}
 })
}
function decide(votes,step,wait,policy) {
 if(!['rolling','arrival','guard'].includes(policy)||![5,10,15,20,25].includes(wait)||![1,5].includes(step))
   throw RangeError('Invalid policy')
 const end=votes.length*step*60
 if(policy==='rolling'){
  const runs=votes.map((v,i)=>[i*step*60,(i+1)*step*60,v,null])
  return measured.release(runs,0,end,wait,true)
 }
 if(end<=wait*60)return null
 // For a no-show, a person observed earlier in the reservation protects it.
 for(let i=0;i<wait/step;i++) if(votes[i]!==0)return null
 return wait*60
}
function evaluate(slots,step,{model,policy='rolling',wait=10,threshold=0.5}){
 const totals={observed:0,incomplete:0,unlabelled:0,sensorGaps:0,released:0,wrong:0,inside:0,later:0,minutes:0,idle:0}
 const examples={}
 for(const {key,block,full} of slots){
  if(!full){totals.incomplete++;continue}
  const votes=block.map(r=>{
   const score=r.scores[model]
   if(score===undefined)throw RangeError('Unknown model')
   if(!Number.isFinite(score))return null
   if(policy==='guard'){
    if(![0,1].includes(r.scores.active))return null
    if(r.scores.active===1)return 1
   }
   return Number(score>=threshold)
  })
  const at=decide(votes,step,wait,policy)
  // A missing camera label makes the outcome unknown, even on a model release.
  if(block.some(r=>![0,1].includes(r.label))){totals.unlabelled++;continue}
  totals.observed++
  if(votes.includes(null))totals.sensorGaps++
  if(!block.some(r=>r.label))totals.idle++
  if(at===null)continue
  totals.released++
  const index=at/(step*60)
  const kind=block[index].label?'inside':block.slice(index).some(r=>r.label)?'later':'free'
  if(kind==='free') totals.minutes+=block.length*step-at/60
  else{totals.wrong++;totals[kind]++}
  examples[kind]??={key,at:at/60,votes,labels:block.map(r=>r.label)}
 }
 return {totals,examples}
}
// Choose on development results only. An unsupported duration has no recommendation.
function selectWait(dev,length,limit){
 if(dev.name!=='validation'||![30,60].includes(length)||!(limit>=0&&limit<=1))throw RangeError('Invalid calibration')
 const ok=dev.results.filter(r=>r.model==='active'&&r.policy==='arrival'&&r.length===length&&
   r.totals.released>0&&r.totals.wrong/r.totals.released<=limit)
 ok.sort((a,b)=>b.totals.minutes-a.totals.minutes||b.wait-a.wait)
 return ok[0]?.wait??null
}
function report(period){
 const policies=[['midpoint','rolling'],['fusion','rolling'],['fusion','arrival']]
 if(period.name!=='Belgium')policies.push(['active','rolling'],['active','arrival'],['building','rolling'],['building','arrival'],['building','guard'])
 const results=[]
 for(const length of [30,60]){
  const slots=bins(period.rows,period.step,length)
  for(const [model,policy] of policies)for(const wait of [5,10,15,20,25]){
    results.push({model,policy,wait,length,...evaluate(slots,period.step,{model,policy,wait})})
  }
 }
 return {name:period.name,step:period.step,occupancy:period.reports,results}
}
module.exports={bins,decide,evaluate,report,selectWait}
if(require.main===module){
 const fs=require('node:fs')
 const {training,periods}=JSON.parse(fs.readFileSync(process.argv[2],'utf8'))
 const out={training,periods:periods.map(report)}
 if(periods.some(p=>p.name==='Aalborg')){
  const {review}=require('./monthly-review')
  out.monthly=Object.fromEntries([30,60].map(k=>[k,review(periods,k)]))
 }
 fs.writeFileSync(process.argv[3],JSON.stringify(out))
 for(const p of out.periods)for(const r of p.results){
  if(r.length!==30||r.wait!==10)continue
  const t=r.totals
  console.log(p.name,r.model,r.policy,t.observed,t.unlabelled,t.released,t.inside,t.later,t.wrong,t.minutes)
 }
}
