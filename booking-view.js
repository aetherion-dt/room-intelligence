'use strict'
;(()=>{
 const param=new URLSearchParams(location.search).get('lang')
 const preferred=(param||document.documentElement.lang||navigator.language).split('-')[0]
 const lang=['ko','en','ja'].includes(preferred)?preferred:'en'
 const tr=(ko,en,ja)=>lang==='ja'?ja:lang==='en'?en:ko
 const title=tr('3D 회의실 배치','3D room layout','3D会議室配置')
 const preview=window!==window.parent&&new URLSearchParams(location.search).get('preview')==='rooms'
 const panel=document.createElement(preview?'div':'details')
 if(window!==window.parent&&document.getElementById('story'))document.documentElement.classList.add('embeddedBooking')
 panel.className='roomScene'
 panel.translate=false
 panel.innerHTML=`<summary>${title} · ${tr('합성 예시','Simulated','模擬図')}</summary>
 <div class="sceneInfo"><select aria-label="${title}"></select><span role="status"></span></div>
 <div class="sceneMount"></div>
 <div class="sceneInfo"><small>${tr('청록은 예약 가능 · 파랑은 선택 · 배치와 가구는 예시입니다.','Teal: available · Blue: selected · Illustrative layout and furniture.','青緑は予約可・青は選択中。配置と家具は例です。')}</small>
 <button type="button">${tr('시간표 보기','View schedule','空き時間を見る')}</button></div>`
 const host=panel.querySelector('.sceneMount'),picker=panel.querySelector('select')
 const story=document.getElementById('story')
 const startLabel=document.createElement('label')
 startLabel.htmlFor='stStart'
 startLabel.translate=false
 startLabel.className='sceneStart'
 const flat=tr('2D 시간표','2D schedule','2D 時間表')
 const toggle=document.createElement('div')
 toggle.className='sceneTabs'
 toggle.translate=false
 const buttons=[title,flat].map((text,i)=>{
  const b=document.createElement('button')
  b.type='button';b.textContent=text
  b.onclick=()=>{panel.open=!i;choose(chosen)}
  toggle.append(b)
  return b
 })
 let view,route,chosen=-1,cards=new Map(),ready=false
 function syncTabs(){
  if(!story||preview)return
  const chart=document.getElementById('stCanvas')
  if(chart)chart.hidden=panel.open
  startLabel.textContent=tr('시작','Start','開始')+' '+clock(filter.start)
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(!panel.open))))
 }
 function select(i){
  if(story&&!preview&&window.selectStoryRoom)window.selectStoryRoom(i)
  else choose(i)
 }
 window.selectBookingRoom=i=>{if(ready&&!preview)choose(i)}
 const reason=i=>availability(state,i,filter.start,filter.duration,filter.n,filter.gear)
 function status(i){
  return ({
   '예약 중복':tr('예약 중복','Conflict','予約重複'),
   '입구 차단':tr('입구 차단','Blocked','入口閉鎖'),
   '조건 불일치':tr('조건 외','Outside filters','条件外'),
   '시간·인원 확인':tr('시간 확인','Check time','時刻を確認')
  })[reason(i)]||tr('예약 가능','Available','予約可')
 }
 function choose(i){
  if(i<0)return
  syncTabs()
  chosen=i
  window.previewBooking?.(i)
  picker.value=i
  route=directions(i,state.closed,filter.n)
  const distance=tr('로비에서 ','Lobby → Room ','ロビーから ')+rooms[i].id+tr('실까지','','室まで')
  panel.querySelector('[role=status]').textContent=document.getElementById('bookingQuick') ? distance+(route.door?' · '+route.door.meters+' m':tr(' · 통행 불가',' · No access',' · 通行不可')) :
   clock(filter.start)+'–'+clock(filter.start+filter.duration)+' · '+status(i)+(route.door?' · '+route.door.meters+' m':tr(' · 통행 불가',' · No access',' · 通行不可'))
  panel.querySelector('button').disabled=!cards.has(i)
  for(const [r,card] of cards)card.classList.toggle('sceneSelected',panel.open&&r===chosen)
  if(!panel.open||!panel.isConnected)return
  if(preview&&!view&&host.querySelector('canvas'))return
  if(!view){
   host.replaceChildren()
   view=window.createSpatial(host,{lang,title,target:[25,-20.5,0],yaw:-9,pitch:51,span:[74,55],distance:118,panLimit:26,aspect:1.52,mobileAspect:1.12})
   if(!view){
    if(preview&&story){
     const chart=document.getElementById('stCanvas')
     const flat=document.createElement('canvas')
     flat.width=chart.width;flat.height=chart.height
     flat.getContext('2d').drawImage(chart,0,0)
     flat.setAttribute('aria-label',chart.getAttribute('aria-label'))
     host.append(flat)
     return
    }
    if(story&&!preview){
     panel.open=false;buttons[0].disabled=true;syncTabs()
    }
    host.textContent=tr('3D를 사용할 수 없습니다. 아래 시간표를 이용하세요.','3D unavailable. Use the schedules below.','3Dを表示できません。下の時間表をご利用ください。')
    return
   }
   view.onPick((x,y)=>{
    const i=route.nodes.slice(7,13).findIndex((p,k)=>
     Math.abs(x-p.x)<=7&&Math.abs(y+p.y-(k<3?4:-4))<=4)
    if(i>=0)select(i)
   })
  }
  view.draw(draw)
 }
 function draw(g){
  const {nodes,edges,door}=route
  const ink=0x315061,teal=0x138173,blue=0x315dce,wood=0xd5ac79
  g.box(-3,-46,-.65,56,51,.62,0xd8e1e4)
  // Door and junction positions follow the visitor route graph. North is +Y.
  function path(a,b,w,z,color){
   const dx=b.x-a.x,dy=a.y-b.y,len=Math.hypot(dx,dy)
   if(!len)return
   const u=w*dy/(2*len),v=-w*dx/(2*len)
   g.face([a.x+u,-a.y+v,z],[b.x+u,-b.y+v,z],[b.x-u,-b.y-v,z],[a.x-u,-a.y-v,z],color)
  }
  for(const e of edges)path(nodes[e.a],nodes[e.b],1.9,.01,e.closed?0xba4939:0xf7fafb)
  if(door)door.points.slice(1).forEach((p,j)=>path(door.points[j],p,.48,.06,blue))
  g.box(2,-23,.03,6,1.6,1.1,wood)
  g.label('entry',[5,-21,1.3],tr('로비','Lobby','ロビー'),'',ink)
  function chair(x,y,side,color){
   g.box(x-.48,y-.46,.06,.96,.92,.56,color)
   g.box(x-.48,y+side*.42-.08,.6,.96,.16,.6,color)
  }
  for(const p of nodes.slice(13))chair(p.x,-p.y,-1,ink)
  for(const p of [[-1,-19],[10,-24],[38,-18],[48,-25],[15,-7],[34,-34]]){
   g.cylinder(...p,.04,.74,1,0xf5f1e8)
   g.cylinder(...p,1,.25,1,wood)
   g.cylinder(...p,1.5,1.05,1.3,0x559d78,8)
  }
  rooms.forEach((room,i)=>{
   const p=nodes[7+i],s=i<3?1:-1,x=p.x,y=-p.y+4*s
   const active=i===chosen,ok=!reason(i)
   const accent=active?blue:ok?teal:0x788490
   g.box(x-7,y-4,0,14,8,.12,active?0xb8d4ff:ok?0xbde5d9:0xe5e8ed)
   for(const side of [-1,1]){
    g.box(x+side*6.9-.1,y-4,.12,.2,8,2.2,0xf6f6f1)
    g.box(x+(side<0?-7:1.2),-p.y-.12,.12,5.8,.24,1,accent)
   }
   g.box(x-7,y+s*3.85-.12,.12,14,.24,2.4,0xf7f7f4)
   g.box(x-2,y+s*3.65-.08,.85,4,.16,1.5,room.gear.includes('화면')?ink:0xc2d2d7)
   const count=room.size/2
   g.box(x-count,y-1,.85,count*2,2,.2,wood)
   for(const side of [-1,1]){
    g.box(x+side*(count-.6)-.15,y-.72,.1,.3,1.44,.75,ink)
    for(let j=0;j<count;j++)chair(x-count+1+j*2,y+side*1.75,side,accent)
   }
   if((i<3)===(chosen<3))g.label('room'+i,[x,y,host.clientWidth<520?(i<3?12:14):9],room.id+' · '+room.size,status(i),accent,()=>select(i),active)
  })
 }
 panel.ontoggle=()=>choose(chosen)
 picker.onchange=()=>select(+picker.value)
 panel.querySelector('button').onclick=()=>{
  const card=cards.get(chosen)
  if(!card)return
  card.scrollIntoView({block:'center'})
  card.querySelector('[data-cmd="reserve"],[data-cmd="suggest"],[data-cmd="map"]')?.focus({preventScroll:true})
 }
 window.bookingView=()=>{
  if(story&&!document.getElementById('stCanvas'))return
  const grid=document.querySelector('#view .bookingStrip ~ .grid')
  if(!grid||!window.createSpatial){
   view?.destroy();view=null;ready=false;panel.open=false;return
  }
  cards=new Map()
  for(const card of grid.querySelectorAll('article')){
   const i=+card.querySelector('[data-cmd="map"]').dataset.id
   cards.set(i,card)
   const b=document.createElement('button')
   b.type='button';b.translate=false;b.textContent='3D'
   b.setAttribute('aria-label',title+' '+rooms[i].id)
   b.onclick=()=>{panel.open=true;select(i);panel.scrollIntoView({block:'nearest'});;(document.querySelector('#bookingQuick select')||picker).focus({preventScroll:true})}
   card.querySelector('.actions:last-child').append(b)
  }
  if(!cards.size&&!story){view?.destroy();view=null;panel.open=false;return}
  const ids=[...cards.keys()]
  if(story&&!preview&&story.dataset.room)chosen=+story.dataset.room
  else if(!cards.has(chosen))chosen=ids.filter(i=>!reason(i)).sort((a,b)=>rooms[a].size-rooms[b].size)[0]??ids[0]
  picker.replaceChildren(...rooms.map((r,i)=>new Option(r.id+' · '+r.size+tr('석',' seats','席')+' · '+status(i),i)))
  if(preview){
   document.documentElement.classList.add('roomPreview')
   if(!panel.isConnected)document.body.prepend(panel)
   panel.open=true
  }else if(story){
   const chart=document.getElementById('stCanvas')
   if(!panel.isConnected){
    chart.before(toggle,panel)
    document.getElementById('stStart').before(startLabel)
   }
   if(!ready)panel.open=true
  }else grid.before(panel)
  ready=true
  choose(chosen)
  if(preview&&!view)document.documentElement.classList.add('flatPreview')
 }
})()
