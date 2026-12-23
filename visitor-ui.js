const el=id=>document.getElementById(id)
let state=newDay(),admin=false,page=0,filter={start:540,duration:30,n:3,gear:''},focusRoom=0,party=3
const complaints=['환기가 필요해요','너무 더워요','너무 추워요','먼지가 느껴져요']
const signals=['비어 있음','재실','미상']
const closures=['전체 개방','로비 북쪽 통로 폐쇄','북쪽 통로와 A실 입구 폐쇄']
const button=(label,cmd,id='',primary=false)=>`<button data-cmd="${cmd}" ${cmd==='change'?'data-action="'+label+'"':''} data-id="${id}" class="${primary?'primary':''}">${label}</button>`
function select(label,key,list,value,format=String){
 return `<label>${label}<select data-key="${key}">${list.map(v=>`<option value="${v}" ${v===value?'selected':''}>${format(v)}</option>`).join('')}</select></label>`
}
const sequence=(n,start=1,step=1)=>Array.from({length:n},(_,i)=>start+i*step)
const roomName=r=>`<h2><span class="room">${rooms[r].id}</span> ${rooms[r].name} · ${rooms[r].size}인실</h2>`
const access=r=>r===0&&state.closed?'<p class="note">'+(state.closed===2?'입구 차단 · 길 안내에서 대체 좌석 확인':'북쪽 통로 폐쇄 · 73 m 우회')+'</p>':''
const air=r=>`<div class="air">합성 공기질　CO₂ ${rooms[r].co2} ppm · PM2.5 ${rooms[r].pm} µg/m³</div>`
const spanTime=b=>clock(b.start)+'–'+clock(b.end)+' · '+b.people+'명'
// Each column counts valid starts for the full requested duration.
function bookingStrip(){
 const lang=(new URLSearchParams(location.search).get('lang')||document.documentElement.lang).split('-')[0]
 const tr=(ko,en,ja)=>lang==='en'?en:lang==='ja'?ja:ko
 const {start,duration,n,gear}=filter
 const count=t=>rooms.filter((_,r)=>!availability(state,r,t,duration,n,gear)).length
 const bars=sequence(108,540,5).map((t,i)=>{
  const h=count(t)*6
  return h?`<rect x="${i*10}" y="${40-h}" width="9" height="${h}"/>`:''
 }).join('')
 const now=(state.now-540)*2
 const html=`<div class="bookingStrip" data-unit="${tr('실 가능',' available','室利用可')}" translate="no">
 <div class="line"><b>${tr('모의 · 시작별 가능 수','Simulated · Rooms by start time','模擬 · 開始別空室数')}</b>
 <span class="stripNow">${tr('현재','Now','現在')} ${clock(state.now)}</span></div>
 <div class="stripPlot">
 <svg viewBox="0 0 1080 44" preserveAspectRatio="none" aria-hidden="true">
 <rect width="1080" height="44" class="stripBase"/>
 <rect width="${now}" height="44" class="stripPast"/>
 ${bars}<rect class="stripSpan" y="1" height="42"/>
 <path class="stripMark" d="M${now} 0v44"/></svg>
 <input type="range" min="540" max="1080" step="5" value="${start}" aria-label="${tr('시작 시간 선택','Select start time','開始時刻を選択')}">
 </div>
 <div class="stripTicks" aria-hidden="true"><span>09</span><span>12</span><span>15</span><span>18</span></div>
 <div class="line"><span>${tr('선택 구간','Selected interval','選択区間')}</span><b class="stripReadout"></b></div></div>`
 return html
}
function bindBookingStrip(){
 const root=el('view').querySelector('.bookingStrip')
 if(!root)return
 const slider=root.querySelector('input'),span=root.querySelector('.stripSpan')
 function preview(){
  const t=Math.max(state.now,+slider.value)
  slider.value=t
  const available=rooms.filter((_,r)=>!availability(state,r,t,filter.duration,filter.n,filter.gear)).length
  const readout=root.querySelector('.stripReadout')
  const value=clock(t)+'–'+clock(t+filter.duration)+' · '+available+root.dataset.unit
  readout.textContent=value
  slider.setAttribute('aria-valuetext',value)
  span.setAttribute('x',(t-540)*2)
  span.setAttribute('width',Math.min(1080-t,filter.duration)*2)
 }
 slider.oninput=preview
 slider.onchange=()=>{
  preview()
  const start=el('view').querySelector('[data-key="start"]')
  start.value=slider.value
  start.dispatchEvent(new Event('change',{bubbles:true}))
  el('view').querySelector('.bookingStrip input')?.focus({preventScroll:true})
 }
 preview()
}
function schedule(r,reason){
 const windows=freeWindows(state,r)
 const spans=windows.map(([a,b])=>clock(a)+'–'+clock(b)).join(' · ')
 const vacancy='<p><strong>오늘 빈 시간</strong><br>'+(spans||'남은 시간 없음')+'</p>'
 if(reason!=='예약 중복'||!windows.length)return vacancy
 const options=alternatives(state,r,filter)
 return vacancy+(options.length?
  '<small>추천 시간 · 선택 후 예약하세요</small><div class="actions">'+options.map(t=>
   button(clock(t)+'–'+clock(t+filter.duration),'suggest',r+'-'+t)).join('')+'</div>':
  '<small>오늘 선택한 조건으로 가능한 대체 시간이 없습니다.</small>')
}
function search(){
 const {start,duration,n,gear}=filter
 const times=sequence(Math.floor((1080-state.now)/5)+1,state.now,5)
 const available=[]
 const matches=rooms.map((room,r)=>{
  const reason=availability(state,r,start,duration,n,gear)
  if(reason==='조건 불일치')return ''
  if(!reason)available.push(r)
  return `<article>${roomName(r)}${access(r)}<p>${room.gear}</p>${air(r)}${schedule(r,reason)}
  <div class="actions">${reason?'<button disabled>'+reason+'</button>':button(clock(start)+' 예약','reserve',r,true)}${button('길 안내','map',r)}${button('의견','opinion',r)}</div></article>`
 })
 const smallest=Math.min(...available.map(i=>rooms[i].size))
 const best=available.filter(r=>rooms[r].size===smallest)
 const recommendation=best.length?
  `<p><strong>추천 회의실 · ${n}명 · ${clock(start)}–${clock(start+duration)}</strong><br>
  ${best.map(r=>rooms[r].id+'실 '+rooms[r].name).join(' · ')}<br><small>예약 가능한 방 중 남는 좌석이 가장 적습니다. 여유 ${smallest-n}석</small></p>`:
  '<p>선택한 시간과 조건에 예약 가능한 방이 없습니다.</p>'
 return `<div class="paper filters">${select('시작','start',times,start,clock)}${select('이용 시간','duration',[15,30,45,60,90],duration,v=>v+'분')}${select('인원','n',sequence(10),n,v=>v+'명')}${select('필수 설비','gear',['','화면','화상','보드'],gear,v=>v||'전체')}</div>
 ${bookingStrip()}
 ${recommendation}<div class="grid">${matches.join('')}</div>`
}
function mine(){
 const list=state.bookings.map((b,i)=>({b,i})).filter(x=>x.b.mine).reverse()
 return list.map(({b,i})=>`<article data-booking="${i}">${roomName(b.room)}${live(b)?access(b.room):''}<p>${spanTime(b)} · <strong>${b.status}</strong></p>
 ${live(b)?`<div class="actions">${b.status==='예약'?(active(state,b)?button('체크인','change',i,true):'<small>시작 시각부터 체크인 가능</small>')+button('취소','change',i):button('15분 연장','change',i)+button('퇴실','change',i,true)}
 ${button('길 안내','guide',i)}${button('의견','opinion',b.room)}</div>`:''}</article>`).join('')||'<p>아직 예약이 없습니다.</p>'+button('회의실 찾기','tab',0,true)
}
function mapView(){
 const r=focusRoom
 const {nodes,edges,door,paths}=directions(r,state.closed,party)
 const coords=a=>a.map(n=>n.x+','+n.y).join(' ')
 const links=edges.map(e=>`<polyline points="${coords([nodes[e.a],nodes[e.b]])}" stroke="${e.closed?'#bd3124':'#cfdee5'}" stroke-width="${e.closed?.45:1.2}" stroke-dasharray="${e.closed?'1 .6':'none'}"/>`).join('')
 const routes=paths.map(a=>`<polyline points="${coords(a.points)}" stroke="#007960" stroke-width=".6" fill="none"/>`).join('')
 const marks=nodes.map((n,i)=>{
  if(i>0&&i<7)return ''
  const t=i===0?'출발':i<13?rooms[i-7].id:'S'+(i-12)
  const on=i===0||paths.some(a=>a.seat.index===i)
  return `<g transform="translate(${n.x} ${n.y})"><rect x="-3" y="-2" width="6" height="4" rx=".6" fill="${on?'#006956':i===7&&state.closed===2?'#ffddcc':'#dce8ee'}"/><text y=".72" text-anchor="middle" font-size="2.1" fill="${on?'white':'#12354b'}">${t}</text></g>`
 }).join('')
 const steps=a=>a.points.slice(1).map((end,i)=>{
  const from=a.points[i],dx=end.x-from.x,dy=end.y-from.y
  return (dy<0?'북':dy>0?'남':'')+(dx<0?'서':dx>0?'동':'')+' '+Math.hypot(dx,dy).toFixed(1)+' m'
 }).join(' → ')
 return `<div class="split"><article><div class="line">${roomName(r)}<small>2층 · 위쪽이 북쪽</small></div>
 <svg viewBox="0 0 50 41" role="img" aria-label="로비에서 목적지까지 경로">${links+routes+marks}</svg>
 <small>초록 실선은 이동 경로, 빨간 점선은 폐쇄 구간입니다.</small></article>
 <article>${select('통로 모의 상황','closed',[0,1,2],state.closed,i=>closures[i])}
 ${door?'<h2>로비 → '+rooms[r].id+'실 · '+door.meters+' m</h2><p>'+steps(door)+'</p>':
 '<p class="note">입구 차단 · '+(paths.length?party+'명에게 대체 좌석을 안내합니다. 기존 예약은 유지되며 좌석은 확보되지 않습니다.':'대체 좌석은 4석입니다. 인원이 많아 다른 회의실이 필요합니다.')+'</p>'+paths.map(a=>'<details><summary>S'+(a.seat.id-6)+' · '+a.meters.toFixed(1)+' m</summary>'+steps(a)+'</details>').join('')}
 ${air(r)}${button('내 예약','tab',1)} ${button('다른 방 찾기','tab',0)}</article></div>`
}
function tickets(){
 return state.tickets.map((t,i)=>`<article><strong>${rooms[t.r].id}실 · ${t.status}</strong><p>${clock(t.at)}　${t.kind}</p>${admin&&t.status!=='처리 완료'?button(t.status==='접수'?'처리 시작':'처리 완료','handle',i):''}</article>`).reverse().join('')||'<p>접수된 의견이 없습니다.</p>'
}
function climate(){
 return `<article>${select('공간','room',sequence(6,0),focusRoom,i=>rooms[i].id+' · '+rooms[i].name)}${air(focusRoom)}
 ${select('쾌적성 의견','kind',complaints,complaints[0])}<div class="actions">${button('의견 접수','send','',true)}</div></article>${tickets()}`
}
function monitor(){
 return `<div class="paper filters">${select('노쇼 유예','grace',[5,10,15,20],state.grace,v=>v+'분')}${select('통로 관리','closed',[0,1,2],state.closed,i=>closures[i])}</div>
 <p>예약과 재실 신호는 독립적입니다. 유예 후 빈 방을 직접 확인한 경우에만 해제하세요.</p>
 <div class="grid">${rooms.map((room,r)=>{
  const now=state.bookings.find(b=>b.room===r&&active(state,b))
  const status=diagnosis(state,r)
  const next=state.bookings.filter(b=>live(b)&&b.room===r&&b.start>state.now).sort((a,b)=>a.start-b.start)
  return `<article>${roomName(r)}${access(r)}<strong>${status}</strong><p>${now?spanTime(now)+' · '+now.status:'현재 예약 없음'}</p>
  ${next.map(b=>'<p>예정 '+spanTime(b)+'</p>').join('')}
  ${select('재실 신호','sensor'+r,signals,state.signals[r])}${air(r)}
  ${status==='노쇼 확인 필요'?button('예약 해제 검토','review',state.bookings.indexOf(now)):''}</article>`
 }).join('')}</div>`
}
function render(msg=''){
 el('time').textContent=clock(state.now)
 el('role').textContent=admin?'이용자 보기':'관리자 보기'
 el('title').textContent=admin?'운영 현황':'오늘의 회의실'
 const tabs=admin?['회의실','의견 처리','이력']:['방 찾기','내 예약','길 안내','쾌적성']
 el('tabs').innerHTML=tabs.map((t,i)=>`<button data-cmd="tab" data-id="${i}" aria-pressed="${page===i}">${t}</button>`).join('')
 el('message').textContent=msg
 const views=admin?[monitor,tickets,()=>state.events.map(t=>'<p>'+t+'</p>').join('')||'기록이 없습니다.']:[search,mine,mapView,climate]
 el('view').innerHTML=views[page]();window.refreshStory?.()
 bindBookingStrip()
 window.bindVisitorFlow(msg)
 window.bookingView?.()
}
el('role').onclick=()=>{admin=!admin;page=0;render()}
el('reset').onclick=()=>location.reload()
document.addEventListener('change',e=>{
 const {key}=e.target.dataset,v=e.target.value
 if(!key||key==='kind')return
 if(key.startsWith('sensor')){
  const r=Number(key.slice(6))
  state.signals[r]=v
  logEvent(state,rooms[r].id+'실 신호 · '+v)
 }else if(key==='closed'||key==='grace'){
  state[key]=+v
  logEvent(state,key==='closed'?closures[+v]:'유예 '+v+'분')
 }else if(key==='room')focusRoom=+v
 else filter[key]=key==='gear'?v:+v
 render()
})
document.addEventListener('click',e=>{
 const {cmd,id,min}=e.target.dataset
 if(min){
  advance(state,+min)
  filter.start=Math.max(filter.start,state.now)
  render()
  return
 }
 if(!cmd)return
 const i=+id,b=state.bookings[i]
 let msg=''
 if(cmd==='tab'){
  page=i
  if(!admin&&page===2){
   const current=state.bookings.find(x=>x.mine&&active(state,x))
   if(current){focusRoom=current.room;party=current.people}
  }
 }
 if(cmd==='suggest'){
  const [r,t]=id.split('-').map(Number)
  const reason=availability(state,r,t,filter.duration,filter.n,filter.gear)
  if(reason){render(reason);return}
  filter.start=t
  render(rooms[r].id+'실 · '+clock(t)+' 선택 · 예약 버튼으로 확정하세요.')
  el('view').querySelector('[data-cmd="reserve"][data-id="'+r+'"]').focus()
  return
 }
 if(cmd==='reserve'){
  const {start,duration,n,gear}=filter
  msg=reserve(state,i,start,duration,n,gear)
  if(msg.endsWith('완료')){page=1;focusRoom=i;party=n}
 }
 if(cmd==='change')msg=changeBooking(state,b,e.target.dataset.action)
 if(cmd==='map'||cmd==='guide'){
  focusRoom=cmd==='map'?i:b.room
  party=cmd==='map'?filter.n:b.people
  page=2
 }
 if(cmd==='opinion'){focusRoom=i;page=3}
 if(cmd==='send'){
  const kind=document.querySelector('[data-key=kind]').value
  state.tickets.push({r:focusRoom,kind,at:state.now,status:'접수'})
  msg=logEvent(state,rooms[focusRoom].id+'실 '+kind+' · 접수')
 }
 if(cmd==='handle'){
  const t=state.tickets[i]
  t.status=t.status==='접수'?'처리 중':'처리 완료'
  msg=logEvent(state,rooms[t.r].id+'실 '+t.kind+' · '+t.status)
 }
 if(cmd==='review'){
  const dialog=el('confirm')
  el('question').textContent=rooms[b.room].id+'실 · '+spanTime(b)+' · 미체크인 '+(state.now-b.start)+'분. 현장에서 빈 방임을 확인했나요?'
  dialog.returnValue='no'
  dialog.onclose=()=>{if(dialog.returnValue==='yes')render(changeBooking(state,b,'확인 해제'))}
  dialog.showModal()
  return
 }
 render(msg)
 if(['tab','reserve','opinion','guide','map'].includes(cmd))scrollTo(0,0)
})
render()
