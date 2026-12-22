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
 const inks=['#07736d','#b45317','#2968ab','#82499a']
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
 root.innerHTML='<link rel="stylesheet" href="history-view.css"><details><summary><b>'+heading+'</b><span>2025.03.17 – 23</span></summary><section><div class="line"><select aria-label="'+names+'">'+days.map(d=>'<option>'+d+'</option>').join('')+'</select><strong></strong><button id="playWeek">'+play+'</button></div><div class="cards">'+series.map(n=>'<button><small>'+n+'</small><b></b></button>').join('')+'</div><div class="stat"><small></small><button id="peak">'+peak+' ↗</button></div><svg viewBox="0 0 480 98" preserveAspectRatio="none" aria-hidden="true"></svg><input type="range" min="0" max="95" aria-label="'+heading+'"><div class="axis"><span>00:00</span><span>08:00</span><span>16:00</span><span>23:45</span></div><p>'+hint+'</p><div id="apply"></div><p>'+note+' <a href="https://doi.org/10.5281/zenodo.15782433">SmartlivingEPC</a> · <a href="SOURCES.md">CC BY 4.0</a></p></section></details>'
 const date=$('select'),slider=$('input')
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
  const delta=values[slot]!=null&&other[slot]!=null?values[slot]-other[slot]:null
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
 function display(){
  drawWeek()
  const rows=week[date.value],values=rows[metric],actual=values.filter(Number.isFinite)
  const other=referenceDay?week[referenceDay][metric]:null
  const both=other?actual.concat(other.filter(Number.isFinite)):actual
  const top=Math.max(...both),low=Math.min(...both)
  const x=i=>4+i*472/95,y=v=>89-(v-low)*78/(top-low||1)
  const path=values.map((v,i)=>v===null?'':(values[i-1]==null?'M':'L')+x(i)+' '+y(v)).join(' ')
  const current=values[slot]
  const dots=values.map((v,i)=>v===null?'<rect x="'+(x(i)-2)+'" width="4" height="98" fill="#adb8c6"/>':'').join('')
  const samples=values.map((v,i)=>v!==null&&values[i-1]==null&&values[i+1]==null?'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="2.3" fill="'+inks[metric]+'"/>':'').join('')
  $('svg').innerHTML='<path d="M4 11H476M4 50H476M4 89H476" stroke="#d4e2eb"/>'+dots+'<path d="'+path+'" stroke="'+inks[metric]+'" fill="none" stroke-width="2.3"/><path d="M'+x(slot)+' 0v98" stroke="#152e46" stroke-dasharray="3 3"/>'+samples+(current===null?'':'<circle cx="'+x(slot)+'" cy="'+y(current)+'" r="4" stroke="white" fill="'+inks[metric]+'"/>')
  if(other)$('svg').insertAdjacentHTML('beforeend',compareTrace(values,other,x,y))
  $('strong').textContent=stamp(slot)
  slider.value=slot
  slider.setAttribute('aria-valuetext',stamp(slot)+' · '+tidy(current,metric))
  showPulse(values,actual)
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
