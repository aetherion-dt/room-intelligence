'use strict'
class ArchiveError extends Error {}
function checkArchive(points){
 if(!Array.isArray(points))throw new ArchiveError('관측 목록 형식 오류')
 const slots=Array.from({length:96},()=>[])
 const issues=new Map()
 const label=i=>String(Math.floor(i/4)).padStart(2,'0')+':'+String(i%4*15).padStart(2,'0')
 function flag(reason,where){
  if(!issues.has(reason))issues.set(reason,[])
  issues.get(reason).push(where)
 }
 let previous=-1
 points.forEach((row,i)=>{
  const pos=(i+1)+'행'
  if(!Array.isArray(row)||row.length!==2)return flag('행 형식 오류',pos)
  const [time,value]=row
  if(typeof time!=='string'||time.length!==19||
     !/^2025-03-22T([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time))return flag('날짜·시각 오류',pos)
  const slot=Number(time.slice(11,13))*4+Math.floor(Number(time.slice(14,16))/15)
  slots[slot].push(i+1)
  if(slot<previous)flag('시각 역순',pos+' '+label(slot))
  previous=slot
  if(!Number.isFinite(value)||value<=0)flag('농도 오류',pos+' '+label(slot))
 })
 slots.forEach((rows,i)=>{
  if(!rows.length)flag('누락 구간',label(i))
  if(rows.length>1)flag('중복 구간',label(i)+' ('+rows.slice(0,3).join(', ')+'행)')
 })
 if(points.length!==96)flag('관측 수 불일치',points.length+'건 / 96건')
 if(issues.size){
  const summary=Array.from(issues,([reason,items])=>
   reason+' '+items.slice(0,3).join(' · ')+(items.length>3?' 외 '+(items.length-3)+'건':''))
  throw new ArchiveError(summary.join('\n'))
 }
}
function hourlyReadings(points){
 checkArchive(points)
 return Array.from({length:24},(_,hour)=>{
  const group=points.slice(hour*4,hour*4+4)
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
// Apply one common offset to the received readings, without altering the archive.
function biasReview(series,key,margin){
 if(!Number.isFinite(margin)||margin<0)throw new RangeError('Invalid margin')
 const hours=[],sensitive=[]
 let minBoost=0,maxBoost=0,held=0
 for(const row of series){
  const mean=row[key].mean
  if(mean===null){held++;hours.push(null);continue}
  const low=mean-margin,high=mean+margin
  const lower=decide({co2:low,people:0}).vent
  const upper=decide({co2:high,people:0}).vent
  if(lower==='환기 강화')minBoost++
  if(upper==='환기 강화')maxBoost++
  if(lower!==upper)sensitive.push(hours.length)
  hours.push({low,high,lower,upper})
 }
 return {hours,sensitive,minBoost,maxBoost,held}
}
function decision(received){
 const count=received.length
 const mean=count>=2?received.reduce((sum,x)=>sum+x,0)/count:null
 const status=mean===null?'보류':decide({co2:mean,people:0}).vent
 return {count,mean,status,excess:received.filter(ppm=>ppm>950).length*15}
}
// Retrospective only. Never feed these decisions into the next hour.
function lateReview(rows){
 const values=rows.filter(r=>r.included).map(r=>r.ppm)
 const initial=decision(values)
 const steps=[]
 for(const r of rows.filter(r=>!r.included&&r.arrival).sort((a,b)=>a.arrival.localeCompare(b.arrival))){
  values.push(r.ppm)
  const result=decision(values)
  steps.push({arrival:r.arrival,ppm:r.ppm,mean:result.mean,status:result.status})
 }
 return {steps,firstChange:steps.find(step=>step.status!==initial.status)?.arrival??null}
}
function oneLate(rows){
 const timely=rows.filter(r=>r.included)
 const base=decision(timely.map(r=>r.ppm))
 if(base.mean===null)return []
 return timely.map(r=>{
  const result=decision(timely.filter(other=>other!==r).map(x=>x.ppm))
  return {time:r.observed,value:r.ppm,mean:result.mean,status:result.status,changed:result.status!==base.status}
 })
}
function dailySensitivity(points){
 const items=[]
 for(let hour=0;hour<24;hour++){
  const seen=new Set()
  for(const key of ['full','missing','delay']){
   const rows=deliveryRows(points,hour,key)
   const signature=rows.map(r=>Number(r.included)).join('')
   if(seen.has(signature))continue
   seen.add(signature)
   const trials=oneLate(rows)
   const changes=trials.filter(t=>t.changed)
   if(changes.length)items.push({hour,key,count:changes.length,total:trials.length,
    outcomes:[...new Set(changes.map(t=>t.status))]})
  }
 }
 return items
}
function compareDelivery(points){
 const baseline=hourlyReadings(points)
 return baseline.map((row,h)=>{
  return Object.fromEntries(['full','missing','delay'].map(key=>{
   const values=deliveryRows(points,h,key).filter(x=>x.included).map(x=>x.ppm)
   return [key,decision(values)]
  }))
 })
}
function decisionGaps(series,partialOnly=false){
 return series.flatMap((row,hour)=>['missing','delay']
  .filter(key=>partialOnly
   ? row[key].status===row.full.status&&row[key].count<row.full.count
   : row[key].status!==row.full.status)
  .map(key=>({hour,key,expected:row.full.status,actual:row[key].status})))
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
 return {delta,note,first:!hour,change,added,missed:(4-sample.count)*15,status:sample.status}
}
// Conservative review rule, independent of the two-reading comparison model.
function reviewState(sample){
 return sample.count<3||!Number.isFinite(sample.mean)?'보류':sample.status
}
function priorityHold(series,key){
 const spans=[]
 let open=null
 series.forEach((row,h)=>{
  const sample=row[key]
  if(reviewState(sample)!=='보류'){
   if(open)open.recovered=h
   open=null
   return
  }
  if(!open){
   open={start:h,hours:0,received:0,recovered:null}
   spans.push(open)
  }
  open.hours++
  open.received+=sample.count
 })
 return spans.sort((a,b)=>Number(b.recovered===null)-Number(a.recovered===null)||
  b.hours-a.hours||a.start-b.start)[0]??null
}
function transitionLog(series,key){
 const events=[]
 for(let hour=1;hour<series.length;hour++){
  const previous=series[hour-1][key],current=series[hour][key]
  const model=[previous.status,current.status]
  const review=[reviewState(previous),reviewState(current)]
  if(model[0]!==model[1]||review[0]!==review[1])events.push({hour,model,review})
 }
 return events
}
function reviewAdvice(sample){
 if(sample.count===0)return '판단 보류 · 전량 미수신입니다. 센서 연결과 현장 상태를 확인하세요.'
 if(reviewState(sample)==='보류'){
  return '판단 보류 · '+sample.count+'/4건 수신. 다른 시점의 관측값을 확보한 뒤 재확인하세요.'
 }
 return '모의 판단 · '+sample.status+(sample.count<4?' (1건 미수신)':'')
}
let archiveTimer
function pauseArchive(){
 clearInterval(archiveTimer)
 archiveTimer=null
 document.getElementById('run').textContent=tr('하루 재생','Play the day','1日を再生')
}
if(typeof module!=='undefined')module.exports=Object.assign(hourlyReadings,{priorityHold,transitionLog,reviewAdvice,biasReview,lateReview,dailySensitivity,oneLate,decisionGaps,compareDelivery,totals,recoveryGuide,deliveryRows})
else {
 const byId=id=>document.getElementById(id)
 const seek=byId('seek'),motion=matchMedia('(prefers-reduced-motion: reduce)')
 try{
  const data=hourlyReadings(archivedCO2)
  const comparison=compareDelivery(archivedCO2)
  const gaps=decisionGaps(comparison)
  const review=byId('gapReview')
  const hours=new Set(gaps.map(item=>item.hour)).size
  byId('gapTitle').textContent='하루 판단 차이 · '+hours+'개 시간대 · '+gaps.length+'건'
  if(!gaps.length)review.textContent='원본과 판단이 다른 시간대가 없습니다.'
  const partial=decisionGaps(comparison,true)
  byId('partialTitle').textContent='판단 동일 · 수신 부족 '+partial.length+'건'
  if(!partial.length)byId('partialReview').textContent='추가 점검할 시간대가 없습니다.'
  for(const {hour,key,expected,actual} of [...gaps,...partial]){
   const same=expected===actual
   const row=comparison[hour][key]
   const link=document.createElement('button')
   link.textContent=String(hour).padStart(2,'0')+'시 · '+(key==='delay'?'지연':'누락')+' · '+
    (same?actual+' 유지 · '+row.count+'/4건 수신':expected+' → '+actual)
   link.onclick=()=>inspectHour(hour,key)
   const target=same?byId('partialReview'):review
   target.append(link)
  }
  function inspectHour(hour,key){
    pauseArchive()
    seek.value=hour
    byId('case').value=key
    update()
    const audit=byId('audit')
    audit.open=true
    audit.querySelector('summary').focus({preventScroll:true})
    openSection('guide')
   }
  const watch=dailySensitivity(archivedCO2)
  byId('watchTitle').textContent='추가 지연에 민감한 시간 · '+new Set(watch.map(w=>w.hour)).size+'개 시간대'
  if(!watch.length)byId('watchItems').textContent='판단이 바뀌는 추가 지연 사례가 없습니다.'
  for(const item of watch){
   const link=document.createElement('button')
   const scenario={full:'원본',delay:'지연',missing:'누락'}[item.key]
   const from=comparison[item.hour][item.key].status
   link.textContent=String(item.hour).padStart(2,'0')+'시 · '+scenario+' · '+from+' → '+item.outcomes.join('/')+
    ' ('+item.count+'/'+item.total+'건)'
   link.onclick=()=>inspectHour(item.hour,item.key)
   byId('watchItems').append(link)
  }
  // Sentences built from numbers carry their own translations.
  const say=(id,...texts)=>{byId(id).translate=false;byId(id).textContent=tr(...texts)}
  const log=byId('transitionRows')
  function showTransitions(key,i){
   if(log.dataset.key!==key){
    log.dataset.key=key
    log.replaceChildren()
    const span=priorityHold(comparison,key)
    const focus=byId('holdFocus')
    focus.replaceChildren()
    if(!span)focus.textContent='하루 기록에 운영 검토 보류 구간이 없습니다.'
    else{
     const {start,hours,received,recovered}=span
     const label=h=>String(h).padStart(2,'0')+'시'
     const summary=document.createElement('b')
     summary.translate=false
     summary.textContent=tr('우선 점검 · '+hours+'시간 연속 보류 · '+received+'/'+(hours*4)+'건 수신',`Check first: ${hours} h on hold in a row, ${received} of ${hours*4} readings received`,`優先点検・${hours}時間続けて保留・${received}/${hours*4}件受信`)
     focus.append(summary)
     const jumpTo=(h,title)=>{
      const btn=document.createElement('button')
      btn.textContent=label(h)+' '+title
      btn.dataset.jump=h
      btn.onclick=()=>{pauseArchive();seek.value=h;update()}
      focus.append(btn)
     }
     jumpTo(start,'보류 시작')
     if(recovered===null)focus.append('기록 종료까지 미복구')
     else jumpTo(recovered,'복구 · '+reviewState(comparison[recovered][key]))
    }
    const describe=([a,b])=>a===b?a+' 유지':a+' → '+b
    for(const event of transitionLog(comparison,key)){
     const tr=log.insertRow()
     const jump=document.createElement('button')
     jump.textContent=String(event.hour).padStart(2,'0')+'시'
     jump.dataset.hour=event.hour
     jump.onclick=()=>{pauseArchive();seek.value=event.hour;update()}
     tr.insertCell().append(jump)
     tr.insertCell().textContent=describe(event.model)
     tr.insertCell().textContent=describe(event.review)
    }
    byId('transitionTitle').textContent='하루 상태 변화 · '+log.rows.length+'개 시간대'
   }
   for(const btn of byId('holdFocus').querySelectorAll('button')){
    btn.setAttribute('aria-pressed',Number(btn.dataset.jump)===i)
   }
   for(const jump of log.querySelectorAll('button')){
    jump.setAttribute('aria-pressed',Number(jump.dataset.hour)===i)
   }
   const sample=comparison[i][key]
   byId('transitionNow').textContent=String(i).padStart(2,'0')+'시 · '+sample.count+'/4건 · 모의 '+sample.status+' / 검토 '+reviewState(sample)
  }
  byId('transitions').ontoggle=()=>{if(byId('transitions').open)pauseArchive()}
  byId('reader').hidden=false
  const asked=params.get('hour')
  if(/^(?:1?\d|2[0-3])$/.test(asked||''))seek.value=asked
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
   say('through',i+'시 59분까지 누적',`Total up to ${String(i).padStart(2,'0')}:59`,`${i}時台までの累計`)
   for(const btn of byId('windows').children)btn.setAttribute('aria-pressed',Number(btn.dataset.hour)===i)
   const key=byId('case').value
   const chosen=comparison[i][key]
   showTransitions(key,i)
   const bias=biasReview(comparison,key,Number(byId('margin').value))
   const band=bias.hours[i]
   byId('band').textContent=String(i).padStart(2,'0')+'시 · '+(!band?'관측 부족 · 오차 범위와 판단 모두 보류':
    band.low+'–'+band.high+' ppm · '+(band.lower===band.upper?band.lower+' 유지':'대기와 강화 모두 가능 · 측정값 확인'))
   byId('bounds').textContent='하루 강화 '+bias.minBoost+'–'+bias.maxBoost+'시간 · 보류 '+bias.held+'시간'
   byId('jumpBias').disabled=!bias.sensitive.length
   byId('jumpBias').textContent=bias.sensitive.length?'판단이 달라질 수 있는 시간 보기 ('+bias.sensitive.length+'개)':'판단 변경 가능 구간 없음'
   byId('jumpBias').onclick=()=>{
    pauseArchive()
    seek.value=bias.sensitive.find(h=>h>i)??bias.sensitive[0]
    update()
   }
   const caution=byId('coverageNote')
   caution.hidden=chosen.count===4
   caution.textContent=reviewAdvice(chosen)
   const rows=deliveryRows(archivedCO2,i,key)
   const review=lateReview(rows)
   byId('lateReview').hidden=!review.steps.length
   byId('lateVerdict').textContent=review.firstChange?
    review.firstChange+' 수신 가정 시 마감 판단과 처음 달라집니다.':'늦은 값을 반영해도 마감 판단은 같습니다.'
   byId('arrivalSteps').innerHTML=review.steps.map(step=>
    `<tr><td>${step.arrival}</td><td>${step.ppm}</td><td>${step.mean===null?'—':step.mean.toFixed(1)}</td><td>${step.status}</td></tr>`
   ).join('')
   byId('evidence').innerHTML=rows.map(r=>
    `<tr><td>${r.observed}</td><td>${r.ppm}</td><td>${r.arrival??'—'}</td><td>${r.included?'포함':r.arrival?'마감 후':'누락'}</td></tr>`
   ).join('')
   const trials=oneLate(rows)
   const changed=trials.filter(t=>t.changed)
   byId('sensitivity').textContent=trials.length?
    '한 건 더 늦으면 · '+trials.length+'가지 중 '+changed.length+'가지 판단 변경':
    '이미 판단 보류 중 · 추가 지연 비교 불가'
   byId('trialRows').innerHTML=trials.map(t=>
    `<tr class="${t.changed?'changed':''}"><td>${t.time}</td><td>${t.value}</td><td>${t.mean===null?'—':t.mean.toFixed(1)}</td><td>${t.status}${t.changed?' *':''}</td></tr>`).join('')
   byId('trials').hidden=!trials.length
   const picked=rows.filter(r=>r.included)
   const sum='('+picked.map(r=>r.ppm).join(' + ')+') ÷ '+picked.length+' = '+comparison[i][key].mean+' ppm'
   if(picked.length>=2)say('formula',sum,sum,sum)
   else say('formula','마감 전 '+picked.length+'건 · 2건 미만으로 판단 보류',`${picked.length} in time. Fewer than 2 readings, so no decision.`,`締切前${picked.length}件・2件未満のため判断を保留`)
   const guide=recoveryGuide(comparison,key,i),{delta,note}=guide
   const boost=guide.status==='환기 강화'
   say('change',delta+' · '+note,
    (guide.first?'First hour, nothing to compare yet.':`Switches +${guide.change}, estimated time above the limit +${guide.added} min.`)+' '+
    (guide.missed?`${guide.missed} min were not received, so nothing is known about them.`:guide.added&&!guide.change?'Readings stay above the limit, but the state is unchanged, so no switch is added.':guide.change?`The last valid decision changed to ${boost?'more ventilation':'standby'}.`:'Compare the readings and the decision separately.'),
    (guide.first?'最初の時間・比較の基準':`切替 +${guide.change}回・基準超過の推定 +${guide.added}分`)+'。'+
    (guide.missed?`未受信の${guide.missed}分は、超過したかどうか分かりません。`:guide.added&&!guide.change?'基準を超える値が続いても、状態が同じなら切替は増えません。':guide.change?`直前の有効な判断から${boost?'換気強化':'待機'}に変わりました。`:'観測値と換気の判断を分けて比べてください。'))
   byId('choice').textContent=i<8?'08:00부터 09:59까지 CO₂ 측정값이 누락되거나 30분 늦게 오는 상황을 가정합니다.':i<10?
    'CO₂ 기준을 넘은 시간이 짧게 집계돼도 공기가 좋아졌다는 뜻은 아닙니다. 수신이 정상으로 돌아오는 10시와 비교하세요.':
    '환기를 처음 강화하는 시각은 원본 기록에서 08시, 30분 지연 시 09시, 누락 시 10시입니다. 하루 동안 환기 상태는 세 경우 모두 2회 바뀝니다. 전환을 줄이려는 경우에도 첫 강화가 늦어지는지 함께 확인하세요. 환기 효과는 추정하지 않습니다.'
   byId('impact').textContent=i===8||i===9?'가정 적용 중 · '+comparison[i].full.status+' → 누락 시 보류 / 지연 시 '+comparison[i].delay.status:i>=10?'10시 수신 복구 · 이전 미수신 구간은 유지':'가정 적용 전 · 현재 판단 동일'
    window.showHour?.(i)
  }
  function preference(){
   pauseArchive()
   byId('run').hidden=motion.matches
   byId('recordState').hidden=true
  }
  function tick(){
   seek.value=(Number(seek.value)+1)%24
   update()
   if(seek.value==='23')pauseArchive()
  }
  byId('run').onclick=()=>{
   if(archiveTimer||motion.matches)return pauseArchive()
   byId('run').textContent=tr('정지','Pause','停止')
   archiveTimer=setInterval(tick,1500)
   tick()
  }
  for(const btn of byId('windows').children){
   btn.onclick=()=>{pauseArchive();seek.value=btn.dataset.hour;update()}
  }
  byId('audit').ontoggle=()=>{if(byId('audit').open)pauseArchive()}
  byId('margin').onchange=byId('case').onchange=()=>{pauseArchive();update()}
  seek.oninput=()=>{pauseArchive();update()}
  byId('next').onclick=()=>{pauseArchive();tick()}
  motion.addEventListener('change',preference)
  document.addEventListener('visibilitychange',pauseArchive)
  byId('archive').closest('main').addEventListener('sectionshow',e=>{if(e.target.id!=='archive')pauseArchive()})
  preference()
  update()
 }catch(error){
  byId('reader').hidden=true
  const state=byId('recordState'),lead=document.createElement('b'),rows=document.createElement('span')
  const broken=error instanceof ArchiveError
  lead.textContent=broken?
   tr('저장된 기록에 문제가 있어 재생하지 않습니다.','The stored record has a problem, so it is not played.','保存した記録に問題があるため再生しません。'):
   tr('기록을 불러오지 못했습니다. 새로고침해 주세요.','The record could not be loaded. Please reload the page.','記録を読み込めませんでした。ページを再読み込みしてください。')
  lead.translate=false
  rows.textContent=broken?'\n'+error.message:''
  state.translate=true
  state.hidden=false
  state.replaceChildren(lead,rows)
 }
}
