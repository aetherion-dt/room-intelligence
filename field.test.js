'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const {bins,evaluate,decide,selectWait}=require('./field-bookings')
const records=()=>Array.from({length:6},(_,i)=>({date:'2023-11-01',room:'D',minute:480+i*5,label:0,scores:{active:0,building:0.1}}))
const score=(r,policy='arrival')=>evaluate(bins(r,5,30),5,{model:'building',policy}).totals

test('one check per booking protects an early arrival from a subsequent quiet spell',()=>{
 const v=[1,0,0,0,0,0]
 assert.equal(decide(v,5,10,'arrival'),null)
 assert.equal(decide(v,5,10,'rolling'),15*60)
 assert.equal(decide([0,0],5,10,'arrival'),null)
 assert.equal(decide([0,0,1],5,10,'arrival'),600)
 assert.equal(decide([0,null,0,0,0,0],5,10,'arrival'),null)
 assert.equal(decide([0,null,0,0,0,0],5,10,'rolling'),1200)
})
test('never concatenate different rooms or dates, fill missing bins, or infer a camera label',()=>{
 for(const field of ['room','date','minute']){
  const rows=records(); rows[0][field]=field==='minute'?485:'other'
  assert.equal(score(rows).observed,0)
 }
 const rows=records();rows[5].label=null
 assert.equal(score(rows).unlabelled,1)
 assert.equal(score(rows).released,0)
})
test('future observations may change the outcome but not the original decision',()=>{
 const rows=records()
 assert.equal(score(rows).minutes,20)
 rows[5].label=1;rows[5].scores.building=1
 assert.equal(score(rows).later,1)
 assert.equal(score(rows).minutes,0)
 rows[2].label=1
 assert.equal(score(rows).inside,1)
 assert.equal(score(rows).wrong,1)
 rows[1].scores.active=1
 assert.equal(score(rows,'guard').released,0)
 rows[1].scores.active=null
 assert.equal(score(rows,'guard').released,0)
 delete rows[1].scores.active
 assert.equal(score(rows,'guard').released,0)
})
test('a delay is selected on the development partition or left unset',()=>{
 const row={model:'active',policy:'arrival',length:30,wait:15,totals:{released:100,wrong:4,minutes:500}}
 const dev={name:'validation',results:[row,{...row,wait:5,totals:{released:200,wrong:20,minutes:1000}}]}
 assert.equal(selectWait(dev,30,0.05),15)
 assert.equal(selectWait(dev,60,0.05),null)
 assert.throws(()=>selectWait({...dev,name:'Aalborg'},30,0.05))
})
test('compiled booking outcomes reconcile under every duration, room and policy',()=>{
 const data=vm.runInNewContext(fs.readFileSync(__dirname+'/booking-data.js','utf8')+'\nfieldBookings')
 for(const rows of Object.values(data))for(const [k,[n,,,gaps,released,wrong,inside,later,minutes,example]] of Object.entries(rows)){
  assert.equal(wrong,inside+later)
  assert.ok(gaps<=n&&released<=n&&wrong<=released)
  assert.ok(minutes<=(released-wrong)*Number(k.split('/')[2]))
  assert.equal(Boolean(example),wrong>0)
 }
 assert.equal(data.Aalborg['active/arrival/30/15'][5],51)
 assert.equal(data.Aalborg['active/arrival/30/10'][5],93)
 assert.equal(data.Belgium['fusion/arrival/30/10'][5],7)
})

const {eligible,plan}=require('./monthly-review')
test('dropping a single high-volume date can disqualify a fragile wait',()=>{
 const day={released:4,wrong:0}
 assert.equal(eligible(Array(9).fill({released:20,wrong:0})),false)
 assert.equal(eligible(Array(10).fill(day)),true)
 assert.equal(eligible([{released:4,wrong:2},...Array(9).fill(day)]),false)
})
test('future, same-month, old and other-room information cannot set a wait',()=>{
 const history=(month,room='D')=>Array.from({length:10},(_,i)=>Array.from({length:4},(_,slot)=>
  bins(records().map(r=>({...r,minute:r.minute+slot*30,date:'2023-'+month+'-'+String(i+1).padStart(2,'0'),room})),5,30)[0])).flat()
 const unrelated=[...history('07'),...history('09','B'),...history('10'),...history('11')]
 assert.equal(plan(unrelated,'D','2023-10'),null)
 assert.equal(plan([...unrelated,...history('08')],'D','2023-10'),5)
})
test('report manual review separately and keep rooms with no scored releases',()=>{
 const m=vm.runInNewContext(fs.readFileSync(__dirname+'/booking-data.js','utf8')+'\npriorMonths')
 assert.equal(m[30].Aalborg.wrong,38)
 assert.equal(m[30].Aalborg.manual,603)
 assert.equal(m[60].F.observed,m[60].F.manual)
 assert.equal(m[60].F.released,0)
})
