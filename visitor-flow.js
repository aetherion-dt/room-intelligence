'use strict'
;(()=>{
 const lang=(new URLSearchParams(location.search).get('lang')||document.documentElement.lang).slice(0,2)
 const tr=(ko,en,ja)=>lang==='en'?en:lang==='ja'?ja:ko
 const quick=document.createElement('div')
 quick.id='bookingQuick'
 quick.translate=false
 const story=document.getElementById('story')
 const view=document.getElementById('view')
 const message=document.getElementById('message')
 const chooseLabel=tr('회의실','Room','会議室')
 const bookLabel=tr('모의 예약','Book demo','模擬予約')
 const moveLabel=tr('시간 변경','Change time','時間変更')
 const conflict=tr('예약 중복','Booking conflict','予約重複')
 const fmt=(a,d)=>clock(a)+'–'+clock(a+d)
 function paint(i){
  if(!quick.isConnected||!rooms[i])return
  const {start,duration,n,gear}=filter
  const check=t=>availability(state,i,t,duration,n,gear)
  const reason=check(start)
  const button=quick.querySelector('button')
  const select=quick.querySelector('select')
  if(!select.querySelector('option[value="'+i+'"]')){
   select.add(new Option(rooms[i].id+' · '+rooms[i].size+tr('석',' seats','席'),i))
  }
  select.value=i
  let next=start
  if(reason)while(next+duration<=1080&&check(next))next+=5
  const valid=next+duration<=1080&&!check(next)
  const note=reason==='예약 중복'?conflict:reason==='입구 차단'?tr('입구 차단','Blocked','入口閉鎖'):
   reason==='조건 불일치'?tr('조건 불일치','Outside filters','条件外'):reason?tr('시간 확인','Check time','時間を確認'):tr('예약 가능','Available','予約可')
  quick.querySelector('small').textContent=note+' · '+n+tr('명',n===1?' person':' people','人')
  quick.querySelector('b').textContent=fmt(start,duration)
  button.textContent=!reason?bookLabel:valid?clock(next)+tr(' 선택',' instead','を選択'):tr('예약 불가','Unavailable','予約不可')
  button.disabled=!valid
  button.onclick=()=>{
   if(button.disabled)return
   if(reason){
    const startField=view.querySelector('[data-key=start]')
    startField.value=next
    startField.dispatchEvent(new Event('change',{bubbles:true}))
    window.selectStoryRoom?.(i)
    paint(i)
    quick.querySelector('button').focus({preventScroll:true})
    return
   }
   const target=view.querySelector('[data-cmd="reserve"][data-id="'+i+'"]')
   if(target)target.click()
  }
 }
 window.previewBooking=paint
 window.bindVisitorFlow=msg=>{
  quick.remove()
  const filters=view.querySelector('.filters')
  if(filters&&view.querySelector('.bookingStrip')&&!document.documentElement.classList.contains('roomPreview')){
   quick.innerHTML='<select aria-label="'+chooseLabel+'"></select><div aria-live="polite"><b></b><small></small></div><button type="button" class="primary"></button>'
   const picker=quick.querySelector('select')
   const cards=Array.from(view.querySelectorAll('.grid [data-cmd=map]'),b=>+b.dataset.id)
   if(cards.length){
    const ids=story?rooms.map((_,i)=>i):cards
    ids.forEach(i=>picker.add(new Option(rooms[i].id+' · '+rooms[i].size+tr('석',' seats','席'),i)))
    if(story)story.before(quick)
    else filters.after(quick)
    const best=cards.filter(i=>!availability(state,i,filter.start,filter.duration,filter.n,filter.gear)).sort((a,b)=>rooms[a].size-rooms[b].size)[0]
    paint(story&&story.dataset.room!=null?+story.dataset.room:best??cards[0])
    picker.onchange=()=>{
     const i=+picker.value
     if(story&&window.selectStoryRoom)window.selectStoryRoom(i)
     else window.selectBookingRoom?.(i)
     paint(i)
    }
   }
  }
  message.classList.toggle('bookingOK',!!msg&&/예약 완료|체크인 ·|퇴실 ·|15분 연장 ·|취소 ·/.test(msg))
  for(const card of view.querySelectorAll('[data-booking]')){
   const i=+card.dataset.booking,b=state.bookings[i]
   if(!b?.mine||!live(b))continue
   const location=document.createElement('small')
   location.translate=false
   const {door}=directions(b.room,state.closed,b.people)
   location.textContent=tr('2층 로비에서 ','From level 2 lobby · ','2階ロビーから ')+(door?door.meters+' m':tr('입구 차단','Entrance blocked','入口閉鎖'))
   card.querySelector('h2').after(location)
   if(b.status!=='예약')continue
   const action=document.createElement('button')
   action.translate=false;action.textContent=moveLabel
   action.onclick=()=>move(i,action)
   card.querySelector('.actions').append(action)
  }
 }
 function move(i,trigger){
  const booking=state.bookings[i]
  const duration=booking.end-booking.start
  const allowed=t=>!availability({...state,bookings:state.bookings.filter(b=>b!==booking)},booking.room,t,duration,booking.people,'')
  const d=document.createElement('dialog')
  d.translate=false;d.className='moveBooking';d.setAttribute('aria-label',moveLabel)
  d.innerHTML='<b>'+moveLabel+' · '+rooms[booking.room].id+'</b><p>'+fmt(booking.start,duration)+'</p><select aria-label="'+moveLabel+'"></select><p role="status"></p><div class="actions"><button>'+tr('닫기','Close','閉じる')+'</button><button class="primary">'+tr('변경 확정','Confirm change','変更を確定')+'</button></div>'
  const field=d.querySelector('select'),save=d.querySelector('.primary')
  for(let t=state.now;t+duration<=1080;t+=5)if(t!==booking.start&&allowed(t))field.add(new Option(fmt(t,duration),t))
  if(!field.length){
   save.disabled=field.disabled=true
   d.querySelector('[role=status]').textContent=tr('오늘 다른 빈 시간이 없습니다.','No other times today.','本日は他に空きがありません。')
  }
  d.querySelector('button').onclick=()=>d.close()
  d.onclose=()=>{d.remove();if(trigger.isConnected)trigger.focus({preventScroll:true})}
  save.onclick=()=>{
   const t=+field.value
   if(!field.value||state.bookings[i]!==booking||booking.status!=='예약'||!allowed(t)){
    d.querySelector('[role=status]').textContent=conflict
    return
   }
   const before=fmt(booking.start,duration)
   booking.start=t;booking.end=t+duration
   d.close()
   render(logEvent(state,rooms[booking.room].id+' · '+moveLabel+' · '+before+' → '+fmt(t,duration)))
   message.classList.add('bookingOK')
   message.scrollIntoView({block:'nearest'})
  }
  document.body.append(d);d.showModal()
 }
})()
