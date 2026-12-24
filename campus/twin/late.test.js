'use strict'
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const read=file=>fs.readFileSync(__dirname+'/'+file,'utf8')
const {lateCase,lateWeek}=require('./late')
const page={window:{}}
vm.runInNewContext(read('measurements.js'),page)
const week=JSON.parse(JSON.stringify(page.window.taltechWeek))
const points=JSON.parse(vm.runInNewContext(read('observations.js')+';JSON.stringify(archivedCO2)'))
const eight=points.slice(32,36).map(p=>p[1])
assert.deepEqual(eight,[699,997,1250,1302])

// 08:00 on 22 March: a quarter hour late is harmless, half an hour flips the decision, longer leaves it open.
const result=(late,need)=>{const c=lateCase(eight,late,need);return [c.used.length,c.seen,c.outcome]}
assert.deepEqual(result(0),[4,1062,'same'])
assert.deepEqual(result(15),[3,982,'same'])
assert.deepEqual(result(30),[2,848,'changed'])
assert.deepEqual(result(45),[1,null,'held'])
assert.deepEqual(result(null),[0,null,'held'])
assert.deepEqual(result(30,3),[2,null,'held'])
assert.deepEqual(result(15,3),[3,982,'same'])

// A gap in the record is not a low reading, and the threshold itself counts as high.
assert.equal(lateCase([699,null,1250,1302],0).outcome,'unrecorded')
assert.equal(lateCase([950,950,950,950],30).boost,true)
assert.equal(lateCase([],0).outcome,'unrecorded')

// The hour-by-hour replay uses exact timestamps. Both must agree wherever the replay assumes a fault.
global.decide=require('./model').decide
const compare=require('./replay').compareDelivery(points)
for(const hour of [8,9]){
 const values=points.slice(hour*4,hour*4+4).map(p=>p[1])
 for(const [late,key] of [[0,'full'],[30,'delay'],[null,'missing']]){
  assert.equal(lateCase(values,late).seen,compare[hour][key].mean,`${hour} ${key}`)
 }
}

// Every recorded day, 24 hours each.
const tally=(late,need)=>{const {same,changed,held,unrecorded,hours}=lateWeek(week,late,need);return [same,changed,held,unrecorded,hours]}
assert.deepEqual(tally(0,2),[168,0,0,0,168])
assert.deepEqual(tally(15,2),[168,0,0,0,168])
assert.deepEqual(tally(30,2),[167,1,0,0,168])
assert.deepEqual(tally(30,3),[0,0,168,0,168])
assert.deepEqual(tally(45,2),[0,0,168,0,168])
assert.deepEqual(lateWeek(week,30).list.map(x=>[x.day,x.hour,x.whole,x.seen]),[['2025-03-22',8,1062,848]])
const holed=structuredClone(week);holed['2025-03-22'][0][34]=null
assert.deepEqual([lateWeek(holed,30).changed,lateWeek(holed,30).unrecorded],[0,1])
console.log('Late, missing and unrecorded readings over seven days OK')
