'use strict'
// A one-hour simulated reservation. Missing observations never count as absence.
function decide({elapsed,emptyMinutes,people,doorClear,checked,ble,co2,daylight}){
 const unknown=people==null||doorClear==null
 const conflict=people===0&&(!doorClear||ble>0||checked)
 const occupied=people>0
 const candidate=!unknown&&!occupied&&!conflict&&elapsed>=10&&emptyMinutes>=10
 const status=occupied?'사용 중':unknown?'신호 누락':conflict?'현장 확인':candidate?'미사용 의심':'입실 대기'
 const light=unknown||conflict?null:occupied?Math.max(25,90-daylight):candidate?10:45
 return {status,candidate,light,vent:co2==null?'측정 확인':co2>=950?'환기 강화':occupied?'일반 환기':'대기'}
}
// Same weekday history, oldest first. Hold the last day out for scoring.
function forecast(history){
 const predict=rows=>rows[0].map((_,h)=>Math.round(rows.reduce((s,r,i)=>s+r[h]*(i+1),0)/(rows.length*(rows.length+1)/2)))
 const test=predict(history.slice(0,-1)),last=history.at(-1)
 const mae=test.reduce((s,v,h)=>s+Math.abs(v-last[h]),0)/test.length
 return {next:predict(history),mae}
}
function historyFor(day){
 return Array.from({length:5},(_,w)=>[4,8,9,3,6,10,9,7,4].map((n,h)=>Math.min(12,Math.max(0,n+[0,1,1,0,-2][day]+((w*31+h*13+day*7+w*h)%5)-2))))
}
// Minute after which the simulated sensor stops reporting.
const LOST_AT=5
function sample(mode,t,area,devices,base){
 const missing=mode==='loss'&&t>=LOST_AT
 const people=missing?null:mode==='empty'||mode==='ble'?0:mode==='crowd'?9:4
 const co2=missing?null:Math.round(base+90+(people||0)*6*t*40/area)
 const ble=mode==='ble'?devices:mode==='empty'?0:devices
 return {elapsed:t,emptyMinutes:people===0?t:0,people,doorClear:missing?null:!people,checked:mode==='meeting',ble,co2,daylight:28}
}
function readCounts(text){
 const rows=text.trim().split(/\r?\n/)
 if(rows.length!==6||rows.shift()!=='09,10,11,12,13,14,15,16,17')throw Error('예시와 같은 머리글과 5행을 사용하세요.')
 return rows.map(line=>{
  const cells=line.split(',')
  if(cells.length!==9||cells.some(v=>!/^(?:[0-9]|1[0-2])$/.test(v)))throw Error('각 행에는 0~12 범위의 정수 9개만 입력하세요.')
  return cells.map(Number)
 })
}
if(typeof module!=='undefined')module.exports={readCounts,decide,forecast,historyFor,sample,LOST_AT}
