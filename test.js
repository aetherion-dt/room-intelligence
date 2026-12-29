const assert=require('node:assert/strict')
const run=require('./model')
const scores=(...args)=>run(...args).map(p=>[p.minutes,p.errors,p.moved])
assert.deepEqual(scores(10,14,true),[[0,0,0],[100,2,9],[50,1,6]])
assert.deepEqual(scores(10,10,false),[[0,0,0],[100,0,0],[100,0,0]])
assert.deepEqual(scores(5,6,false)[2],[110,2,8])
for(let g=5;g<=25;g++)for(let l=0;l<=30;l++){
 const [,a,b]=run(g,l,true)
 assert.equal(a.errors,b.errors+1)
 assert.equal(a.minutes-b.minutes,60-g)
 assert.deepEqual(scores(g,l,false)[1],scores(g,l,false)[2])
}
console.log('Passed boundary, outage and delay checks')
assert.equal(run(10,14,true)[1].distance,569)
assert.equal(run(10,14,true)[2].distance,406)
assert.equal(run(10,14,true,true)[2].distance,496)
assert.equal(run(10,14,true,false,5)[2].missing,6)
assert.equal(run(10,14,true,false,12,.6)[2].walk,2*run(10,14,true)[2].walk)
for(const closed of [true,false])for(let n=0;n<=12;n++){
 for(const p of run(5,14,true,closed,n)){
  assert.equal(p.paths.length+p.missing,p.moved)
  assert.equal(new Set(p.paths.map(a=>a.seat.id)).size,p.paths.length)
  for(const a of p.paths){
   assert.ok(a.seat.id<=n)
   if(closed)assert.notEqual(a.points[2][0],30)
   let length=0
   a.points.slice(1).forEach(([x,y],i)=>{
    const [u,v]=a.points[i]
    assert.ok(x===u||y===v)
    length+=Math.abs(x-u)+Math.abs(y-v)
   })
   assert.equal(length,a.meters)
  }
 }
}
console.log('Passed route, speed and capacity checks')

const {routePlan,samplePlan}=require('./routes')
const plan=samplePlan()
const single=[{room:'B',error:true,people:1,arrival:14}]
const route=()=>routePlan(single,plan,2,1)
assert.equal(route().distance,9.5) // 3 + 4 + hypot(1.5, 2)
plan.edges[0].closed=true
assert.equal(route().distance,9.5)
assert.equal(route().paths[0].points[1].index,3)
plan.edges[2].closed=true
assert.equal(route().missing,1)
plan.edges[0].closed=false
plan.meters=8
assert.equal(route().distance,19)
plan.meters=0
assert.equal(route().missing,1)
const custom=(late,fault)=>run(10,late,fault,false,6,1,samplePlan())
assert.equal(custom(14,true)[2].paths.length,6)
assert.equal(custom(10,true)[2].paths.length,0)
assert.equal(custom(14,true)[1].missing,6)
assert.equal(custom(14,false)[1].missing,0)
console.log('Passed calibrated routing, closures and policy integration')

const readSettings=require('./settings')
const snapshot={version:1,source:'sample-1',plan:samplePlan(),
 controls:{limit:6,speed:1.2,grace:10,late:14,fault:true,policy:2}}
snapshot.plan.edges.forEach((edge,i)=>{edge.closed=i===0})
const encoded=JSON.stringify(snapshot)
const decode=(text,key='sample-1')=>readSettings(text,key,900,760)
assert.deepEqual(decode(encoded),snapshot)
assert.deepEqual(run(10,14,true,false,6,1.2,decode(encoded).plan),
 run(10,14,true,false,6,1.2,snapshot.plan))
assert.throws(()=>decode(encoded,'other'))
assert.throws(()=>decode('{'))
for(const corrupt of [
 d=>d.version++,d=>d.plan.scale.pop(),d=>d.plan.meters=0,d=>d.plan.nodes[1].x=901,
 d=>d.plan.nodes[0].kind='unknown',d=>d.plan.nodes[0].index=2,
 d=>d.plan.edges[0].b=999,d=>d.plan.edges.push({a:1,b:0,closed:false}),
 d=>d.plan.edges[0].closed='false',d=>d.controls.limit=7,d=>d.controls.speed=0,
 d=>d.controls.policy=-1,d=>d.image='unexpected'
]){
 const bad=JSON.parse(encoded)
 corrupt(bad)
 assert.throws(()=>decode(JSON.stringify(bad)))
}
console.log('Passed settings round trip and invalid input checks')

const {geometryChanges}=readSettings
const original=samplePlan()
const edited=structuredClone(original)
assert.deepEqual(geometryChanges(original,edited),[])
edited.nodes[6].x+=10
edited.edges[0].closed=true
edited.scale[1].x+=100
assert.deepEqual(geometryChanges(original,edited),['축척','좌석 위치·순서','통로 연결·폐쇄'])
assert.throws(()=>decode(encoded,'another-source'),/Source mismatch/)
console.log('Passed restore comparison and source mismatch checks')

const closurePlan=samplePlan()
const withClosure=()=>run(10,14,true,false,6,1.2,closurePlan)
closurePlan.edges[8].closed=true // Junction to seat 3
const [,alternate,short]=withClosure()
assert.deepEqual(alternate.closures,[{room:'C',blocked:[3],replacements:[5]}])
assert.deepEqual(short.closures,[{room:'B',blocked:[3],replacements:[]}])
assert.equal(short.missing,6)
assert.match(short.issues[0],/5석 .*6석/)
const restored=decode(JSON.stringify({...snapshot,plan:{...closurePlan,
 edges:closurePlan.edges.map(e=>({closed:false,...e}))}}))
assert.deepEqual(run(10,14,true,false,6,1.2,restored.plan)[1],alternate)
closurePlan.edges[8].closed=false
assert.deepEqual(withClosure()[2].closures,[])
assert.equal(withClosure()[2].paths.length,6)
closurePlan.edges[0].closed=true
assert.deepEqual(withClosure()[2].closures,[]) // Other branch still reaches every seat.
console.log('Passed seat isolation, substitution, restore and reopening checks')

const {recommendPolicy}=run
const recommendation=(late,fault,budget)=>{
 const p=recommendPolicy(late,fault,budget,10)
 return [p.index,p.grace,p.minutes,p.errors]
}
assert.deepEqual(recommendation(14,true,0),[2,14,46,0])
assert.deepEqual(recommendation(14,true,1),[1,14,92,1])
assert.deepEqual(recommendation(30,true,0),[0,10,0,0])
assert.deepEqual(recommendation(14,false,0),[2,14,92,0])
for(let late=0;late<=30;late++)for(const fault of [true,false]){
 const outcomes=Array.from({length:21},(_,i)=>run(i+5,late,fault)).flat()
 for(let budget=0;budget<=3;budget++){
  const p=recommendPolicy(late,fault,budget,10)
  assert.ok(p.errors<=budget)
  assert.equal(p.minutes,Math.max(...outcomes.filter(r=>r.errors<=budget).map(r=>r.minutes)))
 }
}
console.log('Passed policy recommendations across 248 scenarios')

const {recoveryCost}=run
const compareCost=(args,delay=5)=>run(...args).map(p=>recoveryCost(p,1,delay,15))
const standard=compareCost([10,14,true])
assert.equal(standard[0].net,0)
assert.equal(standard[1].net.toFixed(2),'47.10')
assert.equal(standard[2].net.toFixed(2),'14.36')
assert.equal(standard[2].disruption,30)
assert.equal(compareCost([10,14,true,false,0])[2].net,-70)
assert.equal(compareCost([14,14,true])[2].net,46)
assert.equal(compareCost([10,14,true],15)[1].net<0,true)
assert.ok(compareCost([10,14,true,true])[2].cost>standard[2].cost)
assert.equal(recoveryCost(run(10,14,true)[2],2,5,15).benefit,100)
console.log('Passed recovery value, displacement and unassigned cost checks')

const {roomScores}=run
for(const layout of [null,samplePlan()])for(const closed of [true,false]){
 for(const limit of [0,4,12])for(const speed of [0.6,1.2,1.8]){
  for(const policy of run(5,14,true,closed,limit,speed,layout)){
   const parts=roomScores(policy,speed,2,10,15)
   const sum=key=>parts.reduce((total,r)=>total+r[key],0)
   assert.equal(sum('missing'),policy.missing)
   assert.equal(sum('minutes'),policy.minutes)
   assert.ok(Math.abs(sum('net')-recoveryCost(policy,2,10,15).net)<1e-8)
  }
 }
}
const breakdown=roomScores(run(10,14,true)[1],1.2,1,5,15)
assert.equal(breakdown[3].net,50)
assert.equal(breakdown[2].net.toFixed(2),'-17.26')
console.log('Room-level totals reconcile across layouts, speeds and seat limits')

const {roomPriorities}=run
function queueFor(index,g=10,late=14,fault=true,limit=12){
 const scores=roomScores(run(g,late,fault,false,limit)[index],1.2,1,5,15)
 return roomPriorities(scores,index,g,late,fault)
}
assert.deepEqual(queueFor(2).map(r=>r.room),['B','C','D'])
assert.equal(queueFor(2)[0].preview.minutes,46)
assert.equal(queueFor(2)[0].preview.errors,0)
assert.equal(queueFor(2)[1].preview.minutes,100)
assert.deepEqual(queueFor(2,14,14,false),[])
assert.equal(queueFor(2,10,30)[0].preview,null)
assert.equal(queueFor(0).filter(r=>r.missed).length,2)
assert.equal(queueFor(1,10,14,true,6)[0].missing,6)
assert.equal(queueFor(1).filter(r=>r.room==='C').length,1)
console.log('Room triage and whole-policy previews passed')

for(const layout of [null,samplePlan()])for(const capacity of [0,6,12]){
 const args=[true,capacity,0.9,layout]
 for(const policy of [1,2]){
  const preview=queueFor(policy).find(r=>r.room==='C').preview
  const repaired=run.assignSeats(preview,...args)
  assert.deepEqual(repaired,run(10,14,false,...args)[policy])
  assert.equal(repaired.missing,capacity===0?6:0)
 }
}
const protectedB=run.assignSeats(queueFor(2)[0].preview)
assert.deepEqual(protectedB,run(14,14,true)[2])
assert.equal(recoveryCost(protectedB,1,5,15).net,46)
assert.equal(recoveryCost(run(10,14,true,false,0)[2],1,5,15).cost,120)
console.log('Intervention seating and costs passed')

const thresholdFor=(minutes,errors,cost,budget)=>
 run.releaseThreshold({minutes,errors},cost,budget,[0.5,1,2])
assert.deepEqual(thresholdFor(50,1,25,0),{threshold:0.5,excess:1,minimum:null})
assert.equal(thresholdFor(50,1,25,1).minimum,0.5)
assert.equal(thresholdFor(50,1,25.001,1).minimum,1)
assert.equal(thresholdFor(50,1,120,1).minimum,null)
assert.deepEqual(thresholdFor(0,0,0,0),{threshold:null,excess:0,minimum:null})
assert.equal(thresholdFor(46,0,0,0).minimum,0.5)
console.log('Break-even and false-release limits passed')

{
 const {bookingMoment}=run
 const at=(row,t,g=10)=>bookingMoment(row,g,t)
 const [keep,timed,hold]=run(10,14,true)
 const [a,b,c,d]=hold.rows
 assert.equal(at(b,9).remaining,1)
 assert.equal(at(b,9).phase,'waiting')
 assert.equal(at(b,10).phase,'returned')
 assert.equal(at(b,13).phase,'returned')
 assert.equal(at(b,14).phase,'displaced')
 assert.equal(at(a,60).ended,true)
 assert.equal(at(a,60).phase,'returned')
 assert.equal(at(keep.rows[0],60).phase,'unused')
 assert.equal(at(c,0).sensor,'unknown')
 assert.equal(at(c,0).phase,'entered')
 assert.equal(at(d,59).phase,'waiting')
 assert.equal(at(timed.rows[2],9).phase,'entered')
 assert.equal(at(timed.rows[2],10).phase,'displaced')
 for(let g=5;g<=25;g++){
  for(const delta of [-1,0,1]){
   const row=run(g,g+delta,false)[2].rows[1]
   assert.equal(at(row,g,g).phase,delta>0?'returned':'entered')
   assert.equal(at(row,g+1,g).phase,delta>0?'displaced':'entered')
  }
 }
 console.log('Booking timeline, sensor uncertainty and 63 arrival boundaries passed')
}
