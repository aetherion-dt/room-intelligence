const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const read=file=>fs.readFileSync(__dirname+'/'+file,'utf8')
const points=vm.runInNewContext(read('observations.js')+';archivedCO2')
global.decide=require('./model').decide
const aggregate=require('./replay')
const hours=aggregate(points)
assert.equal(hours[7].mean,427)
assert.equal(hours[8].mean,1062)
assert.equal(hours[12].mean,1742.75)
assert.equal(hours.filter(x=>x.boost).length,14)
assert.throws(()=>aggregate(points.slice(1)))
console.log('96 observations, 24 hours, 14 simulated boost hours verified')
const before=JSON.stringify(points)
const series=aggregate.compareDelivery(points)
assert.deepEqual(series[8].missing,{count:0,mean:null,status:'보류',excess:0})
assert.deepEqual(series[8].delay,{count:2,mean:848,status:'대기',excess:15})
assert.equal(series[9].delay.status,'환기 강화')
assert.deepEqual(series[10].full,series[10].delay)
assert.equal(JSON.stringify(points),before)
for(const key of ['full','missing','delay']){
 const boosts=series.filter(h=>h[key].status==='환기 강화').length
 assert.equal(boosts,{full:14,missing:12,delay:13}[key])
}
const boundary=structuredClone(points)
boundary[34][0]='2025-03-22T08:30:00'
assert.equal(aggregate.compareDelivery(boundary)[8].delay.count,2)
console.log('Missing, delayed, exact cutoff and recovery checks passed')
const {totals}=aggregate
for(const [key,first,excess,unknown] of [['full',8,795,0],['missing',10,690,120],['delay',9,735,60]]){
 assert.equal(totals(series,key,first-1).switches,0)
 assert.equal(totals(series,key,first).switches,1)
 const day=totals(series,key,23)
 assert.equal(day.switches,2)
 assert.equal(day.excess,excess)
 assert.equal(day.unknown,unknown)
 assert.equal(totals(series,key,10).unknown,unknown)
}
const equal=structuredClone(points).map(([t])=>[t,950])
assert.deepEqual(totals(aggregate.compareDelivery(equal),'missing',23),{switches:0,excess:0,unknown:120,boosts:22})
console.log('Recovery, held state, threshold and cumulative exposure checks passed')
const guide=aggregate.recoveryGuide
assert.match(guide(series,'missing',9).note,/미수신 60분/)
assert.equal(guide(series,'missing',10).delta,'전환 +1회 · 초과 추정 +60분')
assert.equal(guide(series,'delay',10).delta,'전환 +0회 · 초과 추정 +60분')
assert.equal(guide(series,'missing',11).delta,guide(series,'delay',11).delta)
assert.equal(guide(series,'full',0).delta,'첫 시간 · 비교 기준')
console.log('Recovery interval comparison passed')
const {deliveryRows}=aggregate
const audit=deliveryRows(points,8,'delay')
assert.deepEqual(Array.from(audit,r=>r.included),[true,true,false,false])
assert.equal(audit[2].arrival,'09:00:20')
assert.equal(deliveryRows(boundary,8,'delay')[2].included,false)
assert.ok(deliveryRows(points,9,'missing').every(r=>r.arrival===null))
assert.ok(deliveryRows(points,10,'delay').every(r=>r.arrival===r.observed))
console.log('Observation inclusion and modeled arrival checks passed')

for(const time of ['08:14:59','08:15:60','08:30:00','08:15:2x','08:15:21Z']){
 const invalid=structuredClone(points)
 invalid[33][0]='2025-03-22T'+time
 assert.throws(()=>aggregate.compareDelivery(invalid),/08:15/)
}
const edge=structuredClone(points)
edge[33][0]='2025-03-22T08:29:59'
assert.equal(aggregate.compareDelivery(edge)[8].delay.count,2)
delete edge[33]
assert.throws(()=>aggregate(edge),/08:15/)
console.log('Quarter-hour coverage and timestamp checks passed')

const faults=structuredClone(points)
faults[33][0]='2025-03-22T08:14:59'
faults[48][1]=NaN
faults[52][0]='invalid'
assert.throws(()=>aggregate(faults),e=>{
 for(const text of ['중복 구간 08:00 (33, 34행)','누락 구간 08:15 · 13:00','농도 오류 49행 12:00','날짜·시각 오류 53행']){
  assert.ok(e.message.includes(text),e.message)
 }
 return true
})
const reversed=structuredClone(points)
;[reversed[4],reversed[5]]=[reversed[5],reversed[4]]
assert.throws(()=>aggregate(reversed),/시각 역순 6행 01:00/)
assert.throws(()=>aggregate([]),/외 93건/)
console.log('Combined archive fault localization passed')

const {decisionGaps}=aggregate
assert.deepEqual(decisionGaps(series).map(x=>[x.hour,x.key,x.actual]),[
 [8,'missing','보류'],[8,'delay','대기'],[9,'missing','보류']
])
assert.deepEqual(decisionGaps([{full:series[9].full,missing:series[9].full,delay:series[9].delay}]),[])
assert.equal(decisionGaps(series.slice(10)).length,0)
console.log('Daily decision discrepancy checks passed')

const partial=decisionGaps(series,true)
assert.deepEqual(partial.map(x=>[x.hour,x.key]),[[9,'delay']])
assert.equal(series[9].delay.count,2)
assert.equal(decisionGaps(series.slice(10),true).length,0)
assert.equal(decisionGaps(aggregate.compareDelivery(equal),true).length,2)
console.log('Partial coverage without decision changes passed')

const sensitivity=(h,key)=>aggregate.oneLate(deliveryRows(points,h,key))
const late=sensitivity(21,'full')
assert.equal(late.length,4)
assert.deepEqual(Array.from(late.filter(x=>x.changed),x=>x.value),[974,959])
assert.equal(late[1].mean,2849/3)
assert.equal(sensitivity(9,'delay').length,2)
assert.ok(sensitivity(9,'delay').every(t=>t.status==='보류'&&t.changed))
assert.equal(sensitivity(8,'missing').length,0)
assert.ok(sensitivity(10,'full').every(t=>!t.changed))
assert.equal(JSON.stringify(points),before)
console.log('Single late reading sensitivity checks passed')

const watch=aggregate.dailySensitivity(points)
assert.deepEqual(watch.map(w=>[w.hour,w.key,w.count,w.total,w.outcomes[0]]),[
 [8,'delay',2,2,'보류'],[9,'delay',2,2,'보류'],[21,'full',2,4,'대기']
])
assert.equal(aggregate.dailySensitivity(equal).some(w=>w.key==='full'),false)
assert.equal(JSON.stringify(points),before)
console.log('Daily sensitivity scan and observation deduplication passed')

const {lateReview}=aggregate
const after=lateReview(deliveryRows(points,8,'delay'))
assert.equal(after.firstChange,'09:00:20')
assert.deepEqual(after.steps.map(x=>x.mean),[982,1062])
assert.equal(lateReview(deliveryRows(points,9,'delay')).firstChange,null)
assert.equal(lateReview(deliveryRows(points,8,'missing')).steps.length,0)
assert.equal(lateReview(deliveryRows(points,10,'delay')).steps.length,0)
assert.equal(lateReview(deliveryRows(boundary,8,'delay')).firstChange,'09:00:00')
assert.equal(aggregate.compareDelivery(points)[8].delay.mean,848)
console.log('Late arrival reconstruction and cutoff isolation passed')

const {biasReview}=aggregate
const band=biasReview(series,'full',25)
assert.deepEqual(band.sensitive,[21])
assert.equal(band.minBoost,13)
assert.equal(band.maxBoost,14)
assert.deepEqual(band.hours[21],{low:927,high:977,lower:'대기',upper:'환기 강화'})
assert.equal(biasReview(series,'missing',150).hours[8],null)
assert.equal(biasReview(series,'missing',150).held,2)
assert.equal(biasReview(series,'delay',102).hours[8].upper,'환기 강화')
assert.equal(biasReview(series,'full',2).hours[21].lower,'환기 강화')
assert.equal(biasReview(series,'full',0).sensitive.length,0)
assert.throws(()=>biasReview(series,'full',-1))
assert.equal(JSON.stringify(points),before)
console.log('Common sensor offset, threshold equality and missing data checks passed')

const advice=aggregate.reviewAdvice
for(const h of [8,9]){
 assert.match(advice(series[h].delay),/판단 보류/)
 assert.match(advice(series[h].missing),/전량 미수신/)
}
assert.match(advice({count:1,mean:null}),/보류/)
assert.match(advice({count:3,mean:950,status:'환기 강화'}),/환기 강화.*1건 미수신/)
assert.match(advice(series[10].delay),/모의 판단 · 환기 강화/)
assert.equal(series[8].delay.status,'대기')
assert.equal(series[9].delay.status,'환기 강화')
console.log('Sparse data review guard and recovery passed')

const {transitionLog}=aggregate
const delayedChanges=transitionLog(series,'delay')
assert.deepEqual(delayedChanges.map(e=>e.hour),[8,9,10,22])
assert.deepEqual(delayedChanges[1].model,['대기','환기 강화'])
assert.deepEqual(delayedChanges[1].review,['보류','보류'])
assert.deepEqual(delayedChanges[2].review,['보류','환기 강화'])
assert.deepEqual(transitionLog(series,'full').map(e=>e.hour),[8,22])
assert.deepEqual(transitionLog(series,'missing').map(e=>e.hour),[8,10,22])
assert.deepEqual(transitionLog(series.slice(0,8),'full'),[])
console.log('Hourly review and model transition log passed')

const {priorityHold}=aggregate
assert.equal(priorityHold(series,'full'),null)
assert.deepEqual(priorityHold(series,'delay'),{start:8,hours:2,received:4,recovered:10})
assert.deepEqual(priorityHold(series,'missing'),{start:8,hours:2,received:0,recovered:10})
const held=series[8],ready=series[10]
assert.equal(priorityHold([held,held,ready,held],'delay').start,3)
assert.equal(priorityHold([held,ready,held,held,ready],'delay').start,2)
assert.equal(priorityHold([held,ready,held,ready],'delay').start,0)
assert.equal(priorityHold([held],'delay').recovered,null)
console.log('Review hold priority, ties and unresolved intervals passed')
