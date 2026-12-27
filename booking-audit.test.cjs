const assert=require('node:assert/strict')
const {shares,rooms,compare}=require('./booking-audit')
for(const k of Object.keys(rooms))assert.equal(shares(k).reduce((a,b)=>a+b),100)
assert.deepEqual(shares('all'),[30.375,9.375,19.375,40.875])
assert.equal(shares('S2')[1]/(shares('S2')[0]+shares('S2')[1]),0.35)
const bookings=`room,start,end
R2,2025-05-01T09:00+09:00,2025-05-01T10:00+09:00
R1,2025-05-01T09:00+09:00,2025-05-01T10:00+09:00
R1,2025-05-01T10:00+09:00,2025-05-01T11:00+09:00
R1,2025-05-01T11:00+09:00,2025-05-01T12:00+09:00`
const visits=`room,entered,exited
R1,2025-05-01T01:15Z,2025-05-01T01:35Z
R1,2025-05-01T01:25Z,2025-05-01T01:50Z
R1,2025-04-30T23:55Z,2025-05-01T00:20Z
R1,2025-05-01T02:18Z,2025-05-01T03:40Z
R2,2025-05-01T01:00Z,2025-05-01T01:01Z`
assert.deepEqual(compare(bookings,visits,15),{total:4,present:1,within:1,late:1,unknown:1,overlapMinutes:97})
assert.equal(compare(bookings,visits,20).late,0)
for(const v of [visits.replace('Z',''),visits.replace('05-01','02-30'),visits.replace('R1','<b>'),visits.replaceAll('R1','R3').replace('R2','R3'),visits.replace('01:35','01:15')])assert.throws(()=>compare(bookings,v,10))
assert.throws(()=>compare(bookings.replace('11:00','11:01'),visits,15),/overlap/)
