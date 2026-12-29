'use strict'
// Find a room: the conditions, the hours with free rooms, the answer and the six rooms share one state.
const filter={start:540,duration:30,n:3,gear:''}
let chosen=null
const fmt=(start,length)=>clock(start)+'–'+clock(start+length)
const fits=(i,n=filter.n,gear=filter.gear)=>rooms[i].size>=n&&rooms[i].gear.includes(gear)
const reason=(i,start=filter.start)=>availability(state,i,start,filter.duration,filter.n,filter.gear)
const vacant=(i,start)=>['',ownTime].includes(reason(i,start))
const nextFree=(i,start=filter.start)=>{
 for(let t=start+5;t+filter.duration<=1080;t+=5)if(!reason(i,t))return t
 return null
}
const doorDistance=i=>directions(i,state.closed,1).door?.meters??null
const distanceText=i=>{
 const m=doorDistance(i)
 return m===null?tr('통로가 막힘','No access','通行不可'):tr(`로비에서\u00a0${m}\u00a0m`,`${m}\u00a0m from\u00a0lobby`,`ロビーから${m}\u00a0m`)
}
// One person holds one room at a time. Say which booking is in the way instead of calling a free room taken.
const mineAt=(start,length)=>state.bookings.find(b=>b.mine&&meets(b,start,start+length))
const mineText=b=>tr(`이 시간에 ${rooms[b.room].id}실을 이미 예약했습니다.`,`You already booked Room ${rooms[b.room].id} at this time.`,`この時間は${rooms[b.room].id}室を予約済みです。`)
// The smallest room that fits wins. Among equals the one closer to the lobby does.
function bestRoom(){
 const order=(a,b)=>rooms[a].size-rooms[b].size||(doorDistance(a)??999)-(doorDistance(b)??999)
 const fitting=rooms.map((_,i)=>i).filter(i=>fits(i)).sort(order)
 return fitting.find(i=>!reason(i))??fitting.find(i=>vacant(i))??fitting[0]??null
}
function currentRoom(){
 if(chosen!==null&&!fits(chosen))chosen=null
 return chosen??bestRoom()
}

// Hours of the day with a bar for each five-minute start. Used by the finder and by the change dialog.
function dayStrip(host,label){
 host.classList.add('strip')
 host.innerHTML='<svg aria-hidden="true"></svg><input type="range" min="540" max="1080" step="5">'
 const svg=host.querySelector('svg'),input=host.querySelector('input'),inset=11
 input.setAttribute('aria-label',label)
 let last=null
 function draw(view=last){
  last=view
  const w=host.clientWidth
  if(!view||!w)return
  const {start,length,levels,max,text}=view
  const x=t=>inset+(t-540)/540*(w-2*inset),step=(w-2*inset)/108
  svg.setAttribute('viewBox',`0 0 ${w} 62`)
  svg.innerHTML=`<rect class="base" x="${inset}" y="2" width="${w-2*inset}" height="40"/>`+
   levels.map((n,k)=>{
    if(!n||n===levels[k-1])return ''
    let last=k
    while(levels[last+1]===n)last++
    return `<rect class="free" x="${x(540+k*5)}" y="${42-38*n/max}" width="${step*(last-k+1)}" height="${38*n/max}"/>`
   }).join('')+
   (state.now>540?`<rect class="past" x="${inset}" y="2" width="${x(state.now)-inset}" height="40"/>`:'')+
   `<rect class="span" x="${x(start)}" y="1" width="${Math.max(3,x(Math.min(1080,start+length))-x(start))}" height="42" rx="3"/>`+
   [540,720,900,1080].map(t=>`<text x="${x(t)}" y="58" text-anchor="${t===540?'start':t===1080?'end':'middle'}">${tr(t/60+'시',clock(t),t/60+'時')}</text>`).join('')
  input.value=start
  input.setAttribute('aria-valuetext',text)
 }
 new ResizeObserver(()=>draw()).observe(host)
 return {input,draw}
}
// A booking keeps what the party asked for, so a change or a new search can respect it.
const needs=b=>peopleText(b.people)+(b.gear?' · '+say(b.gear):'')
const lengths=[15,30,45,60,90]
const starts=Array.from({length:108},(_,k)=>540+k*5)

const field=(id,label,options)=>`<label><span>${label}</span><select id="${id}">${options.map(([value,text])=>`<option value="${value}">${text}</option>`).join('')}</select></label>`
el('finder').innerHTML=`<div class="fields">${field('stPeople',tr('인원','People','人数'),Array.from({length:10},(_,i)=>[i+1,peopleText(i+1)]))}${field('stLength',tr('이용 시간','Length','利用時間'),lengths.map(v=>[v,minutesText(v)]))}${field('stGear',tr('설비','Equipment','設備'),['','화면','화상','보드'].map(v=>[v,v?say(v):tr('상관없음','Any','指定なし')]))}</div>
 <div class="when"><button type="button" id="earlier" aria-label="${tr('15분 앞당기기','15 minutes earlier','15分早める')}">‹<span> ${tr('15분','15 min','15分')}</span></button><div><b id="stWhen"></b><small id="stFree"></small></div><button type="button" id="later" aria-label="${tr('15분 늦추기','15 minutes later','15分遅らせる')}"><span>${tr('15분','15 min','15分')} </span>›</button></div>
 <div id="hours"></div><p><small>${tr('막대가 높은 시각일수록 조건에 맞는 빈 방이 많습니다. 끌어서 시작 시각을 고르세요.','Taller bars mean more matching rooms are free. Drag to pick the start.','棒が高い時刻ほど条件に合う空室が多くなります。ドラッグして開始時刻を選びます。')}</small></p>
 <div class="examples"><span>${tr('예시','Try','例')}</span>${[[7,'화상',600],[4,'화상',630],[10,'',540]].map(([n,gear,start])=>`<button type="button" data-try="${n},${gear},${start}">${[peopleText(n),gear&&say(gear),clock(start)].filter(Boolean).join(' ')}</button>`).join('')}<button type="button" id="stAuto"></button></div>`
el('bookingQuick').innerHTML=`<select aria-label="${tr('회의실','Room','会議室')}">${rooms.map((r,i)=>`<option value="${i}">${r.id} · ${tr(r.size+'석',r.size+' seats',r.size+'席')}</option>`).join('')}</select><div aria-live="polite"><b id="stRead"></b><small id="stWhy"></small></div><button type="button" class="primary"></button>`
const strip=dayStrip(el('hours'),tr('시작 시각','Start time','開始時刻'))
strip.input.id='stStart'
const setStart=t=>{filter.start=Math.max(state.now,Math.min(1080-filter.duration,t));renderFinder()}
strip.input.oninput=()=>setStart(+strip.input.value)
el('earlier').onclick=()=>setStart(filter.start-15)
el('later').onclick=()=>setStart(filter.start+15)
el('stPeople').onchange=e=>{filter.n=+e.target.value;renderFinder()}
el('stGear').onchange=e=>{filter.gear=e.target.value;renderFinder()}
el('stLength').onchange=e=>{filter.duration=+e.target.value;setStart(filter.start)}
const examples=Array.from(el('finder').querySelectorAll('[data-try]'))
let demo=0
function tryExample(button){
 const [n,gear,start]=button.dataset.try.split(',')
 Object.assign(filter,{n:+n,gear,duration:30})
 chosen=null
 setStart(+start)
}
function playExamples(on){
 clearInterval(demo);demo=0
 el('stAuto').textContent=on?tr('시연 정지','Stop','停止'):tr('자동 시연','Play all','自動再生')
 if(!on)return
 let k=0
 const next=()=>k<examples.length&&!document.hidden?tryExample(examples[k++]):playExamples(false)
 next()
 demo=setInterval(next,3000)
}
playExamples(false)
el('stAuto').onclick=()=>playExamples(!demo)
for(const b of examples)b.onclick=()=>tryExample(b)
for(const type of ['pointerdown','keydown'])document.addEventListener(type,e=>{if(demo&&!e.target.closest?.('#stAuto'))playExamples(false)})
const quick=el('bookingQuick'),picker=quick.querySelector('select'),confirmButton=quick.querySelector('button')
function pickRoom(i){chosen=i;renderFinder()}
picker.onchange=()=>pickRoom(+picker.value)

// Compare alternatives at the same time without mutating the booking.
const impactPanel=document.createElement('div')
impactPanel.id='roomImpact'
impactPanel.className='roomImpact'
const compareLabel=tr('빈방 비교','Compare free rooms','空室比較')
const impactNote=tr('모의 · 로비 편도 1.2 m/s · 인·분은 일행 합계, 잔여 좌석·분은 빈 좌석 × 예약 시간입니다.','Simulation · One way from lobby at 1.2 m/s. Person-minutes cover the party. Spare seat-minutes = unused seats × duration.','模擬・ロビーから片道1.2 m/s。人分は全員の合計、余り席分は空席数×予約時間です。')
function impactTable(rows,length,n){
 const head=tr(['방','편도 m','보행 인·분','잔여 좌석·분'],['Room','Walk (m)','Person-min','Spare seat-min'],['部屋','片道 m','歩行 人分','余り 席分'])
 return '<table><thead><tr>'+head.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([i,label])=>{
  const v=roomImpact(state,i,length,n)
  return '<tr><th scope="row">'+rooms[i].id+' · '+label+'</th><td>'+(v.meters??'—')+'</td><td>'+(v.personMinutes?.toFixed(2)??'—')+'</td><td>'+v.spareSeatMinutes+'</td></tr>'
 }).join('')+'</tbody></table><small>'+impactNote+'</small>'
}
let alternate=null
function compareRoutes(i){
 if(document.documentElement.classList.contains('roomPreview'))return
 const options=rooms.map((_,k)=>k).filter(k=>k!==i&&!reason(k)).sort((a,b)=>doorDistance(a)-doorDistance(b))
 if(!options.includes(alternate))alternate=options[0]??null
 if(!impactPanel.isConnected)el('scene').append(impactPanel)
 impactPanel.hidden=i===null
 if(i===null)return
 const {duration,n}=filter
 const available=!reason(i)
 impactPanel.innerHTML='<div class="impactActions"><b>'+compareLabel+'</b><select id="compareRoom" aria-label="'+compareLabel+'"></select><button type="button" id="useRoom"></button></div><div class="impactResult" role="status"></div>'
 const select=el('compareRoom'),use=el('useRoom')
 for(const k of options)select.add(new Option(rooms[k].id+' · '+seatsText(rooms[k].size),k))
 select.hidden=use.hidden=alternate===null
 function paint(){
  const rows=[[i,available?tr('선택','Selected','選択'):say(reason(i))]]
  if(alternate!==null){
   select.value=alternate
   use.textContent=tr(rooms[alternate].id+'실 선택','Choose '+rooms[alternate].id,rooms[alternate].id+'室を選択')
   rows.push([alternate,tr('빈방','Free','空室')])
  }
  const note=alternate===null?'<p>'+tr('같은 조건으로 예약할 다른 방이 없습니다.','No other room can be booked for these conditions.','同じ条件で予約できる他の部屋はありません。')+'</p>':''
  impactPanel.lastChild.innerHTML=impactTable(rows,duration,n)+note
 }
 select.onchange=()=>{alternate=+select.value;paint();syncRoom(i)}
 use.onclick=()=>{
  if(alternate===null||reason(alternate))return renderFinder()
  const next=alternate
  alternate=i
  pickRoom(next)
  const target=el('useRoom')
  const focus=target.hidden?picker:target
  focus.focus({preventScroll:true})
 }
 paint()
}
function syncRoom(i){
 window.showRoom?.(i??0,{pick:pickRoom,reason,start:filter.start,duration:filter.duration,n:filter.n,alternate:i===null?null:alternate})
}
function renderFinder(){
 filter.start=Math.max(state.now,filter.start)
 const {start,duration,n,gear}=filter,i=currentRoom()
 const open=rooms.filter((_,r)=>vacant(r)).length
 el('stPeople').value=n;el('stGear').value=gear;el('stLength').value=duration
 el('stWhen').textContent=fmt(start,duration)
 for(const b of examples)b.setAttribute('aria-pressed',String(b.dataset.try===[n,gear,start].join()&&duration===30))
 el('stFree').textContent=open?tr(`${open}실 비어 있음`,`${open} room${open===1?'':'s'} free`,`${open}室が空き`):tr('조건에 맞는 빈 방 없음','No matching room is free','条件に合う空室なし')
 el('earlier').disabled=start<=state.now
 el('later').disabled=start+duration>=1080
 strip.draw({start,length:duration,max:6,levels:starts.map(t=>rooms.filter((_,r)=>vacant(r,t)).length),text:fmt(start,duration)+' · '+el('stFree').textContent})
 for(const option of picker.options)option.disabled=!fits(+option.value)
 picker.value=i??''
 picker.disabled=i===null
 renderAnswer(i)
 renderRooms(i)
 compareRoutes(i)
 syncRoom(i)
}
function renderAnswer(i){
 const {start,duration,n}=filter
 if(i===null){
  el('stRead').textContent=fmt(start,duration)
  el('stWhy').textContent=tr('이 인원과 설비에 맞는 방이 없습니다. 조건을 바꿔 보세요.','No room fits this party and equipment. Change the conditions.','この人数と設備に合う部屋がありません。条件を変えてください。')
  confirmButton.textContent=tr('예약 불가','Unavailable','予約不可')
  confirmButton.disabled=true
  return
 }
 const room=rooms[i],why=reason(i),mine=why===ownTime,next=mine||why==='예약 중복'?nextFree(i):null
 el('stRead').textContent=`${fmt(start,duration)} · ${tr(roomLabel(room.id),room.id,roomLabel(room.id))}`
 el('stWhy').textContent=mine?mineText(mineAt(start,duration)):why?say(why)+(next===null?'':tr(` ${clock(next)}부터 비어 있습니다.`,` Free from ${clock(next)}.`,` ${clock(next)}から空いています。`)):''
 if(!why)el('stWhy').innerHTML=`${room.size===n?tr(`${n}명 · 딱 맞음`,'Exact fit',`${n}人・ちょうど`):tr(`${n}명 · ${room.size-n}석\u00a0남음`,`${room.size-n}\u00a0to\u00a0spare`,`${n}人・${room.size-n}席余り`)} <span>${distanceText(i)}</span>`
 confirmButton.disabled=!!why&&next===null
 confirmButton.textContent=!why?tr('모의 예약','Book demo','模擬予約'):next===null?tr('예약 불가','Unavailable','予約不可'):tr(clock(next)+' 선택',clock(next)+' instead',clock(next)+'を選択')
 confirmButton.onclick=()=>{
  chosen=i
  if(why)return setStart(next)
  const text=reserve(state,i,start,duration,n,filter.gear)
  aim(state.bookings.at(-1))
  chosen=null
  show('mine',say(text))
 }
}
const windowsText=i=>freeWindows(state,i).map(([a,b])=>clock(a)+'–'+clock(b)).join(' · ')||tr('남은 시간 없음','No time left today','残り時間なし')
function roomBar(i){
 const x=t=>(t-540)/540*600
 return `<svg class="dayBar" viewBox="0 0 600 12" preserveAspectRatio="none" aria-hidden="true"><rect class="base" width="600" height="12"/>${state.now>540?`<rect class="past" width="${x(state.now)}" height="12"/>`:''}${state.bookings.filter(b=>live(b)&&b.room===i).map(b=>`<rect class="${b.mine?'mine':'busy'}" x="${x(b.start)}" width="${x(b.end)-x(b.start)}" height="12"/>`).join('')}<rect class="span" x="${x(filter.start)}" width="${x(filter.start+filter.duration)-x(filter.start)}" height="12"/></svg>`
}
function renderRooms(selected){
 el('rooms').innerHTML=`<div class="roomsHead"><span>09–18${tr('시','h','時')}</span><span class="k">${tr('예약됨','Booked','予約済み')}</span><span class="k own">${tr('내 예약','Mine','自分の予約')}</span><span class="k mark">${tr('고른 시간','Your time','選んだ時間')}</span></div><div class="wings">${[0,3].map(first=>`<div>${[0,1,2].map(k=>roomRow(first+k,selected)).join('')}</div>`).join('')}</div>`
}
function roomRow(i,selected){
  const {n,gear,duration}=filter,room=rooms[i]
  const why=reason(i),mine=why===ownTime,next=why==='예약 중복'?nextFree(i):null
  const state_=mine?['ok',tr('비어 있음','Free','空室')]:!why?['ok',tr('예약 가능','Free','予約可')]:why==='예약 중복'?['wait',next===null?tr('오늘 마감','Full today','本日満室'):tr(`${clock(next)}부터`,`from ${clock(next)}`,`${clock(next)}から`)]:
   ['no',why==='입구 차단'?tr('입구 차단','Blocked','入口閉鎖'):room.size<n?tr(room.size+'명까지','up to '+room.size,room.size+'人まで'):tr(say(gear)+' 없음','no '+say(gear).toLowerCase(),say(gear)+'なし')]
  const others=mine||why==='예약 중복'?alternatives(state,i,filter).filter(t=>t!==nextFree(i)):[]
  return `<div class="roomRow ${state_[0]}"><button type="button" data-room="${i}" aria-pressed="${i===selected}" ${fits(i)?'':'disabled'}><span class="room">${room.id}</span><span><b>${say(room.name)}</b> ${seatsText(room.size)}<small>${gearText(room.gear)} · ${distanceText(i)}</small></span><em>${state_[1]}</em>${roomBar(i)}</button>
  ${i===selected?`<div class="roomMore"><p><b>${tr('오늘 빈 시간','Free today','本日の空き')}</b> ${windowsText(i)}</p><p><b>${tr('공기질 (합성)','Air (simulated)','空気質（合成）')}</b> CO₂ ${room.co2} ppm · PM2.5 ${room.pm} µg/m³</p><div class="actions">${others.map(t=>`<button type="button" data-start="${t}">${tr(fmt(t,duration)+' 선택',fmt(t,duration)+' instead',fmt(t,duration)+'を選択')}</button>`).join('')}<button type="button" data-go="way">${tr('길 안내','Directions','道案内')}</button><button type="button" data-go="comfort">${tr('의견 남기기','Report comfort','意見を送る')}</button></div></div>`:''}</div>`
}
el('rooms').onclick=e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.dataset.room){
  const i=+b.dataset.room,bar=e.target.closest('.dayBar')?.getBoundingClientRect()
  chosen=i
  // A tap on the bar also picks that time of day.
  if(bar)setStart(540+Math.round((e.clientX-bar.left)/bar.width*108-filter.duration/10)*5)
  else renderFinder()
  el('rooms').querySelector(`[data-room="${i}"]`).focus({preventScroll:true})
 }else if(b.dataset.start){
  chosen=currentRoom()
  setStart(+b.dataset.start)
 }else{
  place=currentRoom();party=filter.n
  show(b.dataset.go)
 }
}

// Change the room, the time or both. The old slot stays booked until the change is confirmed.
function changeDialog(b,trigger){
 const length=b.end-b.start
 let room=b.room,start=Math.max(b.start,state.now)
 const others={...state,bookings:state.bookings.filter(x=>x!==b)}
 const problem=(r,t)=>availability(others,r,t,length,b.people,b.gear||'')
 const d=document.createElement('dialog')
 d.translate=false
 d.className='moveBooking'
 d.setAttribute('aria-labelledby','moveTitle')
 d.innerHTML=`<h2 id="moveTitle">${tr('예약 변경','Change booking','予約の変更')}</h2><p>${tr('지금 예약','Now','現在の予約')} · ${roomLabel(rooms[b.room].id)} · ${fmt(b.start,length)} · ${needs(b)}</p>
  ${field('moveRoom',tr('회의실','Room','会議室'),rooms.map((r,i)=>[i,r]).filter(([i])=>fits(i,b.people,b.gear||'')).map(([i,r])=>[i,`${r.id} · ${say(r.name)} · ${tr(r.size+'석',r.size+' seats',r.size+'席')}`]))}
  <div class="when"><button type="button" aria-label="${tr('15분 앞당기기','15 minutes earlier','15分早める')}">‹<span> ${tr('15분','15 min','15分')}</span></button><div><b></b><small role="status"></small></div><button type="button" aria-label="${tr('15분 늦추기','15 minutes later','15分遅らせる')}"><span>${tr('15분','15 min','15分')} </span>›</button></div>
  <div class="moveHours"></div>
  <div class="actions"><button type="button">${tr('닫기','Close','閉じる')}</button><button type="button" class="nearest"></button><button type="button" class="primary">${tr('변경 확정','Confirm change','変更を確定')}</button></div>`
 document.body.append(d)
 const [back,ahead,close,nearest,save]=d.querySelectorAll('button'),select=d.querySelector('select')
 const hours=dayStrip(d.querySelector('.moveHours'),tr('바꿀 시작 시각','New start time','変更後の開始時刻'))
 const impact=document.createElement('div')
 impact.className='roomImpact changeImpact'
 impact.setAttribute('role','status')
 d.querySelector('.moveHours').after(impact)
 const same=()=>room===b.room&&start===b.start
 function paint(){
  start=Math.max(state.now,Math.min(1080-length,start))
  const why=problem(room,start)
  impact.hidden=!!why||room===b.room
  impact.innerHTML=impact.hidden?'':impactTable([[b.room,tr('기존','Current','現在')],[room,tr('변경안','Proposed','変更案')]],length,b.people)
  select.value=room
  d.querySelector('.when b').textContent=fmt(start,length)
  d.querySelector('.when small').textContent=why?say(why):same()?tr('지금 예약과 같습니다.','Same as the current booking.','現在の予約と同じです。'):tr('비어 있습니다 · ','Free · ','空いています · ')+distanceText(room)
  hours.draw({start,length,max:1,levels:starts.map(t=>problem(room,t)?0:1),text:fmt(start,length)})
  back.disabled=start<=state.now
  ahead.disabled=start+length>=1080
  save.disabled=!!why||same()
  const free=why?starts.filter(t=>t>=state.now&&!problem(room,t)&&!(room===b.room&&t===b.start)).sort((x,y)=>Math.abs(x-start)-Math.abs(y-start))[0]:undefined
  nearest.hidden=free===undefined
  if(free!==undefined)nearest.textContent=tr(clock(free)+' 선택',clock(free)+' instead',clock(free)+'を選択')
  nearest.onclick=()=>{start=free;paint();save.focus()}
 }
 select.onchange=()=>{room=+select.value;paint()}
 hours.input.oninput=()=>{start=+hours.input.value;paint()}
 back.onclick=()=>{start-=15;paint()}
 ahead.onclick=()=>{start+=15;paint()}
 close.onclick=()=>d.close()
 d.onclose=()=>{d.remove();if(trigger.isConnected)trigger.focus({preventScroll:true})}
 save.onclick=()=>{
  const text=moveBooking(state,b,room,start)
  aim(b)
  d.close()
  show('mine',say(text))
 }
 d.showModal()
 paint()
}
