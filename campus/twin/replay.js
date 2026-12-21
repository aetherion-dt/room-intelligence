'use strict'
class ArchiveError extends Error {}
function hourlyReadings(points){
 if(!Array.isArray(points)||points.length!==96)throw new ArchiveError('하루 관측 96건 필요')
 return Array.from({length:24},(_,hour)=>{
  const group=points.slice(hour*4,hour*4+4)
  const stamp='2025-03-22T'+String(hour).padStart(2,'0')
  for(let slot=0;slot<4;slot++){
   const row=group[slot]
   const error=new ArchiveError(stamp.slice(11)+':'+String(slot*15).padStart(2,'0')+' 구간 관측 오류')
   if(!Array.isArray(row)||row.length!==2)throw error
   const [time,value]=row
   if(typeof time!=='string'||time.length!==19||!time.startsWith(stamp+':')||
      !/^[0-5][0-9]:[0-5][0-9]$/.test(time.slice(14))||
      Math.floor(Number(time.slice(14,16))/15)!==slot||
      !Number.isFinite(value)||value<=0)throw error
  }
  const mean=group.reduce((total,row)=>total+row[1],0)/4
  return {mean,first:group[0][0].slice(11),last:group[3][0].slice(11),
   boost:decide({co2:mean,people:0}).vent==='환기 강화'}
 })
}
// Compare as-of decisions at the next hour boundary, never using late data.
function deliveryRows(points,h,key){
 const affected=h>=8&&h<10
 return points.slice(h*4,h*4+4).map(([time,ppm])=>{
  const observed=time.slice(11)
  const missed=affected&&key==='missing'
  const delay=affected&&key==='delay'?30:0
  const minutes=h*60+Number(time.slice(14,16))+delay
  const arrival=missed?null:String(Math.floor(minutes/60)).padStart(2,'0')+':'+
   String(minutes%60).padStart(2,'0')+observed.slice(5)
  return {observed,ppm,arrival,included:!missed&&minutes<(h+1)*60}
 })
}
function compareDelivery(points){
 const baseline=hourlyReadings(points)
 return baseline.map((row,h)=>{
  function decision(received){
   const count=received.length
   const mean=count>=2?received.reduce((sum,x)=>sum+x,0)/count:null
   const status=mean===null?'보류':decide({co2:mean,people:0}).vent
   return {count,mean,status,excess:received.filter(ppm=>ppm>950).length*15}
  }
  return Object.fromEntries(['full','missing','delay'].map(key=>{
   const values=deliveryRows(points,h,key).filter(x=>x.included).map(x=>x.ppm)
   return [key,decision(values)]
  }))
 })
}
function totals(series,key,hour){
 let previous=null,switches=0,excess=0,unknown=0,boosts=0
 for(const row of series.slice(0,hour+1)){
  const sample=row[key]
  excess+=sample.excess
  unknown+=(4-sample.count)*15
  if(sample.status==='보류')continue
  if(previous!==null&&previous!==sample.status)switches++
  previous=sample.status
  if(previous==='환기 강화')boosts++
 }
 return {switches,excess,unknown,boosts}
}
function recoveryGuide(series,key,hour){
 const now=totals(series,key,hour)
 const prev=hour?totals(series,key,hour-1):{switches:0,excess:0}
 const sample=series[hour][key]
 const change=now.switches-prev.switches
 const added=now.excess-prev.excess
 const delta=hour?('전환 +'+change+'회 · 초과 추정 +'+added+'분'):'첫 시간 · 비교 기준'
 const note=sample.count<4?'미수신 '+(4-sample.count)*15+'분은 초과 여부를 알 수 없습니다.':
  added&&!change?'기준을 넘는 관측이 이어져도 상태가 같으면 전환은 늘지 않습니다.':
  change?'직전 유효 판단에서 '+sample.status+' 상태로 바뀌었습니다.':'관측값과 환기 판단을 따로 비교하세요.'
 return {delta,note}
}
let archiveTimer
function pauseArchive(){
 clearInterval(archiveTimer)
 archiveTimer=null
 document.getElementById('run').textContent='재생'
}
if(typeof module!=='undefined')module.exports=Object.assign(hourlyReadings,{compareDelivery,totals,recoveryGuide,deliveryRows})
else {
 const byId=id=>document.getElementById(id)
 const seek=byId('seek'),motion=matchMedia('(prefers-reduced-motion: reduce)')
 try{
  const data=hourlyReadings(archivedCO2)
  const comparison=compareDelivery(archivedCO2)
  byId('reader').hidden=false
  function update(){
   const i=Number(seek.value),row=data[i]
   byId('hour').textContent=String(i).padStart(2,'0')+':00–'+String(i).padStart(2,'0')+':59'
   seek.setAttribute('aria-valuetext',i+'시 '+row.mean+' ppm')
   byId('action').textContent=row.boost?'모의 환기 강화':'모의 대기'
   byId('mean').textContent=row.mean.toFixed(1)
   const diff=i?row.mean-data[i-1].mean:0
   byId('delta').textContent=i?(diff>0?'+':'')+diff.toFixed(1):'—'
   byId('hours').textContent=data.slice(0,i+1).filter(r=>r.boost).length+'시간'
   byId('samples').textContent=row.first+'–'+row.last+' · 4개 관측값 평균'
   for(const key of ['full','missing','delay']){
    const {count,mean,status}=comparison[i][key]
    const stats=totals(comparison,key,i)
    const tr=byId(key+'Row')
    tr.classList.toggle('different',status!==comparison[i].full.status)
    tr.cells[1].textContent=count+'/4'
    tr.cells[2].textContent=mean===null?'—':mean.toFixed(1)
    tr.cells[3].textContent=status==='환기 강화'?'강화':status
    tr.cells[4].textContent=stats.boosts+'시간'
    const cells=byId(key+'Stats').cells
    cells[1].textContent=stats.switches+'회'
    cells[2].textContent=stats.excess+'분'
    cells[3].textContent=stats.unknown+'분'
   }
   byId('through').textContent=i+'시대까지 누적'
   for(const btn of byId('windows').children)btn.setAttribute('aria-pressed',Number(btn.dataset.hour)===i)
   const key=byId('case').value
   const rows=deliveryRows(archivedCO2,i,key)
   byId('evidence').innerHTML=rows.map(r=>
    `<tr><td>${r.observed}</td><td>${r.ppm}</td><td>${r.arrival??'—'}</td><td>${r.included?'포함':r.arrival?'마감 후':'누락'}</td></tr>`
   ).join('')
   const picked=rows.filter(r=>r.included)
   byId('formula').textContent=picked.length>=2?
    '('+picked.map(r=>r.ppm).join(' + ')+') ÷ '+picked.length+' = '+comparison[i][key].mean+' ppm':
    '마감 전 '+picked.length+'건 · 2건 미만으로 판단 보류'
   const {delta,note}=recoveryGuide(comparison,key,i)
   byId('change').textContent=delta+' · '+note
   byId('choice').textContent=i<8?'08시부터 수신 조건이 달라집니다.':i<10?
    '초과 추정이 짧아도 공기가 개선됐다고 볼 수 없습니다. 10시 복구와 비교하세요.':
    '강화 시점은 원본 08시, 지연 09시, 누락 10시입니다. 하루 전환은 모두 2회입니다. 전환을 줄이려는 경우에도 첫 강화가 늦어지는지 함께 확인하세요. 환기 효과는 추정하지 않습니다.'
   byId('impact').textContent=i===8||i===9?'가정 적용 중 · '+comparison[i].full.status+' → 누락 시 보류 / 지연 시 '+comparison[i].delay.status:i>=10?'10시 수신 복구 · 이전 미수신 구간은 유지':'가정 적용 전 · 현재 판단 동일'
   byId('trace').innerHTML=data.map((d,h)=>{
    const height=d.mean/25
    return `<rect x="${h*13+1}" y="${84-height}" width="10" height="${height}" rx="1" fill="${h===i?'#006954':h<i?'#79b8b0':'#cedbe4'}"/>`
   }).join('')+'<path stroke="#ae401f" stroke-dasharray="4 3" d="M0 46H312"/>'+
    [0,6,12,18,23].map(h=>`<text x="${h*13}" y="99" font-size="11">${String(h).padStart(2,'0')}</text>`).join('')
  }
  function preference(){
   pauseArchive()
   byId('run').hidden=motion.matches
   byId('recordState').textContent='2025-03-22 · 실측 저장본 · 96개 구간 확인 · 실시간 아님'+(motion.matches?' · 수동 탐색':'')
  }
  function tick(){
   seek.value=(Number(seek.value)+1)%24
   update()
   if(seek.value==='23')pauseArchive()
  }
  byId('run').onclick=()=>{
   if(archiveTimer||motion.matches)return pauseArchive()
   byId('run').textContent='정지'
   archiveTimer=setInterval(tick,1500)
   tick()
  }
  for(const btn of byId('windows').children){
   btn.onclick=()=>{pauseArchive();seek.value=btn.dataset.hour;update()}
  }
  byId('audit').ontoggle=()=>{if(byId('audit').open)pauseArchive()}
  byId('case').onchange=()=>{pauseArchive();update()}
  seek.oninput=()=>{pauseArchive();update()}
  byId('next').onclick=()=>{pauseArchive();tick()}
  motion.addEventListener('change',preference)
  document.addEventListener('visibilitychange',pauseArchive)
  preference()
  update()
 }catch(error){
  byId('reader').hidden=true
  byId('recordState').textContent=error instanceof ArchiveError?error.message+' · 저장본 판단 보류':'저장본 불러오기 실패 · 실시간 연결 없음 · 측정 판단 보류'
 }
}
