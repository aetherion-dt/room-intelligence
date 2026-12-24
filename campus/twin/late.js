'use strict'
// Recorded CO₂ readings against an assumed delay. Every hour is decided on the hour from what has arrived by then.
const LIMIT=950,DELAYS=[0,15,30,45,null]
// values: four readings taken 0, 15, 30 and 45 minutes into the hour. late: minutes, or null when nothing arrives.
function lateCase(values,late,need=2){
 const mean=list=>list.reduce((sum,v)=>sum+v,0)/list.length
 const whole=values.length===4&&values.every(Number.isFinite)?mean(values):null
 const used=late===null?[]:values.filter((v,i)=>Number.isFinite(v)&&i*15+late<60)
 const seen=used.length>=need?mean(used):null
 const outcome=whole===null?'unrecorded':seen===null?'held':(seen>=LIMIT)===(whole>=LIMIT)?'same':'changed'
 return {whole,used,seen,outcome,planned:whole===null?null:whole>=LIMIT,boost:seen===null?null:seen>=LIMIT}
}
// The same delay in every hour of the recorded days.
function lateWeek(week,late,need=2){
 const count={same:0,changed:0,held:0,unrecorded:0},changed=[]
 for(const [day,[co2]] of Object.entries(week))for(let hour=0;hour<24;hour++){
  const one=lateCase(co2.slice(hour*4,hour*4+4),late,need)
  count[one.outcome]++
  if(one.outcome==='changed')changed.push({day,hour,...one})
 }
 return {...count,hours:count.same+count.changed+count.held+count.unrecorded,list:changed}
}
if(typeof module!=='undefined')module.exports={lateCase,lateWeek,LIMIT,DELAYS}
