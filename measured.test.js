const assert=require('node:assert/strict')
const measured=require('./measured'),day=require('./measured-day')
const minutes=s=>+(s/60).toFixed(1)

// The day is complete: every second belongs to one run and silence is unknown on both sides.
assert.ok(day.every((r,i)=>r.length===4&&r[1]>r[0]&&(!i||r[0]===day[i-1][1])&&(r[2]===null)===(r[3]===null)))
const spent=test=>minutes(day.filter(test).reduce((n,[a,b])=>n+Math.max(0,Math.min(b,measured.close)-Math.max(a,measured.open)),0))
assert.deepEqual([spent(r=>r[3]>0),spent(r=>r[3]===0),spent(r=>r[3]===null)],[393.7,307.5,18.8])

// Synthetic runs: someone arrives late, leaves early, or sits there while the sensor is silent.
const H=3600,runs=[[9*H,9*H+900,0,0],[9*H+900,9*H+2400,1,1],[9*H+2400,10*H,0,0],[10*H,11*H,null,2],[11*H,12*H,null,0]]
const judge=(a,b,wait,hold)=>measured.judge(runs,a,b,wait,hold)
const late=judge(9*H,9*H+1800,10,true)
assert.deepEqual([late.kind,late.at,late.after,late.inside],['wrong',9*H+600,9*H+900,false])
assert.equal(judge(9*H,9*H+1800,16,true).kind,'used')
const early=judge(9*H+1800,10*H,10,true)
assert.deepEqual([early.kind,early.at,early.back,early.last],['freed',9*H+3000,600,9*H+2400])
const saved=judge(10*H,11*H,10,true)
assert.deepEqual([saved.kind,saved.mistake,saved.missed],['held',true,0])
const lost=judge(11*H,12*H,10,true)
assert.deepEqual([lost.kind,lost.mistake,lost.missed],['held',false,3000])
const blind=judge(10*H,11*H,10,false)
assert.deepEqual([blind.kind,blind.inside,blind.people],['wrong',true,2])
assert.deepEqual([judge(11*H,12*H,10,false).kind,judge(11*H,12*H,60,false).at],['freed',null])
assert.equal(measured.release([[0,H,0,0]],0,H,0,true),0)

// The recorded day with a hypothetical timetable, 09:00 to 21:00.
const summary=(wait,length,hold,data=day)=>{
 const d=measured.day(data,{wait,length,hold})
 return [d.bookings.length,d.freed,d.wrong.length,minutes(d.back)]
}
assert.deepEqual([5,10,15,20,25].map(w=>summary(w,30,true).slice(1)),[[10,2,206.3],[9,2,158.6],[9,2,113.6],[7,1,59.8],[4,1,20]])
assert.deepEqual([5,10,15,20,25].map(w=>summary(w,60,true).slice(1)),[[5,2,202.9],[4,2,180.2],[4,2,160.2],[4,2,140.2],[3,2,97.4]])
assert.deepEqual(summary(16,30,true).slice(1),[9,1,104.6])
assert.equal(summary(10,30,true)[0],24)
// Silence after a release is reported apart from recovered time.
const usual=measured.day(day,{wait:10,length:30,hold:true})
assert.equal(minutes(usual.blank),3)
assert.equal(minutes(usual.back+usual.blank),minutes(usual.bookings.filter(b=>b.kind==='freed').reduce((n,b)=>n+b.end-b.at,0)))
const cut=measured.judge([[0,900,0,0],[900,1200,null,null],[1200,1800,0,0]],0,1800,5,true)
assert.deepEqual([cut.at,cut.back,cut.blank],[300,1200,300])
const wrong=measured.day(day,{wait:10,length:30,hold:true}).wrong
assert.deepEqual(wrong.map(b=>[b.start/60,b.at/60,b.after,b.inside]),[[690,700,42556,false],[900,910,55606,false]])

// An assumed outage while people sit in the room. Holding avoids the mistakes that treating silence as empty makes.
const silent=measured.outage(day,12*H,13*H)
assert.equal(silent.reduce((n,r)=>n+r[1]-r[0],0),day.reduce((n,r)=>n+r[1]-r[0],0))
assert.deepEqual(measured.outage(day,H,H),day)
const hold=measured.day(silent,{wait:10,length:30,hold:true}),empty=measured.day(silent,{wait:10,length:30,hold:false})
assert.deepEqual(hold.held.filter(b=>b.mistake).map(b=>b.start/H),[12,12.5])
assert.equal(empty.wrong.filter(b=>b.inside).length,2)
assert.equal(empty.wrong.length,hold.wrong.length+2)
assert.ok(hold.bookings.every(b=>b.at===null||b.at>=b.start+600&&b.at<b.end))

// A one-minute silence at 11:45 restarts the wait, so 16 minutes no longer releases the 11:30 booking before its 11:49 arrival.
const points=measured.curve(day,{length:30,hold:true},Array.from({length:21},(_,i)=>i+5))
assert.deepEqual([points.length,measured.safer(points,10).wait,measured.safer(points,25)],[21,16,null])
const kept=measured.judge(day,11.5*H,12*H,16,true)
assert.deepEqual([kept.kind,kept.mistake],['held',true])
// Once the mistakes are as few as possible, the suggestion is the shortest wait that keeps them there.
assert.deepEqual([measured.shorter(points,25).wait,measured.shorter(points,16),measured.shorter(points,15).wait],[16,null,5])
assert.equal(measured.judge(day,11.5*H,12*H,16,false).kind,'wrong')
console.log('measured day OK',summary(10,30,true),points.map(p=>p.wrong).join(''))

// Same recorded person, before the deadline, at release and on signal recovery.
for(const [minute,estimate,timed,safe] of [[9,null,'wait','hold'],[10,null,'released','hold'],[14,null,'released','hold'],[15,1,'released','keep']]){
 assert.deepEqual(measured.noon(day,minute,true),{count:1,estimate,timed,safe})
 assert.deepEqual(measured.noon(day,minute,false),{count:1,estimate:1,timed:'keep',safe:'keep'})
}
// Rewind after recovery. Removing the mask never mutates the source.
assert.equal(measured.noon(day,9,true).timed,'wait')
assert.equal(measured.noon(day,10,false).estimate,1)
console.log('Noon outage, recovery and rewind OK')
