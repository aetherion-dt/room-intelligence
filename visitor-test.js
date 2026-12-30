const assert=require('node:assert/strict')
const {newDay,reserve,advance,changeBooking,diagnosis,directions}=require('./visitor-state')
const s=newDay()
assert.equal(reserve(s,0,540,30,3,'화상'),'A실 09:00 예약 완료')
assert.equal(reserve(s,0,540,30,3,''),'예약 중복')
// Room D is empty at 09:05. Only the person who already holds Room A cannot take it.
assert.equal(reserve(s,3,545,30,3,''),'내 예약과 겹침')
assert.equal(reserve(s,2,545,30,3,''),'예약 중복')
assert.equal(reserve(s,3,570,30,5,''),'조건 불일치')
const mine=s.bookings.at(-1)
changeBooking(s,mine,'체크인')
assert.match(diagnosis(s,0),/불일치/)
changeBooking(s,mine,'15분 연장')
assert.equal(mine.end,585)
assert.match(changeBooking(s,mine,'15분 연장'),/충돌/)
assert.equal(mine.end,585)
advance(s,10)
assert.equal(diagnosis(s,1),'노쇼 확인 필요')
for(const r of [0,2,4])assert.equal(changeBooking(s,s.bookings.find(b=>b.room===r&&b.start===540),'확인 해제'),'해제 조건 미충족')
changeBooking(s,s.bookings[1],'확인 해제')
assert.equal(diagnosis(s,1),'예약 없음')
changeBooking(s,mine,'퇴실')
reserve(s,0,550,15,2,'')
changeBooking(s,s.bookings.at(-1),'취소')
assert.equal(s.bookings.at(-1).status,'취소')
assert.equal(directions(0,0,3).door.meters,17)
assert.equal(directions(0,1,3).door.meters,73)
assert.equal(directions(0,2,3).paths.length,3)
assert.equal(directions(0,2,5).paths.length,0)
for(let r=1;r<6;r++)assert.ok(directions(r,2,3).door)
console.log('Passed booking, occupancy, release and route checks')
const locked=newDay()
locked.closed=2
assert.equal(reserve(locked,0,540,30,3,''),'입구 차단')
assert.equal(locked.bookings.length,4)
locked.closed=0
assert.match(reserve(locked,0,540,30,3,''),/예약 완료/)

const {freeWindows,alternatives}=require('./visitor-state')
const day=newDay()
const query={start:585,duration:30,n:3,gear:'화상'}
assert.deepEqual(freeWindows(day,0),[[540,585],[615,1080]])
assert.deepEqual(alternatives(day,0,query),[615,555])
assert.deepEqual(alternatives(day,0,{...query,n:5}),[])
reserve(day,3,615,30,3,'')
assert.equal(reserve(day,0,615,30,3,'화상'),'내 예약과 겹침')
assert.deepEqual(alternatives(day,0,query),[555,645])
changeBooking(day,day.bookings.at(-1),'취소')
assert.deepEqual(alternatives(day,0,query),[615,555])
day.closed=2
assert.deepEqual(freeWindows(day,0),[])
assert.deepEqual(alternatives(day,0,query),[])
day.closed=0
advance(day,10)
changeBooking(day,day.bookings[1],'확인 해제')
assert.deepEqual(freeWindows(day,1),[[550,1080]])
advance(day,530)
assert.deepEqual(freeWindows(day,0),[])
console.log('Passed vacancy, suggestion and stale booking checks')

const {operations,undoCancel,moveBooking,inspectRoom}=require('./visitor-state')
const trip=newDay()
reserve(trip,0,540,30,3,'')
const visit=trip.bookings.at(-1)
// A booking may overlap itself while it moves, but never another one.
assert.match(moveBooking(trip,visit,0,555),/09:15 변경 완료/)
assert.deepEqual([visit.room,visit.start,visit.end],[0,555,585])
assert.equal(moveBooking(trip,visit,0,570),'예약 중복')
assert.equal(moveBooking(trip,visit,1,555),'예약 중복')
assert.match(moveBooking(trip,visit,3,600),/D실 10:00 변경 완료/)
visit.people=6
assert.equal(moveBooking(trip,visit,0,620),'조건 불일치')
assert.deepEqual([visit.room,visit.start],[3,600])
changeBooking(trip,visit,'취소')
assert.match(moveBooking(trip,visit,3,630),/변경할 수 없습니다/)
visit.people=3
assert.match(undoCancel(trip,visit),/복원/)
assert.equal(visit.status,'예약')

// The person at the door settles an unknown reading either way.
const round=newDay()
advance(round,10)
const held=round.bookings.find(b=>b.room===4)
assert.equal(diagnosis(round,4),'센서 미상 · 현장 확인')
assert.equal(changeBooking(round,held,'확인 해제'),'해제 조건 미충족')
assert.match(inspectRoom(round,4,false),/비어 있음/)
assert.equal(diagnosis(round,4),'노쇼 확인 필요')
changeBooking(round,held,'확인 해제')
assert.equal(operations(round).releases,1)
const late=round.bookings.find(b=>b.room===2)
assert.equal(diagnosis(round,2),'재실 · 체크인 누락')
changeBooking(round,late,'현장 체크인')
assert.equal(diagnosis(round,2),'정상 이용')
assert.equal(changeBooking(round,round.bookings[1],'현장 체크인'),'현재 상태에서 변경할 수 없습니다')
console.log('Passed booking changes and on-site checks')

// One booking never makes the other rooms look taken, and a move respects the equipment the party asked for.
{
 const {availability}=require('./visitor-state')
 const own=newDay()
 assert.match(reserve(own,2,600,30,7,'화상'),/예약 완료/)
 assert.equal(own.bookings.at(-1).gear,'화상')
 assert.equal(availability(own,2,600,30,7,'화상'),'예약 중복')
 assert.equal(availability(own,5,600,30,7,'화상'),'내 예약과 겹침')
 assert.equal(availability(own,5,630,30,7,'화상'),'')
 const video=newDay()
 reserve(video,0,630,30,4,'화상')
 const call=video.bookings.at(-1)
 assert.equal(moveBooking(video,call,1,630),'조건 불일치')
 assert.deepEqual([call.room,call.start],[0,630])
 assert.match(moveBooking(video,call,4,630),/변경 완료/)
 // A saved day comes back whole, including what the desk asked for.
 video.requested.push(4)
 assert.deepEqual(JSON.parse(JSON.stringify(video)),video)
}
console.log('Passed own booking and equipment checks')

{
 const {roomImpact}=require('./visitor-state')
 const day=newDay()
 assert.deepEqual(roomImpact(day,3,30,3),{meters:16,personMinutes:2/3,spareSeatMinutes:30})
 assert.deepEqual(roomImpact(day,5,30,3),{meters:56,personMinutes:7/3,spareSeatMinutes:210})
 assert.equal(roomImpact({...day,closed:1},0,30,3).meters,73)
 assert.deepEqual(roomImpact({...day,closed:2},0,30,3),{meters:null,personMinutes:null,spareSeatMinutes:30})
 assert.match(reserve(day,5,540,30,3,''),/예약 완료/)
 const booking=day.bookings.find(x=>x.mine)
 assert.equal(moveBooking(day,booking,1,540),'예약 중복')
 assert.equal(booking.room,5)
 assert.match(moveBooking(day,booking,3,540),/변경 완료/)
 assert.equal(booking.room,3)
}

{
 const {handoff}=require('./visitor-state')
 const day=newDay(),b=day.bookings[1]
 advance(day,9)
 assert.equal(handoff(day,b).eligible,false)
 advance(day,1)
 assert.deepEqual(handoff(day,b),{eligible:true,conflict:false,left:50,wait:50,other:0,fits:true})
 for(const signal of [undefined,'미상','재실']){
  day.signals[1]=signal
  assert.equal(changeBooking(day,b,'확인 해제'),'해제 조건 미충족')
 }
 day.signals[1]='비어 있음'
 day.requested.push(1)
 assert.equal(handoff(day,b).eligible,false)
 day.requested.pop()
 day.bookings.push({...b,start:599,end:640})
 assert.equal(changeBooking(day,b,'확인 해제'),'해제 조건 미충족')
 day.bookings.at(-1).start=600
 assert.equal(handoff(day,b).wait,90)
 assert.equal(handoff(day,b).eligible,true)
 day.bookings.pop()
 b.end=1080
 assert.equal(handoff(day,b).wait,null)
 b.end=579
 assert.equal(handoff(day,b).fits,false)
 b.mine=true
 changeBooking(day,b,'체크인')
 assert.equal(handoff(day,b).eligible,false)
 console.log('Team wait and release guards passed')
}
