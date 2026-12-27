'use strict'
const {bins}=require('./field-bookings')

// Decision at the end of the waiting period. The input contains no future votes
// and no headcounts. A short window is a review request, never a cancellation.
function propose({length,step,wait,prefix,minutes}){
 if(![60,90,120].includes(length)||![1,5].includes(step)||![5,10,15,20,25].includes(wait)||
    ![5,10,15].includes(minutes)||!Array.isArray(prefix))throw RangeError('Invalid window')
 if(prefix.length!==wait/step||Array.from(prefix).some(v=>![0,1].includes(v)))
  return {status:'unknown'}
 if(prefix.includes(1))return {status:'hold'}
 return {status:'review',from:wait,to:wait+minutes}
}
function compare(rows,length,wait,minutes){
 const out={scored:0,incomplete:0,unlabelled:0,unknown:0,held:0,review:0,fullErrors:0,
   shortErrors:0,fullMinutes:0,shortMinutes:0,late:0}
 for(const {block,full} of bins(rows,5,length)){
  if(!full){out.incomplete++;continue}
  const prefix=block.slice(0,wait/5).map(r=>r.scores.active)
  const p=propose({length,step:5,wait,prefix,minutes})
  if(block.some(r=>![0,1].includes(r.label))){out.unlabelled++;continue}
  out.scored++
  if(p.status==='unknown'){out.unknown++;continue}
  if(p.status==='hold'){out.held++;continue}
  out.review++
  const rest=block.slice(p.from/5),short=rest.slice(0,(p.to-p.from)/5)
  const used=rest.some(r=>r.label===1),early=short.some(r=>r.label===1)
  if(used)out.fullErrors++
  else out.fullMinutes+=length-wait
  if(early)out.shortErrors++
  else out.shortMinutes+=minutes
  if(used&&!early)out.late++
 }
 return out
}
function compile(periods){
 const summary={}
 for(const p of periods.filter(p=>p.name==='Aalborg'||/^[A-F]$/.test(p.name))){
  if(p.step!==5)throw RangeError('Expected five-minute samples')
  const grid=summary[p.name]={}
  for(const duration of [60,90,120])for(const wait of [5,10,15,20,25])for(const minutes of [5,10,15])
   grid[[duration,wait,minutes].join('/')]=compare(p.rows,duration,wait,minutes)
 }
 if(!summary.Aalborg)throw Error('Final interval export required')
 return summary
}
if(require.main===module){
 const {periods}=JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8'))
 console.log('// Simulated windows over intervals from Melgaard et al. (10.5281/zenodo.10673763), CC BY 4.0 https://creativecommons.org/licenses/by/4.0/')
 console.log('const windowReview='+JSON.stringify(compile(periods)))
}
module.exports={propose,compare,compile}
