// Independent archive viewer. No forecast or room identity is inferred from these readings.
;(()=>{
 const host=document.querySelector('[data-week]')
 const language=document.documentElement.lang.split('-')[0]
 const text=(en,ko,ja)=>language==='ko'?ko:language==='ja'?ja:en
 const week=window.taltechWeek
 if(!host)return
 const root=host.attachShadow({mode:'open'})
 const $=s=>root.querySelector(s)
 const all=s=>[...root.querySelectorAll(s)]
 const missing=text('No reading','기록 없음','記録なし')
 const series=['CO₂',text('Temperature','온도','温度'),text('Humidity','상대습도','相対湿度'),'PM₂.₅']
 const units=[' ppm',' °C','%',' µg/m³']
 // Traces keep their contrast on the dark page.
 const tones={light:['#07736d','#b45317','#2968ab','#82499a'],dark:['#63cfbf','#f3a76e','#8cc0f6','#d5a8ea']}
 const page=document.documentElement,tone=()=>tones[page.dataset.theme==='dark'?'dark':'light']
 let inks=tone()
 const canSeed=host.dataset.week==='operations'
 const first=host.dataset.week==='air'?3:0
 let metric=first,slot=first===3?71:51,timer
 const stamp=j=>String(Math.floor(j/4)).padStart(2,'0')+':'+String(j%4*15).padStart(2,'0')
 const tidy=(v,i)=>Number.isFinite(v)?Number(v.toFixed(i===0?0:1))+units[i]:missing
 const valid=week&&Object.keys(week).length===7&&Object.values(week).every(rows=>rows.length===4&&rows.every(r=>r.length===96&&r.every(v=>v===null||Number.isFinite(v))))
 if(!valid){root.textContent=text('Archive unavailable','실측 기록을 불러오지 못했습니다.','記録を読み込めません。');return}
 const heading=text('TalTech sensor replay','탈린공대 실측 기록 재생','TalTechの実測記録')
 const names=text('Choose a date','기록 날짜 선택','記録日を選択')
 const days=Object.keys(week)
 const peak=text('Jump to peak','최고값으로 이동','最大値へ')
 const play=text('Play','재생','再生')
 const hint=text('Select a metric or drag the graph. Gray bands indicate missing samples.','지표를 고르거나 그래프를 드래그하세요. 회색은 기록이 없는 구간입니다.','指標を選択するかグラフをドラッグします。灰色は欠測です。')
 const note=text('15-minute means in source time. Temperature, humidity and CO₂ share a device. PM₂.₅ is from another sensor. No verified room mapping.','원본 시각 기준 15분 평균입니다. 온도·습도·CO₂는 한 기기에서, PM₂.₅는 다른 기기에서 측정했습니다. 방 번호와의 대응은 확인되지 않았습니다.','原記録時刻の15分平均。温湿度とCO₂は同一機器、PM₂.₅は別のセンサーの記録です。部屋との対応は未確認です。')
 root.innerHTML='<link rel="stylesheet" href="history-view.css"><details><summary><b>'+heading+'</b><span>2025.03.17 – 23</span></summary><section><div class="line"><select aria-label="'+names+'">'+days.map(d=>'<option>'+d+'</option>').join('')+'</select><strong></strong><button id="playWeek">'+play+'</button></div><div class="cards">'+series.map(n=>'<button><small>'+n+'</small><b></b></button>').join('')+'</div><div class="stat"><small></small><button id="peak">'+peak+' ↗</button></div><div class="plot"><svg viewBox="0 0 480 98" preserveAspectRatio="none" aria-hidden="true"></svg><div class="scale" aria-hidden="true"></div></div><input type="range" min="0" max="95" aria-label="'+heading+'"><div class="axis"><span>00:00</span><span>08:00</span><span>16:00</span><span>23:45</span></div><p>'+hint+'</p><div id="apply"></div><p>'+note+' <a href="https://doi.org/10.5281/zenodo.15782433">SmartlivingEPC</a> · <a href="SOURCES.md">CC BY 4.0</a></p></section></details>'
 const date=$('select'),slider=$('input')
 // The chart stretches to its box. Round marks are drawn narrower by the same factor.
 new ResizeObserver(()=>{const chart=$('svg');chart.style.setProperty('--round',chart.clientHeight/98/(chart.clientWidth/480))}).observe($('svg'))
 date.value='2025-03-22'
 const query=new URL(location.href).searchParams
 const linkSlot=query.get('slot')
 const linked=canSeed&&days.includes(query.get('record'))&&/^(?:[0-9]|[1-8][0-9]|9[0-5])$/.test(linkSlot)
 if(linked){
  date.value=query.get('record');slot=Number(linkSlot)
  metric=['0','1','2','3'].includes(query.get('metric'))?Number(query.get('metric')):0
  $('details').open=true
 }
 if(!canSeed){
  const more=document.createElement('a')
  more.id='carry'
  more.textContent=text('Explore this interval in 3D operations →','이 시각의 기록을 3D 운영실에서 보기 →','この時刻の記録を3D運用画面で見る →')
  $('#apply').append(more)
 }
 function stop(){clearInterval(timer);timer=null;$('#playWeek').textContent=play}
 const compare=document.createElement('div')
 compare.className='comparison'
 compare.innerHTML='<button id="anchor" aria-pressed="false">'+text('Compare dates','날짜 비교','日別比較')+'</button><div id="otherDay" hidden><div class="days"></div><p id="pairNow"></p><span id="pairMean"></span><button id="maxGap"></button></div>'
 $('.axis').after(compare)
 let referenceDay
 const anchor=$('#anchor')
 const diffUnit=i=>i===2?text(' percentage points','%p','ポイント'):units[i]
 const signed=v=>(v>0?'+':'')+Number(v.toFixed(metric===0?0:1))+diffUnit(metric)
 function compareTrace(values,other,x,y){
  const pairs=values.flatMap((v,i)=>v==null||other[i]==null?[]:[{i,d:v-other[i]}])
  const delta=values[slot]!=null&&other[slot]!=null?parseFloat(tidy(values[slot],metric))-parseFloat(tidy(other[slot],metric)):null
  $('#pairNow').textContent=text('Reference','비교일','比較日')+' '+referenceDay.slice(5)+' · '+stamp(slot)+' · '+tidy(other[slot],metric)+'  /  '+text('Selected − reference','선택일 − 비교일','選択日 − 比較日')+' '+(delta===null?'—':signed(delta))
  $('#pairMean').textContent=pairs.length?text('Mean difference over matched intervals','같은 시각에 기록된 구간의 평균 차이','同時刻に記録のある区間の平均差')+' ('+pairs.length+'/96) '+signed(pairs.reduce((s,v)=>s+v.d,0)/pairs.length):text('No matching readings','비교 가능한 구간이 없습니다.','比較可能な記録がありません。')
  const largest=pairs.reduce((a,b)=>!a||Math.abs(b.d)>Math.abs(a.d)?b:a,null)
  $('#maxGap').hidden=!largest
  if(largest){
   $('#maxGap').textContent=text('Largest gap','최대 차이','最大差')+' · '+stamp(largest.i)+' →'
   $('#maxGap').onclick=()=>jump(largest.i)
  }
  const trace=other.map((v,i)=>v===null?'':(other[i-1]==null?'M':'L')+x(i)+' '+y(v)).join(' ')
  const sparse=other.map((v,i)=>v!==null&&other[i-1]==null&&other[i+1]==null?'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="2.9" fill="none" stroke="#233547"/>':'').join('')
  return '<path d="'+trace+'" stroke="#233547" stroke-width="1.6" stroke-dasharray="4 3" fill="none"/>'+sparse
 }
 function setReference(day){
  referenceDay=day
  anchor.setAttribute('aria-pressed',String(!!day))
  $('#otherDay').hidden=!day
  for(const b of all('.days button')){
   b.disabled=b.value===date.value
   b.setAttribute('aria-pressed',String(b.value===day))
  }
  jump(slot)
 }
 for(const day of days){
  const b=document.createElement('button')
  b.value=day;b.textContent=day.slice(5).replace('-','/')
  b.onclick=()=>setReference(day)
  $('.days').append(b)
 }
 const adjacent=()=>days[days.indexOf(date.value)-1]||days[1]
 anchor.onclick=()=>setReference(referenceDay?null:adjacent())
 const weekly=document.createElement('div')
 weekly.className='weekly'
 weekly.innerHTML='<b>'+text('A week at a glance','일주일 한눈에 보기','1週間の推移')+'</b><small id="key"></small><div id="matrix"></div><small id="coverage"></small>'
 compare.after(weekly)
 const pulse=document.createElement('div')
 pulse.className='pulse'
 const changeLabel=text('vs 1 hour ago','1시간 전 대비','1時間前との差')
 const rangeLabel=text('Daily range','하루 범위 내 위치','日内範囲の位置')
 pulse.innerHTML='<div><small>'+changeLabel+'</small><b id="hourDelta"></b></div><div><small>'+rangeLabel+'</small><div class="position"><span class="rail" aria-hidden="true"></span><b id="dayPosition"></b></div></div>'
 weekly.before(pulse)
 const peers=document.createElement('div')
 peers.className='peers'
 peers.setAttribute('role','group')
 peers.setAttribute('aria-label',text('Same time on other days','다른 날 같은 시각','他の日の同時刻'))
 peers.innerHTML='<div class="peerHead"><b></b><span></span></div><div class="peerStats"><span></span><b></b></div><div class="peerPlot" aria-hidden="true"><i></i><em></em><u></u></div><div class="peerRead"></div><small></small>'
 pulse.after(peers)
 $('.peers small').textContent=text('Dots: other days · Line: median · ◆ selected. One week cannot establish a sensor fault.','점은 다른 날, 선은 중앙값, ◆는 선택값입니다. 일주일 자료만으로 센서 이상을 판정할 수 없습니다.','点は他の日、線は中央値、◆は選択値です。1週間の記録だけでセンサー異常は判断できません。')
 const plot=$('.peerPlot')
 const points=Array.from({length:6},()=>plot.appendChild(document.createElement('s')))
 function showPeers(value){
  const values=days.filter(d=>d!==date.value).map(d=>week[d][metric][slot]).filter(Number.isFinite).sort((a,b)=>a-b)
  const n=values.length,ready=n>=3
  const fmt=v=>Number(v.toFixed(3))+units[metric]
  const mid=ready?(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2:null
  const low=values[0],high=values[n-1]
  const title=stamp(slot)+' · '+text('Other days','다른 날','他の日')
  const count=text(n+'/6 valid · '+(6-n)+' missing','유효 '+n+'/6일 · 누락 '+(6-n)+'일','有効 '+n+'/6日 · 欠測 '+(6-n)+'日')
  const range=ready?Number(low.toFixed(3))+'–'+fmt(high):text('Need 3 valid days','유효 3일 필요','有効な3日分が必要')
  const median=ready?text('Median ','중앙값 ','中央値 ')+fmt(mid):text('Withheld','비교 유보','比較保留')
  const where=value==null?missing:!ready?'':value<low?text('Below range','범위 미만','範囲未満'):
   value>high?text('Above range','범위 초과','範囲超過'):value===mid?text('At median','중앙값과 같음','中央値と同じ'):
   value<mid?text('In range, below median','범위 내 · 중앙값 미만','範囲内・中央値未満'):text('In range, above median','범위 내 · 중앙값 초과','範囲内・中央値超過')
  const reading=text('Selected ','선택값 ','選択値 ')+(value==null?missing:fmt(value)+(where?' · '+where:''))
  $('.peerHead b').textContent=title
  $('.peerHead span').textContent=count
  $('.peerStats span').textContent=range
  $('.peerStats b').textContent=median
  $('.peerRead').textContent=reading
  plot.style.visibility=ready?'visible':'hidden'
  if(ready){
   const min=Math.min(low,value??low),max=Math.max(high,value??high)
   const x=v=>(max===min?50:100*(v-min)/(max-min))+'%'
   plot.querySelector('i').style.left=x(low)
   plot.querySelector('i').style.right='calc(100% - '+x(high)+')'
   plot.querySelector('em').style.left=x(mid)
   const marker=plot.querySelector('u')
   marker.hidden=value==null
   if(value!=null)marker.style.left=x(value)
   points.forEach((point,i)=>{
    point.hidden=i>=n
    if(i<n)point.style.left=x(values[i])
   })
  }
  slider.setAttribute('aria-valuetext',slider.getAttribute('aria-valuetext')+' · '+[title,count,range,median,reading].join(' · '))
 }
 function showPulse(values,actual){
  const value=values[slot]
  const previous=week[days[days.indexOf(date.value)-1]]
  const past=slot>=4?values[slot-4]:previous?.[metric][slot+92]
  const lo=Math.min(...actual),hi=Math.max(...actual)
  const pct=value!=null&&hi>lo?Math.round(100*(value-lo)/(hi-lo)):null
  const delta=$('#hourDelta'),position=$('#dayPosition')
  const unit=metric===2?text(' pp','%p','ポイント'):units[metric]
  if(value==null)delta.textContent=missing
  else if(past==null)delta.textContent=past===undefined?text('Before archive','기록 시작 전','記録開始前'):text('Prior missing','이전 기록 없음','前回欠測')
  else {
   const diff=Number((value-past).toFixed(2))
   delta.textContent=(diff>0?'+':'')+diff+unit
  }
  position.textContent=value==null?missing:actual.length===1?text('1 sample','1건','1件'):pct===null?text('Flat','일정','一定'):pct+'%'
  const rail=$('.rail')
  rail.hidden=pct===null
  rail.style.setProperty('--pos',pct+'%')
  rail.style.setProperty('--ink',inks[metric])
  const description=changeLabel+' '+delta.textContent+' · '+rangeLabel+' '+position.textContent
  slider.setAttribute('aria-valuetext',slider.getAttribute('aria-valuetext')+' · '+description)
  pulse.title=text('Two readings one hour apart. 0% = daily minimum, 100% = daily maximum.','한 시간 간격의 두 관측값을 비교합니다. 0%는 하루 최솟값, 100%는 최댓값입니다.','1時間離れた2つの観測値を比較。0%は当日最小、100%は当日最大です。')
 }
 let tileMetric=-1,selectedTile
 function drawWeek(){
  if(tileMetric!==metric){
   tileMetric=metric
   const values=days.flatMap(d=>week[d][metric]).filter(Number.isFinite)
   const min=Math.min(...values),max=Math.max(...values)
   $('#key').textContent=series[metric]+' · '+tidy(min,metric)+' – '+tidy(max,metric)
   const chart=$('#matrix')
   chart.innerHTML='<span></span>'+Array.from({length:12},(_,i)=>'<span>'+String(i*2).padStart(2,'0')+'</span>').join('')
   for(const day of days){
    const row=week[day][metric]
    const dayLabel=document.createElement('span')
    dayLabel.textContent=day.slice(-5).replace('-','/')
    chart.append(dayLabel)
    for(let i=0;i<12;i++){
     const part=row.slice(i*8,i*8+8)
     const measured=part.filter(Number.isFinite)
     const maxHere=measured.length?Math.max(...measured):null
     const button=document.createElement('button')
     button.disabled=maxHere===null
     button.id='cell'+day+i
     button.className=measured.length<8?'partial':''
     button.style.setProperty('--level',maxHere===null?'#b7c3cc':inks[metric]+Math.round(36+(maxHere-min)*205/(max-min||1)).toString(16))
     button.title=day+' · '+stamp(i*8)+' – '+stamp(i*8+7)+' · '+tidy(maxHere,metric)+' · '+measured.length+'/8'
     button.setAttribute('aria-label',button.title)
     button.onclick=()=>{
      date.value=day
      slot=i*8+part.indexOf(maxHere)
      setReference(day===referenceDay?adjacent():referenceDay)
     }
     chart.append(button)
    }
   }
   $('#coverage').textContent=text('Darker cells mark higher two-hour peaks. Stripes indicate gaps. Select a cell to jump to its peak.','색이 진할수록 2시간 내 최댓값이 높습니다. 빗금은 일부 누락입니다. 칸을 누르면 최고 시각으로 이동합니다.','濃い色は2時間内の最大値が高いことを示します。斜線は一部欠測。セルを選ぶとピークに移動します。')+' '+values.length+'/672'
  }
  if(selectedTile)selectedTile.removeAttribute('aria-current')
  selectedTile=$('#cell'+date.value+Math.floor(slot/8))
  selectedTile.setAttribute('aria-current','true')
 }
 // Compare endpoints only after confirming all five slots within the selected day.
 function largestHour(values){
  let best=null
  for(let end=4;end<values.length;end++){
   if(!values.slice(end-4,end+1).every(Number.isFinite))continue
   const delta=Number((values[end]-values[end-4]).toFixed(2))
   if(!best||Math.abs(delta)>Math.abs(best.delta))best={end,delta}
  }
  return best
 }
 const hourButton=document.createElement('button')
 hourButton.id='largestHour'
 hourButton.type='button'
 hourButton.innerHTML='<span></span><b></b><small></small>'
 const hourHelp=text('Selected date only. Five consecutive 15-minute readings required. Earliest tie wins. Changes alone do not identify faults, risks or causes.','선택일 안에서 15분 기록 5개가 연속된 구간만 비교합니다. 동률이면 첫 구간을 표시합니다. 변화만으로 장애·위험·원인을 판단할 수 없습니다.','選択日内で15分間隔の記録が5件連続する区間だけを比較します。同値なら最初の区間を表示します。変化だけでは故障・危険・原因を判断できません。')
 hourButton.title=hourHelp
 $('.axis').parentElement.querySelector('p:not(#pairNow)').append(' '+hourHelp)
 $('.plot').before(hourButton)
 function markHour(values,x,y){
  const best=largestHour(values)
  const usable=!!best?.delta
  const label=text('Largest 1 h change','1시간 최대 변화','1時間の最大変化')
  const range=usable?stamp(best.end-4)+'–'+stamp(best.end):''
  const unit=metric===2?text(' pp','%p','ポイント'):units[metric]
  const amount=usable?(best.delta>0?'+':'')+best.delta+unit:
   best?text('No net change','순변화 없음','差なし'):text('No complete hour','연속 기록 부족','連続記録不足')
  const info=usable?values[best.end-4]+' → '+values[best.end]+units[metric]:
   best?text('Equal endpoints','시작값과 끝값 동일','始点と終点が同値'):text('5 consecutive readings needed','연속 관측 5개 필요','連続5件が必要')
  hourButton.disabled=!usable
  hourButton.classList.toggle('atHour',usable&&slot===best.end)
  hourButton.children[0].textContent=label
  hourButton.children[1].textContent=amount
  hourButton.children[2].textContent=date.value.slice(5)+' · '+(usable?range+' · '+info+' ↗':info)
  hourButton.setAttribute('aria-label',[label,hourButton.children[2].textContent,amount,usable?text('Jump to end','끝 시점으로 이동','終了時刻へ'):'',hourHelp].join(' '))
  if(!usable)return
  const a=best.end-4,b=best.end
  $('svg').insertAdjacentHTML('afterbegin','<rect id="hourBand" x="'+x(a)+'" width="'+(x(b)-x(a))+'" height="98" fill="#27769c" opacity=".16"/>')
  for(const j of [a,b])$('svg').insertAdjacentHTML('beforeend','<circle cx="'+x(j)+'" cy="'+y(values[j])+'" r="5" fill="none" stroke="'+inks[metric]+'" stroke-width="1.6"/>')
 }
 const windows=document.createElement('details')
 windows.id='hourWindows'
 const labels=[text('Prior mean','직전 평균','直前平均'),text('Next mean','이후 평균','以後平均'),text('Change','변화량','差')]
 windows.innerHTML='<summary>'+text('Compare 1 h before and after','기준 시각 전후 1시간 비교','基準時刻の前後1時間を比較')+'</summary>'+
  '<div class="windowBody"><b id="windowState"></b><div class="windowGrid">'+labels.map(label=>'<div><small>'+label+'</small><b></b><span></span></div>').join('')+'</div><small>'+
  text('Selected day only. Compare four 15-minute slots before the reference with four starting at it. No intervention is recorded or implied.','선택일의 기준 시각 직전 4개와 해당 시각부터 4개를 비교합니다. 각 기록은 15분 단위이며 실제 조치 기록은 없습니다.','選択日の基準時刻直前の4件と、その時刻からの4件を比較します。各記録は15分単位で、実際の介入記録はありません。')+'</small></div>'
 $('.axis').after(windows)
 windows.ontoggle=()=>display()
 function drawWindows(values,x){
  if(!windows.open)return
  const boundary=slot<4||slot>92
  const samples=boundary?[]:values.slice(slot-4,slot+4)
  const complete=!boundary&&samples.every(Number.isFinite)
  const state=boundary?text('Day boundary','날짜 경계로 유보','日付境界のため保留'):
   !complete?text('Missing data','결측으로 유보','欠測のため保留'):text('Reference','기준 시각','基準時刻')
  $('#windowState').textContent=stamp(slot)+' · '+state
  const means=[0,4].map(offset=>complete?samples.slice(offset,offset+4).reduce((a,b)=>a+b,0)/4:null)
  const change=complete?Number((means[1]-means[0]).toFixed(4)):null
  const describe=[]
  all('.windowGrid div').forEach((cell,i)=>{
   const start=slot-4+i*4
   const range=i===2?text('After − prior','이후 − 직전','以後 − 直前'):boundary?'—':stamp(start)+'–'+stamp(start+4)
   const value=!complete?'—':i===2?(change>0?'+':'')+change+(metric===2?text(' pp','%p','ポイント'):units[metric]):Number(means[i].toFixed(4))+units[metric]
   cell.querySelector('b').textContent=value
   cell.querySelector('span').textContent=range
   describe.push(labels[i]+' '+value)
   if(i<2&&complete){
    const left=x(start-.5),width=x(start+3.5)-left
    const color=i?'#007565':'#3854ae'
    $('svg').insertAdjacentHTML('afterbegin','<g class="windowBand" fill="'+color+'"><rect x="'+left+'" width="'+width+'" height="98" opacity=".16"/><rect x="'+left+'" width="'+width+'" height="4"/></g>')
   }
  })
  slider.setAttribute('aria-valuetext',slider.getAttribute('aria-valuetext')+' · '+$('#windowState').textContent+(complete?' · '+describe.join(' · '):''))
 }
 function display(){
  drawWeek()
  const rows=week[date.value],values=rows[metric],actual=values.filter(Number.isFinite)
  const other=referenceDay?week[referenceDay][metric]:null
  const both=other?actual.concat(other.filter(Number.isFinite)):actual
  const top=Math.max(...both),low=Math.min(...both)
  const x=i=>4+i*472/95,y=v=>89-(v-low)*78/(top-low||1)
  const path=values.map((v,i)=>v===null?'':(values[i-1]==null?'M':'L')+x(i)+' '+y(v)).join(' ')
  const current=values[slot]
  const dots=values.map((v,i)=>v===null?'<rect class="gap" x="'+(x(i)-2)+'" width="4" height="98" fill="#adb8c6"/>':'').join('')
  const samples=values.map((v,i)=>v!==null&&values[i-1]==null&&values[i+1]==null?'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="2.3" fill="'+inks[metric]+'"/>':'').join('')
  $('svg').innerHTML='<path class="grid" d="M4 11H476M4 50H476M4 89H476" stroke="#d4e2eb"/>'+dots+'<path d="'+path+'" stroke="'+inks[metric]+'" fill="none" stroke-width="2.3"/><path class="now" d="M'+x(slot)+' 0v98" stroke="#152e46" stroke-dasharray="3 3"/>'+samples+(current===null?'':'<circle cx="'+x(slot)+'" cy="'+y(current)+'" r="4" stroke="white" fill="'+inks[metric]+'"/>')
  // The three lines carry their values: highest, middle and lowest reading of the days shown.
  const marks=top===low?[[89,low]]:[[11,top],[50,(top+low)/2],[89,low]]
  $('.scale').replaceChildren(...[...marks.map(([at,v])=>[at,Number(v.toFixed(metric?1:0))]),[11,units[metric].trim()]].map(([at,words])=>{
   const mark=document.createElement('span');mark.textContent=words;mark.style.setProperty('--at',at);return mark
  }))
  if(other)$('svg').insertAdjacentHTML('beforeend',compareTrace(values,other,x,y))
  markHour(values,x,y)
  $('strong').textContent=stamp(slot)
  slider.value=slot
  slider.setAttribute('aria-valuetext',stamp(slot)+' · '+tidy(current,metric))
  showPulse(values,actual)
  showPeers(current)
  drawWindows(values,x)
  $('.stat small').textContent=series[metric]+'  '+tidy(Math.min(...actual),metric)+' – '+tidy(Math.max(...actual),metric)+' · '+actual.length+'/96'
  all('.cards button').forEach((b,i)=>{
   b.setAttribute('aria-pressed',String(metric===i))
   b.lastChild.textContent=tidy(rows[i][slot],i)
  })
  if(!canSeed)$('#carry').href='https://labs.atrn.ai/demo/building-gym/operations/?lang='+(['ko','ja'].includes(language)?language:'en')+'&record='+date.value+'&slot='+slot+'&metric='+metric+'#week'
  if(canSeed)$('#seed').disabled=![rows[0][slot],rows[1][slot]].every(Number.isFinite)
 }
 if(canSeed){
  $('#apply').innerHTML='<button id="seed">'+text('Use CO₂ and temperature as 08:00 start values in the selected room','선택한 방의 08시 초기값에 온도·CO₂ 적용','選択した部屋の8時の初期値に温度・CO₂を適用')+'</button>'
  if(linked){
   const help=document.createElement('p')
   help.textContent=text('Your selected interval is open. Choose a room above before applying the two starting values.','선택한 기록을 열었습니다. 위에서 방을 고른 뒤 온도와 CO₂를 적용해 보세요.','選択した記録を開きました。上で部屋を選んでから温度とCO₂を適用してください。')
   $('#apply').prepend(help)
  }
  $('#seed').onclick=()=>{
   stop()
   const rows=week[date.value]
   host.dispatchEvent(new CustomEvent('seedRoom',{detail:{day:date.value,slot,co2:rows[0][slot],temperature:rows[1][slot]}}))
  }
 }
 new MutationObserver(()=>{inks=tone();display()}).observe(page,{attributes:true,attributeFilter:['data-theme']})
 const jump=i=>{stop();slot=Math.min(95,Math.max(0,i));display()}
 all('.cards button').forEach((b,i)=>b.onclick=()=>{metric=i;jump(slot)})
 date.onchange=()=>setReference(date.value===referenceDay?adjacent():referenceDay)
 slider.oninput=()=>jump(+slider.value)
 $('#playWeek').onclick=()=>{
  if(timer)return stop()
  if(slot===95){slot=0;display()}
  $('#playWeek').textContent=text('Pause','정지','停止')
  timer=setInterval(()=>{slot++;display();if(slot>=95)stop()},350)
 }
 hourButton.onclick=()=>{
  const best=largestHour(week[date.value][metric])
  if(!best?.delta)return
  jump(best.end)
  slider.focus({preventScroll:true})
 }
 $('#peak').onclick=()=>{const a=week[date.value][metric];jump(a.indexOf(Math.max(...a.filter(Number.isFinite))))}
 const svg=$('svg')
 function scrub(e){const b=svg.getBoundingClientRect();jump(Math.round(((e.clientX-b.left)*480/b.width-4)*95/472))}
 svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);scrub(e)}
 svg.onpointermove=e=>{if(svg.hasPointerCapture(e.pointerId))scrub(e)}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 $('details').ontoggle=()=>{if(!$('details').open)stop()}
 host.addEventListener('pauseArchive',stop)
 const parent=host.closest('#archive')
 if(parent)new MutationObserver(()=>{if(parent.hidden)stop()}).observe(parent,{attributes:true,attributeFilter:['hidden']})
 display()
})()
