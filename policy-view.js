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
 const state=r=>r.error?tr('잘못 해제','Wrongly released','誤った解除'):r.release?tr('해제됨','Released','解除'):tr('유지','Kept','維持')
 const pair=p=>plan?[30+(p.x-canvas.width/2)*unit(),-23-(p.y-canvas.height/2)*unit()]:[p[0],-p[1]]
 const unit=()=>Math.min(60/canvas.width,46/canvas.height)
 function locationOf(i){
  if(!plan)return [5+10*i,-3]
  const node=plan.nodes.find(n=>n.kind===ids[i])
  return node?pair(node):null
 }
 function fallback(){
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
  const arrival=r.arrival===null?tr('노쇼','No-show','未入室'):tr('도착 ','Arrival ','到着 ')+'09:'+String(r.arrival).padStart(2,'0')
  const signal=r.offline?tr('센서 장애','Sensor offline','センサー障害'):r.arrival!==null&&r.arrival<=grace?tr('감지','Detected','検知'):tr('감지 없음','No detection','検知なし')
  const line=[roomLabel(r.room)+' '+state(r),peopleText(r.people),arrival,signal]
  if(!locationOf(active))line.push(tr('출입구 없음','No entrance','出入口なし'))
  if(r.error)line.push(routes.length?tr(`대체 좌석까지 모두 ${distance.toFixed(0)} m`,`${distance.toFixed(0)} m to other seats`,`代わりの席まで合計${distance.toFixed(0)} m`):tr('앉을 자리 없음','No seats left','席なし'))
  find('.pvStatus').textContent=line.join(' · ')
  find('.pvNote').textContent=plan?tr('찍은 지점과 통로만 보입니다. 고치려면 2D 도면으로 바꾸세요.','Only placed points and paths are shown. Switch to the 2D plan to edit.','置いた点と通路だけを表示します。編集は2D図面で行います。'):tr('합성 배치입니다. 선은 방을 잃은 사람이 대체 좌석까지 걷는 길, 느낌표는 센서 장애입니다.','Simulated layout. Lines show where people without a room walk to; “!” marks a dead sensor.','合成の配置です。線は部屋を失った人が代わりの席まで歩く道、「!」はセンサー障害です。')
  if(!show)return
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
  score.seats.forEach((s,i)=>{
   const [x,y]=plan?pair(s):[s.x,-s.y]
   const open=plan?i<+el('limit').value:s.available
   const c=s.room===selected?blue:colors[s.room]||(open?0x8aa2b0:0xaa6358)
   plate(x,y,plan?1.6:5,plan?1.4:3,.42,0,c)
   if(s.room)person(x,y,ink)
   else if(!plan&&open)plate(x,y+.7,3,.75,.42,.42,wood)
  })
 }
 find('#pv3').onclick=()=>{show=true;update()}
 find('#pv2').onclick=()=>{show=false;update();if(plan)window.openSection('editing')}
 window.showPolicyView=(p,room,g,block,pace,layout)=>{
  score=p;active=room;grace=g;closed=block;speed=pace;plan=layout
  if(layout!==lastPlan){show=!layout;lastPlan=layout;view?.reset()}
  root.hidden=false
  update()
 }
})()
