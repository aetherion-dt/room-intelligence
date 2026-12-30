const $=id=>document.getElementById(id)
const desk=new URLSearchParams(location.search).get('role')==='desk'
const campus=createCampus()
let only=!desk,limit=8,current,serial=0
if(desk){
 $('mode').href='?role=staff';$('mode').firstChild.textContent='입주사 직원 보기'
 $('headline').textContent='단지 예약 현황'
 $('back').href='visitor.html?role=desk'
 $('book').remove()
}
if(!desk){
 const more=$('advanced')
 more.querySelector('summary').firstChild.textContent='방 이름 · 위치 · 설비 '
 more.querySelector('summary').after($('text').closest('label'))
 more.append($('only').closest('.line'))
 const breakdown=document.createElement('details')
 breakdown.id='breakdown'
 breakdown.innerHTML='<summary>동별 예약 현황</summary>'
 $('chart').before(breakdown)
 breakdown.append($('chart'))
 const pick=document.createElement('button')
 pick.id='suggestion'
 pick.setAttribute('aria-haspopup','dialog')
 $('content').insertBefore(pick,breakdown)
}
function options(id,values,format){
 $(id).replaceChildren(...values.map(v=>new Option(format(v),v)))
}
function floors(){
 const max=({A:20,B:32,C:48})[$('tower').value]||48
 options('floor',Array.from({length:max+1},(_,i)=>i),v=>v?v+'층':'전체 층')
}
function reset(){
 $('text').value=$('tower').value=$('gear').value=''
 floors()
 options('start',Array.from({length:36},(_,i)=>540+i*15),clock)
 options('duration',[15,30,45,60,90],v=>v+'분')
 $('duration').value='30'
 options('n',Array.from({length:10},(_,i)=>i+1),v=>v+'명')
 $('n').value='3'
 only=!desk
 draw()
}
function query(){
 const values={}
 for(const id of ['text','tower','gear'])values[id]=$(id).value
 for(const id of ['floor','start','duration','n'])values[id]=+$(id).value
 return values
}
// A room the visitor cannot take only because of an earlier booking of their own is still an empty room.
const vacant=error=>!error||error===ownTime
function draw(extend=false){
 if(!extend)limit=8
 const q=query()
 const list=campus.search(q)
 const available=list.filter(x=>!x.error)
 let shown=only?available:list
 $('only').setAttribute('aria-pressed',only)
 $('summary').textContent='예약 가능 '+available.length+' / '+list.length+'실'
 const conflict=campus.mine.find(b=>live(b)&&q.start<b.end&&q.start+q.duration>b.start)
 if(conflict)$('summary').textContent='내 예약과 시간이 겹쳐요'
 $('order').textContent=clock(q.start)+'–'+clock(q.start+q.duration)+' · '+q.n+'명'
 $('activeFilters').textContent=[q.text,q.tower&&q.tower+'동',q.floor?q.floor+'층':'',q.gear].filter(Boolean).join(' · ')
 $('chart').innerHTML=['A','B','C'].map(t=>{
  const total=list.filter(x=>x.room.tower===t).length
  const free=list.filter(x=>x.room.tower===t&&vacant(x.error)).length
  return `<div><b>${t}동 ${total?free+'/'+total:'—'}</b><progress aria-label="${t}동 예약 가능" aria-valuetext="${total}실 중 ${free}실" max="${total||1}" value="${free}"></progress></div>`
 }).join('')
 renderBoard(q,list,available)
 if(desk&&list.length){
  const here=x=>x.room.id.startsWith(focusFloor)
  shown=[...shown.filter(here),...shown.filter(x=>!here(x))]
 }
 $('reservations').hidden=!campus.mine.length
 $('count').textContent='내 예약 '+campus.mine.length+'건'
 $('mine').innerHTML=campus.mine.map((b,i)=>'<p>예약 완료 · '+campus.inventory[b.room].id+'　'+clock(b.start)+'–'+clock(b.end)+' · '+b.people+'명 <button data-cancel="'+i+'">'+(pendingCancel===b?'취소 확정':'예약 취소')+'</button></p>').join('')
 $('results').innerHTML=shown.slice(0,limit).map(({room:r,error},i)=>
  `<button aria-haspopup="dialog" data-index="${r.index}"><b>${r.id} · ${r.name}</b><strong>${error||(!desk&&i===0?'추천':'가능')} ›</strong>
  <small>${r.tower}동 ${r.floor}층 · ${r.size}인실 · ${r.gear}</small></button>`).join('')||
  '<p class="note">'+(q.start+q.duration>1080?'18시 이전에 끝나도록 시간을 변경하세요.':list.length?'이 시간에는 가능한 방이 없습니다.':'검색어 또는 인원·설비 조건을 변경하세요.')+'</p>'
 if(!desk){
  const first=shown[0]
  const pick=$('suggestion')
  pick.hidden=!first||!!first.error
  if(!pick.hidden){
   const r=first.room
   pick.onclick=()=>inspect(r.index,q)
   pick.innerHTML='<span>'+q.n+'명에게 추천 · '+clock(q.start)+'–'+clock(q.start+q.duration)+'</span><b>'+r.tower+'동 '+r.floor+'층 · '+r.name+'</b><span>'+r.size+'인실 · '+r.gear+' · 여유 '+(r.size-q.n)+'석</span><strong>예약 정보 확인　›</strong>'
  }
 }
 // Offer the next start with a free room, or the last one before it.
 if(only&&(conflict||list.length&&q.start+q.duration<=1080)){
  const note=$('results').querySelector('.note')
  if(note){
   if(conflict)note.textContent=clock(conflict.start)+'–'+clock(conflict.end)+'에 이미 예약했어요. '
   const starts=Array.from($('start').options).map(o=>+o.value),from=conflict?conflict.end:q.start
   const free=start=>campus.search({...q,start}).some(x=>!x.error)
   const slot=starts.find(start=>start>=from&&free(start))??starts.filter(start=>start<from).reverse().find(free)
   if(slot){
    const change=document.createElement('button')
    change.id='otherTime'
    change.textContent=clock(slot)+'부터 가능한 방 찾기 ›'
    change.onclick=()=>{$('start').value=slot;draw();$('suggestion').focus()}
    note.append(change)
   }
  }
 }
 $('more').hidden=limit>=shown.length
}
function inspect(i,q,warning=''){
 const room=campus.inventory[i]
 const error=campus.reason(i,q)
 current={i,q,key:++serial}
 $('room').textContent=room.id+' · '+room.name
 const times=campus.agenda[i].concat(campus.mine.filter(b=>b.room===i)).sort((a,b)=>a.start-b.start)
 $('schedule').innerHTML=`<small>${room.tower}동 ${room.floor}층 · 정원 ${room.size}명 · ${room.gear}</small>
 <h2>${clock(q.start)}–${clock(q.start+q.duration)} · ${q.n}명</h2>
 <details><summary>오늘 예약 ${times.length}건</summary>${times.map(b=>clock(b.start)+'–'+clock(b.end)).join(' · ')}</details>`
 $('note').removeAttribute('data-booked')
 $('note').textContent=warning||error
 $('choices').replaceChildren()
 if(error){
  const later=campus.next(i,q)
  const other=campus.search({...q,text:''}).find(x=>!x.error)?.room
  if(other)$('choices').innerHTML+='<button data-other="'+other.index+'">같은 시간 · '+other.id+'실 보기</button>'
  if(later)$('choices').innerHTML+='<button data-later="'+later+'">같은 방 · '+clock(later)+' 보기</button>'
  if(!other&&!later)$('choices').textContent='오늘 남은 대안이 없습니다. 조건을 바꿔 주세요.'
 }
 if(!desk)$('book').hidden=!!error
 if(!$('detail').open)$('detail').showModal()
 $('close').focus()
}
$('tools').oninput=e=>{if(e.target.id==='tower')floors();draw()}
$('clear').onclick=reset
$('only').onclick=()=>{only=!only;draw()}
$('more').onclick=()=>{
 const prior=limit
 limit+=8
 draw(true)
 $('results').children[prior]?.focus()
}
$('results').onclick=e=>{
 const btn=e.target.closest('button')
 if(btn?.hasAttribute('data-index'))inspect(+btn.dataset.index,query())
}
$('choices').onclick=e=>{
 const {other,later}=e.target.dataset
 if(other)inspect(+other,current.q)
 if(later)inspect(current.i,{...current.q,start:+later})
}
const receipt=document.createElement('button')
receipt.id='viewReceipt'
receipt.type='button'
receipt.className='primary'
receipt.translate=false
receipt.textContent=({en:'My bookings',ja:'予約を確認'})[document.documentElement.lang.split('-')[0]]||'내 예약 확인'
receipt.hidden=true
$('close').after(receipt)
receipt.onclick=()=>{
 $('detail').close()
 const summary=$('reservations').querySelector('summary')
 summary.scrollIntoView({block:'center'})
 summary.focus({preventScroll:true})
}
$('detail').addEventListener('close',()=>{receipt.hidden=true})
$('close').onclick=()=>$('detail').close()
if(!desk)$('book').onclick=()=>{
 if(!current||!$('detail').open)return
 const {i,q,key}=current
 current=null
 const before=campus.mine.length
 const msg=campus.submit(i,q,key)
 if(before===campus.mine.length){inspect(i,q,msg+' · 다시 선택하세요.');return}
 $('book').hidden=true
 $('reservations').open=true
 $('note').dataset.booked='true'
 $('note').textContent=msg
 receipt.hidden=false
 receipt.focus()
 draw()
}

// Inspect a floor without discarding the user's search or personal bookings.
let focusFloor='A-01',pendingCancel=null,removed=null
function renderBoard(q,list,available){
 const scopes=[...new Set(list.map(x=>x.room.id.slice(0,4)))]
 $('board').hidden=!scopes.length
 if(!scopes.length)return
 if(!scopes.includes(focusFloor))focusFloor=(available[0]||list[0]).room.id.slice(0,4)
 const onFloor=campus.inventory.filter(r=>r.id.startsWith(focusFloor))
 const filtered=new Set(list.map(x=>x.room.index))
 options('viewFloor',scopes,s=>s[0]+'동 '+Number(s.slice(2))+'층')
 const pos=scopes.indexOf(focusFloor)
 $('viewFloor').value=focusFloor
 $('beforeFloor').disabled=pos===0
 $('afterFloor').disabled=pos===scopes.length-1
 const best=available.find(x=>x.room.id.startsWith(focusFloor))
 const choices=onFloor.map(r=>{
  const reason=campus.reason(r.index,q)
  const match=filtered.has(r.index)
  const state=!match?'조건 외':reason===ownTime?'비어 있음':reason?'불가':best?.room.index===r.index&&!desk?'추천':'가능'
  return '<button data-room="'+r.index+'" '+(!match?'disabled':'')+' class="'+(!match?'muted':vacant(reason)?'free':'busy')+'"><b>'+r.name+' · '+r.size+'인</b><span>'+state+'</span></button>'
 })
 $('plan').innerHTML=choices.slice(0,3).join('')+'<small>공용 복도　·　모의 배치</small>'+choices.slice(3).join('')
 const eligible=onFloor.filter(r=>filtered.has(r.index))
 const counts=Array.from({length:36},(_,k)=>{
  const start=540+k*15
  return eligible.filter(r=>vacant(campus.reason(r.index,{...q,start}))).length
 })
 const selected=(q.start-540)/15
 const first=Math.min(28,Math.max(0,selected-2))
 $('times').innerHTML=counts.slice(first,first+8).map((n,i)=>{
  const at=first+i
  return '<button data-time="'+at+'" aria-label="'+clock(540+15*at)+' 시작 가능 '+n+'실" aria-pressed="'+(at===selected)+'">'+clock(540+15*at)+'<progress value="'+n+'" max="'+eligible.length+'"></progress><b>'+n+'/'+eligible.length+'</b></button>'
 }).join('')
 $('guide').textContent=clock(q.start)+' · '+q.duration+'분　'+counts[selected]+'/'+eligible.length+'실 가능'
 let alternatives=$('alternatives')
 if(!alternatives){
  alternatives=document.createElement('div')
  alternatives.id='alternatives'
  $('usage').after(alternatives)
 }
 const distance=r=>Math.abs(r.floor-Number(focusFloor.slice(2)))
 const nearby=available.map(x=>x.room).filter(r=>r.id[0]===focusFloor[0]&&!r.id.startsWith(focusFloor))
  .sort((a,b)=>distance(a)-distance(b)||a.size-b.size)
 const target=nearby[0]
 alternatives.replaceChildren()
 if(target){
  const jump=document.createElement('button')
  jump.id='nearby'
  jump.setAttribute('aria-controls','plan')
  jump.textContent=(best?'같은 시각 다른 층':'같은 시각 대안')+' · '+target.id.slice(0,4)+' '+target.name+' '+target.size+'인 ›'
  jump.onclick=()=>{focusFloor=target.id.slice(0,4);draw();$('plan').querySelector('[data-room="'+target.index+'"]').focus()}
  alternatives.append(jump)
 }
 if(desk){
  const paths=document.createElement('div')
  paths.id='floorPaths'
  paths.innerHTML='<div class="line">'+'<a href="https://labs.atrn.ai/demo/building-gym/campus/fleet.html?level='+focusFloor+'" target="_blank" rel="noopener">조명 전력 ↗</a>'+'<a href="https://labs.atrn.ai/demo/occupancy-engine/campus/scale.html?role=desk&amp;level='+focusFloor+'" target="_blank" rel="noopener">재실 범위 ↗</a>'+'</div><small>같은 층 열기 · 시각과 모의 데이터는 별도입니다.</small>'
  alternatives.append(paths)
 }
 const next=counts.findIndex((n,i)=>i>selected&&eligible.some(r=>!campus.reason(r.index,{...q,start:540+i*15})))
 $('quick').hidden=!best&&next<0
 $('quick').textContent=best?(desk?'예약표 열기':best.room.name+' · '+(best.room.size-q.n)+'석 여유 ›'):clock(540+next*15)+'로 이동'
 $('quick').onclick=()=>best?inspect(best.room.index,q):moveTime(next)
 const rows=eligible.map(r=>campus.agenda[r.index].concat(campus.mine.filter(b=>b.room===r.index)))
 const booked=rows.flat().reduce((sum,b)=>sum+b.end-b.start,0)
 $('usage').textContent=desk?'이 층에서 조건에 맞는 방 '+eligible.length+'실 · 09–18시 예약률 '+Math.round(100*booked/(540*eligible.length))+'% · 실제 이용률과 다릅니다':''
}
function moveTime(k){$('start').selectedIndex=k;draw();$('times').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})}
function changeLevel(step){
 const pick=$('viewFloor');pick.selectedIndex+=step;focusFloor=pick.value;draw()
}
$('beforeFloor').onclick=()=>changeLevel(-1)
$('afterFloor').onclick=()=>changeLevel(1)
$('viewFloor').onchange=()=>changeLevel(0)
$('times').onclick=e=>{const b=e.target.closest('button');if(b)moveTime(+b.dataset.time)}
$('plan').onclick=e=>{const b=e.target.closest('button');if(b)inspect(+b.dataset.room,query())}
$('mine').onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const i=+b.dataset.cancel,booking=campus.mine[i]
 if(!booking)return
 if(pendingCancel!==booking){pendingCancel=booking;draw();return}
 removed=campus.mine.splice(i,1)[0];pendingCancel=null
 $('restore').hidden=false;$('restore').textContent=campus.inventory[removed.room].id+' 취소됨 · 되돌리기'
 draw()
}
$('restore').onclick=()=>{
 if(!removed)return
 const q={start:removed.start,duration:removed.end-removed.start,n:removed.people,gear:''}
 if(campus.reason(removed.room,q)){$('restore').textContent='시간이 겹칩니다 · 다시 확인';return}
 campus.mine.push(removed);removed=null;$('restore').hidden=true;draw();$('reservations').open=true
}
const toggle=document.createElement('button')
toggle.id='searchToggle'
$('tools').prepend(toggle)
function fold(close){
 $('tools').classList.toggle('compact',close)
 toggle.setAttribute('aria-expanded',!close)
 toggle.textContent=close?'검색 조건 열기　⌄':'검색 조건 접기　⌃'
}
toggle.onclick=()=>fold(!$('tools').classList.contains('compact'))
fold(desk)

$('trend').open=matchMedia('(min-width:800px)').matches
reset()
const requestedLevel=new URLSearchParams(location.search).get('level')||''
const validLevel=/^[ABC]-[0-9]{2}$/.test(requestedLevel)&&+requestedLevel.slice(2)>0&&+requestedLevel.slice(2)<=({A:20,B:32,C:48})[requestedLevel[0]]
if(validLevel){
 focusFloor=requestedLevel
 draw()
 requestAnimationFrame(()=>$('board').scrollIntoView())
}

const wide=matchMedia('(min-width:800px)')
function adjustPanel(){ $('advanced').open=wide.matches }
wide.addEventListener('change',adjustPanel)
adjustPanel()
$('text').addEventListener('keydown',e=>{
 if(e.key==='Enter'&&!e.isComposing){
  e.preventDefault()
  const target=(!desk&&!$('suggestion').hidden&&$('suggestion'))||$('results').querySelector('button')||$('clear')
  target.focus({preventScroll:true})
  target.scrollIntoView({block:'nearest'})
 }
})
