const fieldRequests=new Set()
const roleNames={owner:'건물 운영 요약',desk:'관리실 현황',field:'현장 점검',staff:'직원 회의실',guest:'오늘의 방문'}
const requested=new URLSearchParams(location.search).get('role')
const mode=Object.hasOwn(roleNames,requested)?requested:''
let inspection=null
function setupMode(){
 if(!mode)return
 document.body.classList.add(mode)
 if(mode==='staff'||mode==='desk'){
  const link=document.createElement('a')
  link.href='campus.html?role='+mode
  link.textContent=mode==='staff'?'600실 찾기':'단지 600실'
  el('role').after(link)
 }
 document.title=roleNames[mode]+' · 모의 화면'
 el('role').hidden=true
 if(['owner','field','guest'].includes(mode)){
  el('tabs').hidden=true
  el('reset').parentElement.hidden=true
 }
 if(['owner','guest','staff'].includes(mode))el('confirm').remove()
 if(['owner','field','desk'].includes(mode))advance(state,10)
 if(mode==='guest'){
  focusRoom=3
  reserve(state,3,540,30,3,'')
 }
}
function report(readOnly){
 const busy=state.bookings.filter(b=>active(state,b)).length
 const unresolved=rooms.map((room,r)=>({room,status:diagnosis(state,r)}))
  .filter(x=>!['예약 없음','정상 이용'].includes(x.status))
 const issues=state.tickets.filter(t=>t.status!=='처리 완료').length
 const stats=operations(state)
 // Prior completed days: booked sessions, confirmed no-shows, occupied room-minutes.
 const history=[[24,3,1458],[27,4,1620],[29,2,1944],[26,3,1782],[32,2,2106]]
 return `<div class="metrics"><div>현재 예약<b>${busy} / 6실</b></div><div>노쇼 해제<b>${stats.releases}건</b></div><div>미해결<b>${unresolved.length+issues}건</b></div></div>
 <p><small>오늘 ${clock(state.now)} 기준 · ${readOnly?'읽기 전용':'조치가 필요하면 회의실 탭을 여세요.'}</small></p>
 <div class="split"><article><h2>최근 5영업일 · 합성 기록</h2>
 <p>이용률은 하루 총 3,240실·분 중 실제 사용으로 가정한 시간의 비율입니다.</p>
 <table><caption>오늘 제외 · 예약과 노쇼는 건수</caption><thead><tr><th>일자</th><th>예약</th><th>노쇼</th><th>이용률</th></tr></thead><tbody>
 ${history.map(([count,no,used],i)=>`<tr><th>${5-i}일 전</th><td>${count}</td><td>${no}</td><td><progress aria-label="${5-i}일 전 이용률" max="3240" value="${used}"></progress> ${Math.round(used/32.4)}%</td></tr>`).join('')}</tbody></table>
 <strong>직전 영업일 대비 이용률 +${Math.round((history[4][2]-history[3][2])/32.4)}%p · 노쇼 ${history[3][1]-history[4][1]}건 감소</strong></article>
 <article><h2>미해결 항목</h2>${unresolved.map(x=>'<p>'+x.room.id+'실　'+x.status+'</p>').join('')||'점검 대기 없음'}
 <p>미처리 쾌적성 의견 · ${issues}건</p><small>센서 미상이나 체크인 누락은 노쇼로 확정하지 않습니다.</small></article></div>`
}
function fieldView(){
 const entries=rooms.map((room,r)=>({room,r,status:diagnosis(state,r)}))
  .filter(x=>!['정상 이용','예약 없음'].includes(x.status))
 const item=entries.find(x=>x.r===inspection)
 if(!entries.length)return '<p>점검 완료 · 대기 중인 방이 없습니다.</p>'
 if(!item)return `<h2>점검 대기 · ${entries.length}실</h2>`+entries.map(x=>button(x.room.id+'실　'+x.status+(fieldRequests.has(x.r)?' · 요청 기록됨':'')+'　›','inspect',x.r)).join('')
 const r=item.r
 const i=state.bookings.findIndex(b=>active(state,b)&&b.room===r)
 return `<article>${roomName(r)}<strong>${item.status}</strong><p>${i<0?'예약 없음':spanTime(state.bookings[i])}</p>
 <p>센서 · ${state.signals[r]}</p>
 ${item.status==='노쇼 확인 필요'?button('예약 해제 검토','review',i,true):'<p>재실 여부를 확인하세요. 이 상태에서는 해제할 수 없습니다.</p>'}
 ${fieldRequests.has(r)?'<p>관리실 확인 요청 기록됨</p>':button('관리실 확인 요청','observed',r)}${button('점검 취소','back')}</article>`
}
function guestView(){
 const i=state.bookings.length-1,b=state.bookings[i]
 return `<article><strong>2층 · D실 뜰</strong><h2>오늘 09:00–09:30 · ${b.status}</h2>
 ${live(b)?button(b.status==='예약'?'체크인':'퇴실','change',i,true):'방문이 종료되었습니다.'}</article>`+(live(b)?mapView():'')
}
function repeatTime(b){
 const d=b.end-b.start
 let t=state.now
 while(t+d<=1080&&availability(state,b.room,t,d,b.people,''))t+=5
 return t
}
function staffRepeat(){
 const b=state.bookings.filter(x=>x.mine&&x.status!=='취소').at(-1)
 if(!b)return '<small>첫 예약 후 같은 방과 인원으로 다시 예약할 수 있습니다.</small>'
 const d=b.end-b.start
 const t=repeatTime(b)
 return `<article><strong>최근 이용 · ${rooms[b.room].id}실 · ${b.people}명 · ${d}분</strong><p>${t+d<=1080?button(clock(t)+' 같은 조건 선택','repeat',state.bookings.indexOf(b)):'오늘 가능한 시간이 없습니다.'}</p></article>`
}
