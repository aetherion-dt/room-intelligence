'use strict'
// The six rooms in 3D and as a floor plan. Room positions, doors and walking routes come from directions().
const PLAN={left:-3,top:-1.5,width:56,height:44}
function routeSteps(points){
 const legs=[]
 points.slice(1).forEach((p,i)=>{
  const from=points[i],dx=p.x-from.x,dy=p.y-from.y,m=Math.hypot(dx,dy)
  if(!m)return
  const last=legs.at(-1)
  if(last&&Math.abs(last.dx*dy-last.dy*dx)<1e-6*m)last.m+=m
  else legs.push({dx:dx/m,dy:dy/m,m})
 })
 return legs.map(({dx,dy,m},i)=>{
  const far=+m.toFixed(1)
  if(i){
   const turn=legs[i-1].dx*dy-legs[i-1].dy*dx
   return turn>0?tr(`오른쪽으로 꺾어 ${far} m`,`Turn right and walk ${far} m`,`右に曲がって${far} m`):tr(`왼쪽으로 꺾어 ${far} m`,`Turn left and walk ${far} m`,`左に曲がって${far} m`)
  }
  const side=Math.abs(dy)<.3?(dx>0?['동쪽','east','東']:['서쪽','west','西']):Math.abs(dx)<.3?(dy<0?['북쪽','north','北']:['남쪽','south','南']):dy<0?(dx>0?['북동쪽','northeast','北東']:['북서쪽','northwest','北西']):dx>0?['남동쪽','southeast','南東']:['남서쪽','southwest','南西']
  return tr(`${side[0]}으로 ${far} m`,`Head ${side[1]}, ${far} m`,`${side[2]}へ${far} m`)
 })
}
const stepList=(points,end)=>`<ol class="steps">${routeSteps(points).map(t=>`<li>${t}</li>`).join('')}<li>${end}</li></ol>`
// here: index of the visitor's position on the route, or undefined for a plain plan.
function planSvg(r,{people=1,here}={}){
 const {nodes,edges,door,paths}=directions(r,state.closed,people)
 const line=(a,b,cls)=>`<path class="${cls}" d="M${a.x} ${a.y}L${b.x} ${b.y}"/>`
 const coords=list=>list.map(p=>p.x+','+p.y).join(' ')
 const seats=!door,lobby=nodes[0].x+(here===undefined?0:tr(6,6.8,6.8))
 const name=door?tr(`로비에서 ${rooms[r].id}실까지 ${door.meters} m 경로`,`Route from the lobby to Room ${rooms[r].id}, ${door.meters} m`,`ロビーから${rooms[r].id}室まで${door.meters} mの経路`):tr('막힌 회의실과 대체 좌석','Blocked room and alternative seats','閉鎖中の会議室と代替席')
 return `<svg class="plan" viewBox="${PLAN.left} ${PLAN.top} ${PLAN.width} ${PLAN.height}" role="img" aria-label="${name}">`+
  edges.filter(e=>e.a<13&&e.b<13).map(e=>line(nodes[e.a],nodes[e.b],e.closed?'shut':'hall')).join('')+
  (seats?edges.filter(e=>e.b>=13).map(e=>line(nodes[e.a],nodes[e.b],'hall thin')).join(''):'')+
  paths.map(p=>`<polyline class="walked" points="${coords(p.points)}"/>`+(here?'':`<polyline class="way" points="${coords(p.points)}"/>`)).join('')+
  (here!==undefined&&door?`<polyline class="way" points="${coords(door.points.slice(here))}"/>`:'')+
  rooms.map((room,i)=>{
   const p=nodes[7+i],y=i<3?p.y-5:p.y-.5,cls=i===r?(door?'goal':'blocked'):''
   return `<g class="${cls}"><rect x="${p.x-6.5}" y="${y}" width="13" height="5.5" rx="1"/><text x="${p.x}" y="${y+3.7}">${room.id} ${i===r?say(room.name):''}</text></g>`
  }).join('')+
  (seats?nodes.slice(13).map((p,i)=>`<g class="${paths.some(a=>a.seat.index===13+i)?'goal':''}"><rect x="${p.x-2.6}" y="${p.y-1.9}" width="5.2" height="3.8" rx=".8"/><text x="${p.x}" y="${p.y+.9}">S${i+1}</text></g>`).join(''):'')+
  `<g class="lobby"><rect x="${lobby-tr(3.4,4.2,4.2)}" y="${nodes[0].y-1.9}" width="${tr(6.8,8.4,8.4)}" height="3.8" rx="1.9"/><text x="${lobby}" y="${nodes[0].y+.9}">${tr('로비','Lobby','ロビー')}</text></g>`+
  (here!==undefined&&door?`<circle class="here" cx="${door.points[here].x}" cy="${door.points[here].y}" r="1.7"/>`:'')+
  `<text class="north" x="52.3" y="21.6">${tr('↑ 북','↑ N','↑ 北')}</text></svg>`
}

;(()=>{
 const box=el('scene')
 if(!box)return
 const fold=box.tagName==='DETAILS'
 const preview=embedded&&params.get('preview')==='rooms'
 const title=tr('3D 회의실 배치','3D room layout','3D会議室配置')
 const host=document.createElement('div'),info=document.createElement('p')
 host.className='sceneMount'
 info.className='sceneKey'
 info.innerHTML=`<span class="k ok">${tr('예약 가능','Free','予約可')}</span><span class="k on">${tr('선택','Selected','選択中')}</span><span class="k no">${tr('예약됨·조건 외','Taken or unsuitable','予約済み・条件外')}</span><small>${tr('배치와 가구는 예시입니다.','Illustrative layout and furniture.','配置と家具は例です。')}</small>`
 let picker,status
 if(preview){
  document.documentElement.classList.add('roomPreview')
  const head=document.createElement('div')
  head.className='sceneInfo'
  head.innerHTML=`<select aria-label="${title}"></select><span role="status"></span>`
  picker=head.querySelector('select')
  status=head.querySelector('span')
  picker.onchange=()=>last.pick(+picker.value)
  document.body.prepend(box)
  box.append(head,host)
 }else box.append(host,info)
 let view,last,route,chosen=0,failed=false
 const label=i=>{
  const why=last.reason(i)
  return why===ownTime?tr('비어 있음','Free','空室'):why==='예약 중복'?tr('예약됨','Taken','予約済み'):why==='입구 차단'?tr('입구 차단','Blocked','入口閉鎖'):why?tr('조건 외','Unsuitable','条件外'):tr('예약 가능','Free','予約可')
 }
 function flat(){
  failed=true
  host.innerHTML=planSvg(chosen)+(preview?'':`<p class="note">${tr('이 기기에서는 3D를 표시할 수 없어 평면도로 보여드립니다.','3D is not available on this device, so a floor plan is shown.','この端末では3Dを表示できないため、平面図を表示します。')}</p>`)
 }
 function paint(){
  if(!last||fold&&!box.open)return
  if(failed)return flat()
  if(!view){
   host.replaceChildren()
   view=window.createSpatial?.(host,{lang,title,target:[25,-20.5,0],yaw:-9,pitch:51,span:[74,55],distance:118,panLimit:26,aspect:1.5,mobileAspect:1.22})
   if(!view)return flat()
   view.onPick((x,y)=>{
    const i=route.nodes.slice(7,13).findIndex((p,k)=>Math.abs(x-p.x)<=7&&Math.abs(y+p.y-(k<3?4:-4))<=4)
    if(i>=0)last.pick(i)
   })
  }
  view.draw(g=>draw(g,route,chosen,last))
 }
 window.showRoom=(i,next)=>{
  last=next;chosen=i
  route=directions(i,state.closed,next.n)
  if(picker){
   picker.replaceChildren(...rooms.map((r,k)=>new Option(r.id+' · '+tr(r.size+'석',r.size+' seats',r.size+'席')+' · '+label(k),k)))
   picker.value=i
   status.textContent=distanceText(i)
  }
  paint()
 }
 if(fold)box.addEventListener('toggle',paint)
 function draw(g,route,chosen,last,visit){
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
  // Draw the alternative wider so a shared leg still shows both routes.
  if(last.alternate!=null&&!preview){
   const other=directions(last.alternate,state.closed,last.n).door
   if(other)other.points.slice(1).forEach((p,j)=>path(other.points[j],p,1.1,.045,teal))
  }
  if(door)door.points.slice(1).forEach((p,j)=>path(door.points[j],p,.48,.06,blue))
  g.box(2,-23,.03,6,1.6,1.1,wood)
  if(!visit)g.label('entry',[5,-21,1.3],tr('로비','Lobby','ロビー'),'',ink)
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
   const active=i===chosen,ok=['',ownTime].includes(last.reason(i))
   const accent=visit?(active?blue:0x899ba6):active?blue:ok?teal:0x788490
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
   if(!visit&&(i<3)===(chosen<3))g.label('room'+i,[x,y,host.clientWidth<520?(i<3?12:14):9],room.id+' · '+room.size,label(i),accent,()=>last.pick(i),active)
  })
  if(visit){
   const {x,y,leg}=visit
   for(let j=1;j<=leg;j++)path(door.points[j-1],door.points[j],.85,.09,teal)
   const goal=door.points.at(-1)
   g.label('destination',[goal.x+(chosen%3===2?-8:8),-goal.y+(chosen<3?6:-6),5],rooms[chosen].id,say(visit.status),blue)
   g.cylinder(x,-y,.14,1.65,.12,0xffffff)
   g.cylinder(x,-y,.27,1.32,.12,0xc5460c)
   g.cylinder(x,-y,.4,.78,2.1,0x973409)
   g.cylinder(x,-y,2.6,.72,1.28,0xffa448)
  }
 }
 window.walkBooking=i=>{
  const b=state.bookings[i]
  if(!b?.mine||!live(b))return
  const map=directions(b.room,state.closed,b.people)
  if(!map.door)return
  const {points,meters}=map.door,end=points.length-1
  const dialog=document.createElement('dialog')
  dialog.className='visit3d'
  dialog.translate=false
  dialog.setAttribute('aria-labelledby','visitTitle')
  dialog.innerHTML=`<header><strong id="visitTitle">${tr('모의 이동','Simulated visit','模擬移動')} · ${rooms[b.room].id} · ${spanText(b)}</strong><button class="dismiss">${tr('닫기','Close','閉じる')}</button></header>
   <div class="visitMap"></div><progress max="${meters}" aria-label="${tr('이동 거리','Distance walked','移動距離')}"></progress>
   <div role="status"></div>
   <div class="visitClock"><div class="visitChoices" role="group" aria-label="${tr('모의 결과 비교','Compare simulated outcomes','模擬結果の比較')}"></div><svg class="visitLine" viewBox="0 0 300 6" preserveAspectRatio="none" aria-hidden="true"><rect width="300" height="6" rx="3" fill="var(--edge)"/><rect class="remaining" height="6" rx="3"/><path class="threshold" stroke="var(--ink)" stroke-width="2"/></svg><div class="visitOutcome" aria-live="polite"></div></div>
   <div class="actions"><button class="back">${tr('뒤로','Back','戻る')}</button><button class="primary"></button></div>`
  document.body.append(dialog)
  dialog.showModal()
  const mount=dialog.querySelector('.visitMap'),next=dialog.querySelector('.primary'),back=dialog.querySelector('.back')
  const scene=window.createSpatial?.(mount,{lang,title:dialog.querySelector('strong').textContent,target:[25,-20.5,0],yaw:-9,pitch:51,span:[74,55],distance:118,panLimit:26,aspect:1.55,mobileAspect:1.15})
  const steps=points.slice(1).map((p,j)=>routeSteps([points[j],p])[0])
  let leg=b.status==='체크인'?end:0,frame=0
  const inside=()=>b.status==='체크인'
  const pos=()=>({...points[leg],y:points[leg].y+(inside()?(b.room<3?-2:2):0)})
  const choices=dialog.querySelector('.visitChoices'),outcome=dialog.querySelector('.visitOutcome')
  const review=Math.max(state.now,b.start+state.grace)
  const canCompare=b.status==='예약'&&review<b.end
  const labels=[tr('현재','Now','現在'),tr('늦은 입실','Late arrival','遅れて入室'),tr('빈방 반환','Release','空室返却')]
  function previewAt(index){
   Array.from(choices.children).forEach((btn,j)=>btn.setAttribute('aria-pressed',String(j===index)))
   const time=index?review:state.now,left=b.end-Math.max(time,b.start)
   const check=diagnosis({...state,now:time},b.room)
   const at=clock(time)+' · '
   let result
   if(b.status==='퇴실')result=tr('퇴실 완료 · 예약 종료','Checked out · booking ended','退室済み・予約終了')
   else if(inside())result=tr(clock(b.end)+'까지 이용 · '+left+'분 남음',left+' min left · ends '+clock(b.end),clock(b.end)+'まで利用可・残り'+left+'分')
   else if(index===1)result=tr('예약이 남아 있다면 '+left+'분 이용 가능','If still booked: '+left+' min available','予約が残っていれば'+left+'分利用可')
   else if(index===2)result=check==='노쇼 확인 필요'
     ?tr('관리자가 빈방을 확인하고 예약을 풀면 '+left+'분 재예약 가능','If staff confirm vacancy and release: '+left+' min free','管理者が空室を確認し返却した場合、'+left+'分予約可')
     :tr('반환 보류','Release on hold','返却保留')+' · '+say(check)
   else if(time<b.start)result=tr(clock(b.start)+'부터 체크인','Check in from '+clock(b.start),clock(b.start)+'から入室可')
   else if(check==='유예 중')result=tr('빈방 확인까지 '+(review-time)+'분 · 예약은 유지됩니다','Vacancy review in '+(review-time)+' min · no auto-release','空室確認まで'+(review-time)+'分・自動返却なし')
   else result=say(check)+' · '+tr('예약 유지 중','Still booked','予約継続中')
   const line=dialog.querySelector('.visitLine'),bar=line.querySelector('.remaining')
   const width=b.status==='퇴실'?0:300*left/(b.end-b.start)
   bar.setAttribute('x',300-width)
   bar.setAttribute('width',width)
   bar.setAttribute('fill',index===2?'var(--warn)':'var(--key)')
   line.querySelector('.threshold').setAttribute('d',canCompare?'M'+(300*state.grace/(b.end-b.start))+' 0v6':'')
   outcome.textContent=at+result
  }
  if(canCompare)labels.forEach((label,j)=>{
   const btn=document.createElement('button')
   btn.type='button'
   btn.dataset.case=j
   btn.textContent=label
   btn.onclick=()=>previewAt(j)
   choices.append(btn)
  })
  function update(from){
   choices.hidden=!canCompare||b.status!=='예약'
   previewAt(0)
   const to=pos(),done=b.status==='퇴실',arrived=leg===end
   const distance=points.slice(1,leg+1).reduce((sum,p,k)=>sum+Math.hypot(p.x-points[k].x,p.y-points[k].y),0)
   dialog.querySelector('progress').value=distance
   const where=inside()?tr('회의실 안','Inside','室内'):arrived?tr('입구','Door','入口'):leg?tr('통로','Hall','通路'):tr('로비','Lobby','ロビー')
   const waiting=arrived&&!done&&!inside()&&!active(state,b)
   const hint=waiting?tr(clock(b.start)+'부터 입실','Check in from '+clock(b.start),clock(b.start)+'から入室可'):arrived?'':steps[leg]
   dialog.querySelector('[role=status]').textContent=[say(b.status),where,distance+' / '+meters+' m',hint].filter(Boolean).join(' · ')
   back.hidden=!leg||inside()||done
   next.textContent=done?tr('완료','Done','完了'):inside()?tr('퇴실','End meeting','退室'):waiting?tr('예약 시간으로 이동','Go to start time','開始時刻へ'):arrived?tr('체크인','Check in','チェックイン'):leg===end-1?tr('입구까지 이동','Walk to door','入口へ進む'):tr('다음 지점','Next stop','次の地点へ')
   if(!scene){mount.innerHTML=planSvg(b.room,{here:leg});return}
   const start=performance.now()
   function tick(time){
    const t=from?Math.min(1,Math.max(0,(time-start)/520)):1
    const at=t===1?to:{x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t}
    scene.draw(g=>draw(g,map,b.room,{reason:()=>''},{...at,leg:t===1?leg:Math.min(leg,from.leg),status:b.status}))
    frame=t<1?requestAnimationFrame(tick):0
   }
   if(matchMedia('(prefers-reduced-motion: reduce)').matches)from=null
   tick(start)
  }
  back.onclick=()=>{if(frame||!leg||inside())return;const from={...pos(),leg};leg--;update(from);if(!leg)next.focus()}
  next.onclick=()=>{
   if(frame)return
   if(!live(b))return dialog.close()
   const from={...pos(),leg}
   if(leg<end)leg++
   else if(!active(state,b)){commands.until(b.start);return update()}
   else commands[inside()?'퇴실':'체크인'](i)
   update(from)
  }
  dialog.querySelector('.dismiss').onclick=()=>dialog.close()
  dialog.onclose=()=>{
   cancelAnimationFrame(frame)
   scene?.destroy()
   dialog.remove()
   document.querySelector('[data-booking="'+i+'"] [data-cmd=visit], [data-booking="'+i+'"].closed')?.focus({preventScroll:true})
  }
  update()
 }
})()
