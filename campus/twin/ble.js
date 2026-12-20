/* Aetherion BLE receiver adapter 1.0. MIT. Source: building-gym/lighting/ble.js */
'use strict'
const FixtureBLE=(()=>{
 const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max
 // Fixed inventory supplied by the site, independent of the reports received.
 function snapshot(zone,ids,now,reports,people){
  if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length||
     !ids.every(x=>typeof x==='string'&&x.length>0)||typeof zone!=='string'||!zone||
     !integer(now,0,Number.MAX_SAFE_INTEGER)||!Array.isArray(reports)||
     !(people===null||integer(people,0,100000)))throw Error('Invalid receiver inventory or clock')
  const latest=new Map(),allowed=new Set(ids)
  let rejected=0
  for(const row of reports){
   if(!row||row.zone!==zone||!allowed.has(row.receiver)||!integer(row.at,0,now)||
     !integer(row.devices,0,10000)||(row.devices===0?row.dbm!==null:!integer(row.dbm,-127,-1))){
    rejected++;continue
   }
   const old=latest.get(row.receiver)
   if(!old||old.at<row.at)latest.set(row.receiver,{at:row.at,devices:row.devices,dbm:row.dbm})
   else if(row.at===old.at&&(row.devices!==old.devices||row.dbm!==old.dbm))old.conflict=true
  }
  const nodes=ids.map(receiver=>{
   const r=latest.get(receiver)
   const state=!r?'missing':r.conflict?'conflict':now-r.at>30?'stale':r.devices?'heard':'quiet'
   return {receiver,state,age:r?now-r.at:null,dbm:state==='heard'?r.dbm:null,devices:state==='heard'?r.devices:state==='quiet'?0:null}
  })
  const online=nodes.filter(n=>n.devices!==null).length
  const heard=nodes.filter(n=>n.state==='heard').length
  const status=people===null?'unknown':people>0?'occupied':heard?'review':online<ids.length?'unknown':'clear'
  return {zone,nodes,online,heard,rejected,status,people,hold:status==='review'||status==='unknown',allowVacancy:status==='clear'}
 }
 function simulate(zone,ids,people,devices,mode='normal'){
  return snapshot(zone,ids,60,ids.map((receiver,i)=>{
   const n=mode==='left'?1:devices
   return {zone,receiver,at:mode==='offline'||(mode==='stale'&&i===0)?12:60,
    devices:n,dbm:n?-48-i%20:null}
  }),people)
 }
 const text={unknown:'판단 보류',occupied:'재실',review:'신호 상충',clear:'공실 신호 일치'}
 return {snapshot,simulate,text}
})()
if(typeof module!=='undefined')module.exports=FixtureBLE
