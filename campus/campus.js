const $=id=>document.getElementById(id)
const desk=new URLSearchParams(location.search).get('role')==='desk'
const campus=createCampus()
let only=!desk,limit=8,current,serial=0
if(desk){
 $('headline').textContent='단지 예약 현황'
 $('back').href='visitor.html?role=desk'
 $('book').remove()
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
function draw(extend=false){
 if(!extend)limit=8
 const q=query()
 const list=campus.search(q)
 const available=list.filter(x=>!x.error)
 const shown=only?available:list
 $('only').setAttribute('aria-pressed',only)
 $('summary').textContent='예약 가능 '+available.length+' / '+list.length+'실'
 $('order').textContent=clock(q.start)+'–'+clock(q.start+q.duration)+' · '+q.n+'명'
 $('activeFilters').textContent=[q.tower&&q.tower+'동',q.floor?q.floor+'층':'',q.gear].filter(Boolean).join(' · ')
 $('chart').innerHTML=['A','B','C'].map(t=>{
  const total=list.filter(x=>x.room.tower===t).length
  const free=available.filter(x=>x.room.tower===t).length
  return `<div><b>${t}동 ${total?free+'/'+total:'—'}</b><progress aria-label="${t}동 예약 가능" aria-valuetext="${total}실 중 ${free}실" max="${total||1}" value="${free}"></progress></div>`
 }).join('')
 $('reservations').hidden=!campus.mine.length
 $('count').textContent='내 예약 '+campus.mine.length+'건'
 $('mine').innerHTML=campus.mine.map(b=>'<p>예약 완료 · '+campus.inventory[b.room].id+'　'+clock(b.start)+'–'+clock(b.end)+' · '+b.people+'명</p>').join('')
 $('results').innerHTML=shown.slice(0,limit).map(({room:r,error},i)=>
  `<button aria-haspopup="dialog" data-index="${r.index}"><b>${r.id} · ${r.name}</b><strong>${error||(!desk&&i===0?'추천':'가능')} ›</strong>
  <small>${r.tower}동 ${r.floor}층 · ${r.size}인실 · ${r.gear}</small></button>`).join('')||
  '<p class="note">'+(q.start+q.duration>1080?'18시 이전에 끝나도록 시간을 변경하세요.':list.length?'가능한 방이 없습니다. 빈 방만 필터를 끄면 대체 시간을 볼 수 있습니다.':'검색어 또는 인원·설비 조건을 변경하세요.')+'</p>'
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
 if(btn)inspect(+btn.dataset.index,query())
}
$('choices').onclick=e=>{
 const {other,later}=e.target.dataset
 if(other)inspect(+other,current.q)
 if(later)inspect(current.i,{...current.q,start:+later})
}
$('close').onclick=()=>$('detail').close()
if(!desk)$('book').onclick=()=>{
 if(!current||!$('detail').open)return
 const {i,q,key}=current
 current=null
 const before=campus.mine.length
 const msg=campus.submit(i,q,key)
 if(before===campus.mine.length){inspect(i,q,msg+' · 다시 선택하세요.');return}
 $('book').hidden=true
 $('note').textContent=msg
 $('close').focus()
 draw()
}
reset()

const wide=matchMedia('(min-width:800px)')
function adjustPanel(){ $('advanced').open=wide.matches }
wide.addEventListener('change',adjustPanel)
adjustPanel()
$('text').addEventListener('keydown',e=>{
 if(e.key==='Enter'&&!e.isComposing){
  e.preventDefault()
  const target=$('results').querySelector('button')||$('clear')
  target.focus({preventScroll:true})
  target.scrollIntoView({block:'nearest'})
 }
})
