'use strict'
const assert=require('node:assert/strict'), test=require('node:test')
const measured=require('./measured'),evenings=require('./measured-evenings'),day=require('./measured-day')
const H=3600
test('The first comparison interval is identical to the original day',()=>{
 assert.deepEqual(evenings['2017-12-23'],day.filter(([a,b])=>a<21*H&&b>16*H).map(([a,b,p,c])=>[Math.max(a,16*H),Math.min(b,21*H),p,c]))
 assert.throws(()=>measured.evening(evenings['2017-12-23'].slice(1),{length:30,wait:10,rule:2}))
})
for(const [date,rows] of Object.entries(evenings))test(date+' · matched hours, recorded occupancy and outages',()=>{
 for(const length of [30,60])for(const wait of [5,10,25])for(const rule of [0,1,2])for(const outage of [null,9*H,17*H]){
  const r=measured.evening(rows,{length,wait,rule,outage})
  assert.equal(r.bookings,300/length)
  assert.ok(r.unknown>0)
  assert.ok(r.wrong<=r.released&&r.released<=r.bookings)
  assert.ok(r.back>=0&&r.back<=5*H-r.occupied-r.unknown)
  if(!rule)assert.equal(r.back+r.wrong+r.released,0)
  if(date==='2017-12-25')assert.equal(r.occupied+r.wrong,0)
  if(outage===9*H)assert.deepEqual(r,measured.evening(rows,{length,wait,rule}))
 }
})
test('Only a tradeoff that has no worse result on any date is shown',()=>{
 const dates=Object.values(evenings),settings={wait:10,length:30,rule:2}
 const {now,next}=measured.compareWait(dates,settings)
 assert.deepEqual(now.days.map(r=>r.wrong),[0,0,2])
 assert.equal(next.wait,19)
 assert.equal(next.wrong,1)
 assert.ok(next.back<now.back)
 for(const wait of [5,10,15,20,25])for(const length of [30,60])for(const rule of [0,1,2]){
  const {now,next}=measured.compareWait(dates,{wait,length,rule})
  if(next){
   assert.ok(next.wait>wait&&next.wait<=25&&next.wrong<now.wrong)
   next.days.forEach((r,i)=>assert.ok(r.wrong<=now.days[i].wrong))
  }
  if(!rule||wait===25)assert.equal(next,null)
 }
})
