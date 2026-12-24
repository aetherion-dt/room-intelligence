const assert=require('node:assert/strict')
const fs=require('node:fs')
const create=require('node:vm').runInNewContext(['../visitor-state.js','campus-state.js'].map(f=>fs.readFileSync(__dirname+'/'+f,'utf8')).join('\n')+'\ncreateCampus',{routePlan:require('../routes').routePlan})
const c=create()
const q={tower:'',floor:0,text:'',gear:'',start:540,duration:30,n:3}
assert.equal(c.inventory.length,600)
assert.equal(c.agenda.flat().length,3600)
for(const [tower,n] of [['A',120],['B',192],['C',288]])assert.equal(c.search({...q,tower}).length,n)
assert.equal(c.search({...q,text:'C4806'})[0].room.floor,48)
assert.equal(c.search(q).filter(x=>!x.error).length,400)
const i=c.search(q)[0].room.index
c.agenda[i].push({room:i,start:540,end:570,status:'예약'})
assert.equal(c.submit(i,q,1),'예약 중복')
assert.ok(c.next(i,q)>=570)
const j=c.search(q)[0].room.index
assert.equal(c.submit(j,{...q,n:10},2),'조건 불일치')
for(let n=0;n<100;n++)c.submit(j,q,3)
assert.equal(c.mine.length,1)
assert.match(c.submit(j,{...q,start:630},3),/처리/)
assert.ok(c.search(q).every(x=>x.error))
// The other rooms stay empty for everybody else. The search only says that this person is busy.
assert.equal(c.search(q).filter(x=>x.error==='내 예약과 겹침').length,398)
const timings=[]
for(let n=0;n<200;n++){
 const start=performance.now()
 c.search({...q,start:540+15*(n%30)})
 timings.push(performance.now()-start)
}
console.log('600 rooms / 3600 bookings / 200 searches, p95 ms',timings.sort((a,b)=>a-b)[189].toFixed(2))
