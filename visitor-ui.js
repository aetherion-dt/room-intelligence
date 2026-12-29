'use strict'
// One simulated day. This browser tab keeps it, so the booking and role pages show the same bookings.
const DAY='rooms-day'
let state=newDay(),place=0,party=3
function restore(){
 try{
  const saved=JSON.parse(sessionStorage.getItem(DAY))
  if(embedded||!saved||!Number.isInteger(saved.state?.now)||!Array.isArray(saved.state.bookings)||saved.state.signals?.length!==rooms.length)return false
  state={...newDay(),...saved.state}
  Object.assign(filter,saved.filter)
  return true
 }catch{return false}
}
function keep(){
 if(embedded)return
 try{sessionStorage.setItem(DAY,JSON.stringify({state,filter}))}catch{}
}
const restored=restore()
function startOver(){
 try{sessionStorage.removeItem(DAY)}catch{}
 state=newDay();chosen=null;place=0;party=3
 Object.assign(filter,{start:540,duration:30,n:3,gear:''})
 window.dayReset?.()
 render(tr('처음 상태로 되돌렸습니다.','The day starts again.','最初の状態に戻しました。'))
}
const act=(label,cmd,id='',cls='')=>`<button type="button" data-cmd="${cmd}" data-id="${id}" class="${cls}">${label}</button>`
const pickList=(label,key,list,value,format=String)=>`<label><span>${label}</span><select data-key="${key}">${list.map(v=>`<option value="${v}" ${v===value?'selected':''}>${format(v)}</option>`).join('')}</select></label>`
const roomTitle=r=>`<span class="room">${rooms[r].id}</span><span><b>${say(rooms[r].name)}</b> ${seatsText(rooms[r].size)}</span>`
const spanText=b=>clock(b.start)+'–'+clock(b.end)+' · '+needs(b)
const complaints=['환기가 필요해요','너무 더워요','너무 추워요','먼지가 느껴져요']
const closures=['전체 개방','로비 북쪽 통로 폐쇄','북쪽 통로와 A실 입구 폐쇄']
const mineList=()=>state.bookings.map((b,i)=>({b,i})).filter(x=>x.b.mine).reverse()

// Open a tab, or the fold that holds this part on the role page.
function show(id,text=''){
 const node=el(id)||el('bookings')
 render(text)
 window.openSection(node.id,false)
 if(node.getAttribute('role')!=='tabpanel')return node.scrollIntoView({block:'nearest'})
 history.replaceState(history.state,'','#'+id)
 const bar=document.querySelector('.tabBar'),top=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||0
 if(bar.getBoundingClientRect().top<top)bar.scrollIntoView({block:'start'})
}
// The next moment at which one of these bookings starts, runs out of waiting time or ends.
const nextMoment=list=>list.filter(live).flatMap(b=>[b.start,b.status==='예약'?b.start+state.grace:0,b.end]).filter(t=>t>state.now).sort((a,b)=>a-b)[0]
function clockBar(host,list){
 const next=nextMoment(list)
 host.innerHTML=`<div><small>${tr('모의 시각','Simulated','模擬時刻')}</small> <time>${clock(state.now)}</time></div><div class="actions">${next===undefined?'':act(tr(`다음 상황 ${clock(next)}`,`Next ${clock(next)}`,`次の動き ${clock(next)}`),'until',next)}${act(tr('+5분','+5 min','+5分'),'wait',5)}${act(tr('+15분','+15 min','+15分'),'wait',15)}<button type="button" data-cmd="reset" data-id="" aria-label="${tr('처음으로','Start over','最初から')}" title="${tr('처음으로','Start over','最初から')}"><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M5 5v4h4M5.4 9A5.6 5.6 0 1 1 5 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>`
 for(const b of host.querySelectorAll('[data-cmd=wait]'))b.disabled=state.now>=1080
}

const routeTitle=(r,way)=>tr(`로비 → ${rooms[r].id}실 · ${way.meters} m`,`Lobby → Room ${rooms[r].id} · ${way.meters} m`,`ロビー → ${rooms[r].id}室 · ${way.meters} m`)
const arrival=r=>tr(`${rooms[r].id}실 도착`,`Room ${rooms[r].id}`,`${rooms[r].id}室に到着`)
function bookingCard({b,i},route=true){
 const now=active(state,b),open=live(b),buttons=[]
 let hint=''
 if(b.status==='예약'){
  hint=now?tr('지금 체크인할 수 있습니다.','You can check in now.','今チェックインできます。'):tr(`${clock(b.start)}부터 체크인할 수 있습니다.`,`Check-in opens at ${clock(b.start)}.`,`${clock(b.start)}からチェックインできます。`)
  if(now)buttons.push(act(tr('체크인','Check in','チェックイン'),'체크인',i,'primary'))
  buttons.push(act(tr('시간·방 변경','Change','時間・部屋を変更'),'move',i),act(tr('예약 취소','Cancel booking','予約をキャンセル'),'취소',i))
 }else if(b.status==='체크인'){
  hint=tr(`${clock(b.end)}까지 이용합니다.`,`Yours until ${clock(b.end)}.`,`${clock(b.end)}まで利用できます。`)
  buttons.push(act(tr('퇴실','End meeting','退室'),'퇴실',i,'primary'),act(tr('15분 연장','Extend 15 min','15分延長'),'15분 연장',i))
 }else{
  if(b.status==='취소'&&b.cancelledAt===state.now)buttons.push(act(tr('취소 되돌리기','Undo cancel','キャンセルを取り消す'),'undo',i,'primary'))
  buttons.push(act(tr('같은 조건으로 다시 찾기','Search again','同じ条件で探す'),'repeat',i))
 }
 const way=directions(b.room,state.closed,b.people).door
 if(open&&way&&window.walkBooking&&!window.renderRoles)buttons.unshift(act(tr('3D 입실·퇴실','3D room visit','3D入退室'),'visit',i,'primary'))
 return `<article class="card booking ${open?'':'closed'} ${open&&route?'route':''}" data-booking="${i}" tabindex="-1"><div><header>${roomTitle(b.room)}<em class="${open?'ok':'no'}">${say(b.status)}</em></header>
 <p class="big">${spanText(b)}</p>${hint?`<p>${hint}</p>`:''}<div class="actions">${buttons.join('')}</div>
 ${open&&route?`<h3>${way?routeTitle(b.room,way):tr('입구가 막혀 있습니다','The entrance is blocked','入口が閉鎖されています')}</h3>${way?stepList(way.points,arrival(b.room)):''}${act(tr('통로가 막혔을 때 보기','If a passage is closed','通路が閉鎖されたとき'),'way',i)}</div><div>${planSvg(b.room,{people:b.people})}`:''}</div></article>`
}
function renderMine(){
 const list=mineList()
 for(const host of document.querySelectorAll('#mine .clockBar'))clockBar(host,list.map(x=>x.b))
 const host=el('bookings')
 if(!host)return
 let mapped=false
 host.innerHTML=list.map(x=>{
  const route=live(x.b)&&!mapped
  if(route)mapped=true
  return bookingCard(x,route)
 }).join('')||(host.parentElement.contains(el('finder'))?'':`<div class="card empty"><p>${tr('아직 예약이 없습니다.','No bookings yet.','まだ予約がありません。')}</p>${act(tr('방 찾기','Find a room','部屋を探す'),'find','','primary')}</div>`)
}
function renderWay(){
 const host=el('way')
 if(!host)return
 const {door,paths}=directions(place,state.closed,party),room=rooms[place]
 host.innerHTML=`<div class="card"><div class="fields two">${pickList(tr('목적지','Destination','行き先'),'place',rooms.map((_,i)=>i),place,i=>rooms[i].id+' · '+say(rooms[i].name))}${pickList(tr('통로 상황 (모의)','Passages (simulated)','通路の状況（模擬）'),'closed',[0,1,2],state.closed,i=>say(closures[i]))}</div>
 <div class="route"><div aria-live="polite"><h2>${door?routeTitle(place,door):tr(`${room.id}실 입구가 막혀 있습니다`,`Room ${room.id} is blocked`,`${room.id}室の入口は閉鎖中です`)}</h2>
 ${door?stepList(door.points,arrival(place)):`<p>${paths.length?tr(`${party}명이 앉을 수 있는 대체 좌석입니다. 예약은 그대로이고 좌석은 확보되지 않습니다.`,`Seats for ${peopleText(party)} nearby. The booking stays and the seats are not reserved.`,`${party}人が座れる代替席です。予約はそのままで、席は確保されません。`):tr(`대체 좌석은 4석이라 ${party}명은 다른 방이 필요합니다.`,`Only four seats are free, so ${peopleText(party)} need another room.`,`代替席は4席のため、${party}人には別の部屋が必要です。`)}</p><ul class="steps">${paths.map(a=>`<li>S${a.seat.id-6} · ${a.meters.toFixed(1)} m</li>`).join('')}</ul>${act(tr('다른 방 찾기','Find another room','別の部屋を探す'),'find','','primary')}`}
 <p><small>${tr('굵은 선은 걷는 길, 빨간 점선은 막힌 통로입니다. 지도 위쪽이 북쪽입니다.','The thick line is the walk. Red dashes are closed passages. North is up.','太線は歩く経路、赤い破線は閉鎖中の通路です。地図の上が北です。')}</small></p></div><div>${planSvg(place,{people:party})}</div></div></div>`
}
const ticketRows=staff=>state.tickets.map((t,i)=>({t,i})).reverse().map(({t,i})=>`<li><span><b>${roomLabel(rooms[t.r].id)}</b> ${say(t.kind)} <small>${clock(t.at)}</small></span><em>${say(t.status)}</em>${staff&&t.status!=='처리 완료'?act(t.status==='접수'?tr('처리 시작','Start','対応開始'):tr('처리 완료','Finish','完了'),'handle',i):''}</li>`).join('')
let kind=complaints[0]
function renderComfort(){
 const host=el('comfort')
 if(!host)return
 const room=rooms[place]
 host.innerHTML=`<div class="card"><div class="fields two">${pickList(tr('회의실','Room','会議室'),'place',rooms.map((_,i)=>i),place,i=>rooms[i].id+' · '+say(rooms[i].name))}${pickList(tr('불편한 점','What is wrong','気になる点'),'kind',complaints,kind,say)}</div>
 <p>${tr('공기질 (합성)','Air (simulated)','空気質（合成）')} · CO₂ <b>${room.co2} ppm</b> · PM2.5 <b>${room.pm} µg/m³</b></p>${act(tr('의견 보내기','Send','送信'),'send','','primary')}</div>
 <div class="card"><h2>${tr('보낸 의견','Sent reports','送信した意見')}</h2>${state.tickets.length?`<ul class="rows">${ticketRows(false)}</ul>`:`<p>${tr('아직 보낸 의견이 없습니다.','Nothing sent yet.','まだ送信した意見はありません。')}</p>`}</div>`
}

// Directions and comfort reports open on the room just booked, not on Room A.
function aim(b){
 if(b){place=b.room;party=b.people}
}
// A note above the bottom edge. It never moves the page and fades after a few seconds.
let fading=0
function announce(text){
 const note=el('message')
 clearTimeout(fading)
 note.textContent=text
 note.classList.add('on')
 fading=setTimeout(()=>note.classList.remove('on'),4500)
}
function render(text=''){
 const at=document.activeElement,mark=at?.dataset?.cmd?`[data-cmd="${at.dataset.cmd}"][data-id="${at.dataset.id}"]`:at?.dataset?.key?`[data-key="${at.dataset.key}"]`:''
 const home=mark&&at.closest('[role=tabpanel]')
 if(text)announce(text)
 const count=mineList().filter(x=>live(x.b)).length,tab=el('mineTab')
 if(tab)tab.textContent=tr('내 예약','My bookings','自分の予約')+(count?` ${count}`:'')
 renderFinder();renderMine();renderWay();renderComfort()
 window.renderRoles?.()
 keep()
 if(mark&&!document.contains(at))(home&&document.getElementById(home.id)||document).querySelector(mark)?.focus({preventScroll:true})
}
const commands={
 visit:i=>window.walkBooking(i),
 wait:i=>{advance(state,i);render()},
 until:i=>{advance(state,i-state.now);render()},
 reset:startOver,
 find:()=>show('find'),
 move:(i,b)=>changeDialog(state.bookings[i],b),
 way:i=>{place=state.bookings[i].room;party=state.bookings[i].people;show('way')},
 undo:i=>render(say(undoCancel(state,state.bookings[i]))),
 repeat:i=>{
  const b=state.bookings[i]
  const duration=lengths.find(v=>v>=b.end-b.start)??90
  Object.assign(filter,{duration,n:b.people,gear:b.gear||'',start:Math.max(state.now,Math.min(1080-duration,b.start))})
  chosen=reason(b.room)?null:b.room
  show('find')
 },
 send:()=>{
  state.tickets.push({r:place,kind,at:state.now,status:'접수'})
  render(say(logEvent(state,rooms[place].id+'실 '+kind+' · 접수')))
 },
 handle:i=>{
  const t=state.tickets[i]
  t.status=t.status==='접수'?'처리 중':'처리 완료'
  render(say(logEvent(state,rooms[t.r].id+'실 '+t.kind+' · '+t.status)))
 }
}
for(const action of ['체크인','취소','퇴실','15분 연장'])commands[action]=i=>{
 const b=state.bookings[i],text=say(changeBooking(state,b,action))
 // A working sensor sees the person who just walked in or out. A lost signal stays unknown.
 if(state.signals[b.room]!=='미상'&&['체크인','퇴실'].includes(b.status))state.signals[b.room]=b.status==='체크인'?'재실':'비어 있음'
 render(text)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-cmd]')
 if(b)commands[b.dataset.cmd]?.(+b.dataset.id,b)
})
document.addEventListener('change',e=>{
 const {key}=e.target.dataset,v=e.target.value
 if(key==='place')place=+v
 else if(key==='kind')kind=v
 else if(key==='closed'){state.closed=+v;logEvent(state,closures[+v])}
 else return
 render()
})
document.title=tr('오늘의 회의실','Meeting rooms today','本日の会議室')+' · Aetherion'
{
 const asked=rooms.findIndex(r=>r.id===params.get('room'))
 if(asked>=0){chosen=place=asked}
 else aim(mineList().map(x=>x.b).find(live))
}
if(embedded&&!location.hash)window.openSection('find',false)
if(!window.renderRoles)render()
