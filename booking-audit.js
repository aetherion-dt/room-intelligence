'use strict'
// Rounded shares of available time from Azizi et al. (2020), Fig. 5.
// Booked with/without detected occupancy, then unbooked with/without it.
const bookingAudit=(()=>{
 const rooms={S1:[21,5,15,59],S2:[52,28,6,14],S3:[33,7,21,39],M1:[26,12,23,39],
  M2:[23,6,24,47],M3:[22,6,16,56],L1:[32,7,22,39],L2:[34,4,28,34]}
 function shares(room){
  if(room==='all')return rooms.S1.map((_,i)=>Object.values(rooms).reduce((v,r)=>v+r[i],0)/8)
  if(!Object.hasOwn(rooms,room))throw RangeError('room')
  return rooms[room].slice()
 }
 function stamp(s){
  const match=/^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/.exec(s)
  const n=Date.parse(s)
  if(!match||!Number.isFinite(n)||+match[1]<1000||+match[3]>new Date(Date.UTC(+match[1],+match[2],0)).getUTCDate())throw Error('time')
  return n
 }
 function read(text,bookings){
  if(text.length>2000000)throw Error('size')
  const lines=text.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/)
  if(lines.shift()!==(bookings?'room,start,end':'room,entered,exited')||!lines.length)throw Error('header')
  const map=new Map()
  for(const line of lines){
   const cols=line.split(','),room=cols[0]
   if(cols.length!==3||!/^R[0-9]{1,6}$/.test(room))throw Error('room')
   const start=stamp(cols[1]),end=stamp(cols[2])
   if(start>=end)throw Error('time')
   if(!map.has(room))map.set(room,[])
   map.get(room).push({start,end})
  }
  for(const rows of map.values()){
   rows.sort((a,b)=>a.start-b.start)
   if(bookings&&rows.some((r,i)=>i&&rows[i-1].end>r.start))throw Error('overlap')
  }
  if(!bookings)for(const [room,rows] of map){
   const merged=[]
   for(const row of rows){
    const last=merged[merged.length-1]
    if(last&&row.start<=last.end)last.end=Math.max(last.end,row.end)
    else merged.push(row)
   }
   map.set(room,merged)
  }
  return map
 }
 function compare(reservations,visits,delay){
  if(![5,10,15,20,30].includes(delay))throw RangeError('delay')
  const slots=read(reservations,true),events=read(visits,false)
  const result={total:0,present:0,within:0,late:0,unknown:0,overlapMinutes:0}
  if(![...slots.keys()].some(k=>events.has(k)))throw Error('site')
  for(const [room,list] of slots){
   const rows=events.get(room)||[]
   let j=0
   for(const {start,end} of list){
    result.total++
    while(j<rows.length&&rows[j].end<=start)j++
    const first=rows[j]
    if(!first||first.start>=end){result.unknown++;continue}
    const check=start+delay*60000
    if(first.start<=start)result.present++
    else if(first.start<=check)result.within++
    else result.late++
    // Intersect half-open intervals. Count simultaneous visits just once.
    let until=start
    for(let i=j;i<rows.length&&rows[i].start<end;i++){
     const right=Math.min(end,rows[i].end)
     result.overlapMinutes+=Math.max(0,right-Math.max(until,rows[i].start))/60000
     until=Math.max(until,right)
    }
   }
  }
  return result
 }
 return {rooms,shares,compare}
})()
if(typeof module!=='undefined')module.exports=bookingAudit
