'use strict'
;(()=>{
 const root=document.getElementById('policyView')
 if(!root||!window.createSpatial)return
 const title=tr('합성 회의실과 이동 경로','Simulated rooms and walking routes','模擬会議室と移動経路')
 const ids='ABCDEF'
 const map=document.getElementById('map')
 root.innerHTML='<div class="pvHead"><button type="button" id="pv3">3D</button><button type="button" id="pv2">'+tr('2D · 도면','2D · Plan','2D・図面')+'</button><p class="pvStatus" role="status"></p></div><div class="pvBody"><div class="pvHost"></div><p class="pvNote"></p></div>'
 const find=s=>root.querySelector(s),host=find('.pvHost')
 let active=1,show=true,view,lastPlan=null,score,plan,closed,speed,grace
 const choose=i=>window.choosePolicyRoom(i)
 const tint=r=>r.error?0xb84426:r.release?0x0c8069:r.offline?0x895925:0x405f83
 const state=r=>r.error?tr('잘못 취소한 예약','Wrongly released','誤った解除'):r.release?tr('해제됨','Released','解除'):tr('유지','Kept','維持')
 const pair=p=>plan?[30+(p.x-canvas.width/2)*unit(),-23-(p.y-canvas.height/2)*unit()]:[p[0],-p[1]]
 const unit=()=>Math.min(60/canvas.width,46/canvas.height)
 function locationOf(i){
  if(!plan)return [5+10*i,-3]
  const node=plan.nodes.find(n=>n.kind===ids[i])
  return node?pair(node):null
 }
 // Compare identical path positions in the plan and the depth-tested view.
 const playButton=document.createElement('button')
 playButton.type='button'
 playButton.id='pathPlay'
 const scrub=document.createElement('input')
 scrub.type='range'
 scrub.min=0
 scrub.step='.01'
 scrub.id='pathTime'
 scrub.setAttribute('aria-label',tr('출발 후 경과 시간','Time since departure','出発からの経過時間'))
 const readout=document.createElement('output')
 const clock=document.createElement('div')
 clock.className='pathClock'
 clock.append(playButton,scrub,readout)
 find('.pvHead').after(clock)
 const go=document.createElement('button')
 go.type='button'
 go.id='pathJump'
 go.textContent=tr('대체 좌석까지 이동 보기','View the route to a spare seat','代替席への移動を見る')
 el('better').after(go)
 go.onclick=()=>{root.scrollIntoView({block:'center'});playButton.focus({preventScroll:true})}
 let routes=[],duration=0,elapsed=0,frame=0,previous=0,started=false,routeKey
 const rate=8
 const finishText=tr('다시 보기','Replay','リプレイ')
 const playText=tr('이동 재생','Play route','移動再生')
 const walkingColor={B:0x08796b,C:0xba500e,E:0x6e3ba3}
 const sec=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0')
 function point(path){
  let distance=elapsed*speed
  for(let j=1;j<path.points.length;j++){
   const a=path.points[j-1],b=path.points[j]
   const len=Math.hypot(b[0]-a[0],b[1]-a[1])
   if(len>0&&len>=distance)return a.map((v,k)=>v+(b[k]-v)*distance/len)
   distance-=len
  }
  return path.points[path.points.length-1]
 }
 // People on a shared segment occupy a single marker until their routes split.
 function travellers(){
  const groups=new Map()
  for(const path of routes){
   if(elapsed>=path.meters/speed)continue
   const [x,y]=point(path)
   const key=path.room+'-'+x.toFixed(3)+'-'+y.toFixed(3)
   if(!groups.has(key))groups.set(key,{x,y,path,count:0})
   groups.get(key).count++
  }
  return [...groups.values()]
 }
 function transport(){
  playButton.textContent=frame?tr('정지','Pause','停止'):started&&elapsed>=duration&&duration?finishText:playText
  playButton.setAttribute('aria-pressed',String(!!frame))
  scrub.value=elapsed
  scrub.setAttribute('aria-valuetext',sec(elapsed))
  readout.textContent=sec(elapsed)+' / '+sec(duration)+' · '+rate+'×'
 }
 function prepareRoutes(){
  const key=plan?'layout':JSON.stringify([speed,score.paths.map(p=>[p.room,p.points])])
  if(routeKey===key)return
  routeKey=key
  pause()
  started=false
  routes=plan?[]:score.paths
  duration=routes.reduce((m,p)=>Math.max(m,p.meters/speed),0)
  elapsed=duration
  scrub.max=duration
  clock.hidden=go.hidden=!duration
  transport()
 }
 function pause(){
  cancelAnimationFrame(frame)
  frame=0
  transport()
 }
 function paintTime(){
  transport()
  if(show){view?.draw(paint);return}
  const svg=map.querySelector('svg')
  if(!svg)return
  let dots=svg.querySelector('.walkers')
  if(!dots){
   dots=document.createElementNS('http://www.w3.org/2000/svg','g')
   dots.setAttribute('class','walkers')
   dots.setAttribute('pointer-events','none')
   for(const path of routes){
    const dot=document.createElementNS(dots.namespaceURI,'circle')
    dot.setAttribute('stroke','#fff')
    dot.setAttribute('stroke-width','.36')
    const count=document.createElementNS(dots.namespaceURI,'text')
    count.setAttribute('text-anchor','middle')
    count.setAttribute('font-size','2.4')
    count.setAttribute('font-weight','bold')
    count.setAttribute('fill','#fff')
    dots.append(dot,count)
   }
   svg.append(dots)
  }
  const groups=travellers()
  routes.forEach((p,i)=>{
   const dot=dots.children[2*i],label=dots.children[2*i+1]
   const group=groups[i]
   dot.setAttribute('opacity',group?1:0)
   label.setAttribute('opacity',group?.count>1?1:0)
   if(!group)return
   const {x,y,path,count}=group
   dot.setAttribute('cx',x)
   dot.setAttribute('cy',y)
   dot.setAttribute('r',count>1?'1.94':'1.04')
   dot.setAttribute('fill','#'+walkingColor[path.room].toString(16).padStart(6,'0'))
   label.setAttribute('x',x)
   label.setAttribute('y',y+.84)
   label.textContent=count
  })
 }
 function step(now){
  if(document.hidden||!root.getClientRects().length){pause();return}
  elapsed=Math.min(duration,elapsed+Math.max(0,Math.min(now-previous,120))*rate/1000)
  previous=now
  frame=elapsed<duration?requestAnimationFrame(step):0
  paintTime()
  if(!frame)playButton.dispatchEvent(new Event('replayend',{bubbles:true}))
 }
 playButton.onclick=()=>{
  if(frame){pause();return}
  if(!duration)return
  started=true
  if(elapsed>=duration)elapsed=0
  previous=performance.now()
  frame=requestAnimationFrame(step)
  paintTime()
 }
 scrub.oninput=()=>{
  started=true
  elapsed=+scrub.value
  if(duration-elapsed<.01)elapsed=duration
  pause()
  paintTime()
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
 document.addEventListener('sectionshow',()=>{if(frame&&!root.getClientRects().length)pause()})

 function fallback(){
  pause()
  go.hidden=true
  root.hidden=true
  map.classList.remove('pvMode')
  window.showPolicyView=null
 }
 function update(){
  map.classList.toggle('pvMode',show)
  find('.pvBody').hidden=!show
  find('#pv3').setAttribute('aria-pressed',show)
  find('#pv2').setAttribute('aria-pressed',!show)
  const r=score.rows[active],routes=score.paths.filter(a=>a.room===r.room)
  const distance=routes.reduce((m,a)=>m+a.meters,0)
  const arrival=r.arrival===null?tr('오지 않음','No-show','未入室'):tr('도착 ','Arrival ','到着 ')+'09:'+String(r.arrival).padStart(2,'0')
  const signal=r.offline?tr('센서 장애','Sensor offline','センサー障害'):r.arrival!==null&&r.arrival<=grace?tr('감지','Detected','検知'):tr('감지 없음','No detection','検知なし')
  const line=[roomLabel(r.room)+' '+state(r),peopleText(r.people),arrival,signal]
  if(!locationOf(active))line.push(tr('출입구 없음','No entrance','出入口なし'))
  if(r.error)line.push(routes.length?tr(`대체 좌석까지 모두 ${distance.toFixed(0)} m`,`${distance.toFixed(0)} m to other seats`,`代わりの席まで合計${distance.toFixed(0)} m`):tr('앉을 자리 없음','No seats left','席なし'))
  find('.pvStatus').textContent=line.join(' · ')
  find('.pvNote').textContent=!duration&&!plan?tr('모의 배치 · 이동할 대체 좌석이 없습니다.','Simulated layout. There are no routes to alternative seats.','模擬配置です。代替席への移動はありません。'):plan?tr('찍은 지점과 통로만 보입니다. 고치려면 2D 도면으로 바꾸세요.','Only placed points and paths are shown. Switch to the 2D plan to edit.','置いた点と通路だけを表示します。編集は2D図面で行います。'):tr('모의 배치 · 대체 좌석까지의 이동을 출발 시점부터 8배속으로 재생합니다. 느낌표는 센서 장애입니다.','Simulated layout. Replay each route from departure at 8×. “!” marks an offline sensor.','模擬配置です。代替席への経路を出発から8倍速で再生。「!」はセンサー障害です。')
  if(!show){
   if(duration)paintTime()
   return
  }
  if(!view){
   view=window.createSpatial(host,{lang,title,target:[30,-23,0],yaw:-6,pitch:53,span:[81,52],distance:154,panLimit:38,aspect:1.62,mobileAspect:1.18})
   if(!view){fallback();return}
   host.querySelector('canvas').addEventListener('webglcontextlost',fallback,{once:true})
   view.onPick((x,y)=>{
    const hits=Array.from(ids,(_,i)=>({i,p:locationOf(i)})).filter(a=>a.p)
    for(const a of hits)a.d=Math.hypot(x-a.p[0],y-a.p[1])
    const hit=hits.sort((a,b)=>a.d-b.d)[0]
    if(hit&&hit.d<(plan?2:5)){choose(hit.i);return}
    const seat=score.seats.find(s=>{
     const [sx,sy]=plan?pair(s):[s.x,-s.y]
     return s.room&&Math.hypot(x-sx,y-sy)<(plan?1:2.5)
    })
    if(seat)choose(ids.indexOf(seat.room))
   })
  }
  view.draw(paint)
 }
 function paint(g){
  const ink=0x354f66,wood=0xe5bd86,red=0xc74132,blue=0x244cd0
  const plate=(x,y,w,d,h,z,c)=>g.box(x-w/2,y-d/2,z,w,d,h,c)
  function segment(a,b,width,z,color){
   const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)
   if(!len)return
   const u=dy*width/(2*len),v=-dx*width/(2*len)
   g.face([a[0]+u,a[1]+v,z],[b[0]+u,b[1]+v,z],[b[0]-u,b[1]-v,z],[a[0]-u,a[1]-v,z],color)
  }
  function person(x,y,c){
   g.cylinder(x,y,.42,.65,1.15,c,8)
   g.cylinder(x,y,1.57,.49,.73,0xffbc7f,8)
  }
  if(plan){
   const w=canvas.width*unit(),h=canvas.height*unit()
   plate(30,-23,w,h,.4,-.4,0xd8e4e9)
   for(const e of plan.edges)segment(pair(plan.nodes[e.a]),pair(plan.nodes[e.b]),1.1,.04,e.closed?red:0x889fad)
  }else{
   plate(30,-23,66,50,.65,-.65,0xd5e1e6)
   for(const y of [-9,-39])plate(30,y,63,3,.03,0,0xffffff)
   for(const x of [0,30,60]){
    if(x===30&&closed){
     for(let y=10;y<39;y+=3)plate(x,-y,.62,1.8,.16,0,red)
     for(const y of [-10,-38])plate(x,y,3,.32,1.2,0,red)
    }else plate(x,-24,3,30,.03,.01,0xffffff)
   }
   for(const x of [15,45]){
    plate(x,-21.5,24,17,1.4,0,0x98afbb)
    plate(x,-21.5,23.6,16.6,.15,1.4,0xc1cfd5)
    for(let j=-8;j<=8;j+=4)plate(x+j,-21.5,2,12,.1,1.55,0xb2c3cc)
   }
  }
  score.rows.forEach((r,i)=>{
   const pt=locationOf(i)
   if(!pt)return
   const [x,y]=pt,c=tint(r)
   if(plan)g.cylinder(x,y,0,.9,1.6,c)
   else{
    plate(x,y,8,6,.12,0,c)
    plate(x,y+2.9,8,.2,2.6,.12,0xfffaf3)
    plate(x,y+2.72,4,.2,1.4,.94,ink)
    for(const side of [-1,1]){
     plate(x+side*3.9,y,.2,6,1.6,.12,0xf7fafa)
     plate(x+side*2.6,y-2.88,2.8,.24,.9,.12,c)
    }
    plate(x,y,5,1.5,.85,.12,wood)
    for(let j=0;j<r.people;j++){
     const sx=x+(j%3-1)*1.9,sy=y+(j<3?1.5:-1.5)
     plate(sx,sy,1,1,.5,.12,ink)
     if(!r.release&&r.arrival!==null)person(sx,sy,0x1c7890)
    }
    if(r.offline)g.cylinder(x+3.2,y+2.8,2.7,.54,.8,0xff9f23)
    if(i===active)plate(x,y-3.35,8,.4,.28,0,blue)
   }
   g.label(r.room,[x,y,plan?3:host.clientWidth<500?13:8],r.room+(r.offline?' !':''),i===active?state(r):'',c,()=>choose(i),i===active)
  })
  const colors={B:0x007567,C:0xbe5015,E:0x663bae}
  const selected=ids[active]
  const paths=score.paths.slice().sort((a,b)=>Number(a.room===selected)-Number(b.room===selected))
  paths.forEach((a,k)=>{
   const pts=a.points.map(pair)
   for(let j=1;j<pts.length;j++)segment(pts[j-1],pts[j],a.room===selected ? .84 : .52,.22+k*.016,a.room===selected?blue:colors[a.room])
  })
  const walking=new Set()
  for(const path of routes)if(elapsed<path.meters/speed)walking.add(path.seat.id)
  for(const group of travellers()){
   const {path,count}=group,x=group.x,y=-group.y
   if(count>1)g.label('group-'+path.seat.id,[x,y,4.7],peopleText(count),'',walkingColor[path.room])
   g.cylinder(x,y,.34,1.04,.12,0xffffff,12)
   g.cylinder(x,y,.46,.83,.18,walkingColor[path.room],12)
   person(x,y,ink)
  }
  score.seats.forEach((s,i)=>{
   const [x,y]=plan?pair(s):[s.x,-s.y]
   const open=plan?i<+el('limit').value:s.available
   const c=s.room===selected?blue:colors[s.room]||(open?0x8aa2b0:0xaa6358)
   plate(x,y,plan?1.6:5,plan?1.4:3,.42,0,c)
   if(s.room&&!walking.has(s.id))person(x,y,ink)
   else if(!s.room&&!plan&&open)plate(x,y+.7,3,.75,.42,.42,wood)
  })
 }
 find('#pv3').onclick=()=>{show=true;update()}
 find('#pv2').onclick=()=>{show=false;update();if(plan)window.openSection('editing')}
 window.showPolicyView=(p,room,g,block,pace,layout)=>{
  score=p;active=room;grace=g;closed=block;speed=pace;plan=layout
  if(layout!==lastPlan){show=!layout;lastPlan=layout;view?.reset()}
  root.hidden=false
  prepareRoutes()
  update()
 }
})()
