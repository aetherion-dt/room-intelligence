;(()=>{
 const root=document.getElementById('story'),kind=root.dataset.topic,air=kind==='air',people=kind==='people'
 const get=id=>document.getElementById(id)
 const spec=['회의실','인원에 맞는 방을 찾고 빈 시간을 비교하세요.','영국 의회 · 공개 회의 일정','https://committees-api.parliament.uk/','런던 현지 시각 · 전 14일~후 30일 공개 증언 일정 최대 100건. 일정이 없어도 빈 방으로 확정할 수 없습니다.']
 root.innerHTML=`<div id="stSensor" class="st-strip"></div><div class="st-main"><div><canvas id="stCanvas" width="1040" height="612" role="img" aria-label="${spec[0]} 모의 시각화"></canvas><div id="stControls" class="st-line"></div></div>
 <div class="st-guide"><div class="st-label">${spec[0]}　/　가상 체험</div><div class="st-title">${spec[1]}</div>
 <div id="stRead" class="st-kpi"></div><div id="stWhy" class="st-note"></div><div class="st-line" id="stActions"></div></div></div>
 <div class="st-nav"><b id="stStep"></b><span id="stHint" role="status"></span><button id="stBack">이전</button><button id="stNext" class="live">시작</button><button id="stAuto">자동 시연</button></div>
 <details id="stData"><summary><span>${spec[2]}</span><span id="stState">외부 자료</span></summary>
 <div class="st-fine" id="stStamp"></div><div id="stPlot"></div><div class="st-fine">${spec[4]}</div>
 <div class="st-line"><a target="_blank" rel="noopener" href="${spec[3]}">원본 출처 ↗</a><button id="stRefresh">다시 확인</button></div></details>`
 const canvas=get('stCanvas'),c=canvas.getContext('2d')
 c.scale(2,2)
 const ink='#143647',teal='#00796e',rust='#ad5425',gray='#637880',pale='#e9f2f2',blue='#286aa0'
 function rect(x,y,w,h,fill,r=4){c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
 function dot(x,y,r,fill){c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=fill;c.fill()}
 function text(s,x,y,size=18,color=ink,bold=600,align='left'){
  c.font=bold+' '+size+'px system-ui';c.fillStyle=color;c.textAlign=align;c.fillText(s,x,y)
 }
 function line(x,y,u,v,color,width=1){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
 let frame=0,step=-1,interval,anim=0,visible=false,last=0
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let initial=null
 const scene=create()
 const set=(id,val)=>get(id).textContent=val
 function repaint(){
  rect(0,0,520,306,'#eef5f5',0);scene.paint(frame)
 }
 function update(){
  root.hidden=scene.hidden?.()||false
  if(root.hidden){halt();return}
  scene.update();repaint()
 }
 function animate(now){
  anim=0
  if(!visible||document.hidden||reduce.matches||!scene.motion)return
  if(now-last>=65){frame+=Math.min(100,now-last)/1000;last=now;repaint()}
  anim=requestAnimationFrame(animate)
 }
 const start=()=>{if(!anim)anim=requestAnimationFrame(animate)}
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;start()}).observe(canvas)
 document.addEventListener('visibilitychange',start);reduce.addEventListener('change',start)
 function halt(){clearInterval(interval);interval=null;set('stAuto','자동 시연')}
 function take(i){
  step=i
  scene.steps[i][1]()
  update();set('stHint',scene.steps[i][0]);set('stStep',(i+1)+' / '+scene.steps.length)
  set('stNext',i===scene.steps.length-1?'처음부터':'다음')
  get('stBack').disabled=!i
 }
 function advanceTour(){take((step+1)%scene.steps.length)}
 get('stBack').disabled=true;set('stStep','가이드')
 set('stHint','시작을 누르거나 위 화면을 직접 조작하세요. 예시 조건만 바뀝니다.')
 get('stNext').onclick=()=>{halt();advanceTour()}
 get('stBack').onclick=()=>{halt();take(Math.max(0,step-1))}
 get('stAuto').onclick=()=>{
  if(interval)return halt()
  take(0);set('stAuto','시연 정지')
  interval=setInterval(()=>{
   if(document.hidden||!visible)return halt()
   advanceTour();if(step===scene.steps.length-1)halt()
  },3300)
 }
 function manual(e){
  if(e.target.closest('#stAuto,#stBack,#stNext,#stData'))return
  halt()
  if(step!==-1){step=-1;set('stStep','직접 체험');set('stHint','조건이 바뀌었습니다. 현재 결과를 확인하거나 안내를 다시 시작하세요.');get('stBack').disabled=true;set('stNext','다시 시작')}
 }
 for(const ev of ['input','click','change'])document.addEventListener(ev,manual,true)
 window.refreshStory=update
 update()
 window.bookingView?.()

 const dataPanel=get('stData')
 const link=get('stSensor')
 const local=location.origin==='http://127.0.0.1:18749'
 link.remove()
 const status=get('stState'),plot=get('stPlot'),fetchButton=get('stRefresh')
 status.textContent='원본 보기'
 fetchButton.hidden=true
 {
  const note=document.createElement('div')
  note.className='st-fine';dataPanel.append(note)
  note.innerHTML='Contains Parliamentary information licensed under the <a href="https://www.parliament.uk/site-information/copyright-parliament/open-parliament-licence/">Open Parliament Licence v3.0</a>.'
  get('stStamp').textContent='소스에 포함된 reference.py로 공개 일정을 조회하거나 원본 링크를 여세요.'
  const add=(s)=>{const line=document.createElement('div');line.className='st-listed';line.textContent=s;plot.append(line)}
  const fmt=stamp=>new Date(stamp*1000).toISOString().slice(0,16).replace('T',' ')+' UTC'
  if(local){
   const check=document.createElement('button'),box=document.createElement('div')
   check.textContent='공개 일정 조회'
   dataPanel.append(check,box)
   check.onclick=async()=>{
    check.disabled=true;box.textContent='조회 중'
    try{
     const row=await (await fetch('/reference')).json()
     if(!row.ok)throw Error()
     box.textContent='수신 '+fmt(row.received)
     {
      plot.replaceChildren()
      row.values.forEach(([start,end,room])=>add(start.replace('T',' ')+'　'+(room||'회의실 미확정')))
      if(!row.values.length)add('조회 기간에 공개 일정이 없습니다.')
     }
    }catch{box.textContent='자료 수신 실패';if(!air)plot.replaceChildren()}
    finally{check.disabled=false}
   }
  }
 }
function create(){
 const request=new URLSearchParams(location.search).get('room')
 window.selectStoryRoom=i=>{selected=i;update()}
 let selected=rooms.findIndex(r=>r.id===request),entries=[],moveAt=0,prev=540,now=540
 get('stControls').innerHTML='<input id="stStart" type="range" min="540" max="1080" step="5" aria-label="회의 시작 시간 조절">'
 get('stActions').innerHTML='<label>인원 <select id="stPeople"></select></label><label>설비 <select id="stGear"></select></label><div class="st-line" id="stRooms"></div><button id="stOpen" class="live">예약 조건 확인</button><button id="stLater">다음 빈 시간</button>'
 for(let i=1;i<=10;i++)get('stPeople').add(new Option(i+'명',i))
 for(const gear of ['','화상','보드','화면'])get('stGear').add(new Option(gear||'전체',gear))
 if(selected<0)selected=null
 const reason=(i,a=filter.start)=>availability(state,i,a,filter.duration,filter.n,filter.gear)
 function pick(n,gear,start){
  selected=null
  filter.n=n;filter.gear=gear;filter.start=Math.min(1080,Math.max(start,state.now))
  render()
 }
 function later(i){
  if(i==null)return null
  for(let a=filter.start+5;a+filter.duration<=1080;a+=5)if(!reason(i,a))return a
  return null
 }
 for(let i=0;i<rooms.length;i++){
  const b=document.createElement('button')
  b.textContent=rooms[i].id;b.onclick=()=>{selected=i;update()};get('stRooms').append(b)
 }
 get('stPeople').onchange=e=>pick(+e.target.value,filter.gear,filter.start)
 get('stGear').onchange=e=>pick(filter.n,e.target.value,filter.start)
 get('stStart').oninput=e=>{filter.start=+e.target.value;render()}
 get('stLater').onclick=()=>{const a=later(selected);if(a!==null){filter.start=a;render()}}
 get('stOpen').onclick=()=>{
  if(selected==null||reason(selected))return
  const b=document.querySelector('[data-cmd="reserve"][data-id="'+selected+'"]')
  if(b){b.focus({preventScroll:true});b.scrollIntoView({block:'center',behavior:reduce.matches?'instant':'smooth'})}
 }
 canvas.classList.add('st-select')
 canvas.onclick=e=>{
  const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*520/r.width,y=(e.clientY-r.top)*306/r.height
  if(y>=40&&y<268){
   selected=Math.floor((y-40)/38)
   if(x>=99&&x<=463)filter.start=Math.max(state.now,540+Math.round((x-99)/364*108)*5)
   render()
  }
 }
 function values(){
  entries=rooms.map((r,i)=>reason(i))
  const choices=rooms.map((_,i)=>i).filter(i=>!entries[i]).sort((a,b)=>rooms[a].size-rooms[b].size)
  if(selected==null)selected=choices[0]??0
  root.dataset.room=String(selected)
  window.selectBookingRoom?.(selected)
  const room=rooms[selected],why=entries[selected]
  prev=now;now=filter.start;moveAt=frame
  get('stStart').min=state.now;get('stStart').value=filter.start
  get('stPeople').value=filter.n;get('stGear').value=filter.gear
  Array.from(get('stRooms').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)))
  get('stOpen').disabled=!!why
  const alt=later(selected)
  get('stLater').disabled=alt===null
  set('stLater',alt===null?'이후 빈 시간 없음':clock(alt)+'로 이동')
  set('stRead',clock(filter.start)+' · '+room.id+'실 '+room.name+' · '+room.size+'석')
  set('stWhy',(why||'예약 가능 · 여유 '+(room.size-filter.n)+'석')+'. '+(choices.length?'추천 '+choices.filter(i=>rooms[i].size===rooms[choices[0]].size).map(i=>rooms[i].id).join('·')+'실 · 조건을 만족하면서 남는 좌석이 가장 적습니다.':'현재 조건에 맞는 방이 없습니다.')+' 시간표를 눌러 방과 시각을 바꿔 보세요.')
 }
 function paint(f){
  const pos=a=>99+(a-540)/540*364
  for(let h=9;h<=18;h+=3)text(h+'시',pos(h*60),26,17,gray,600,'center')
  const a=prev+(now-prev)*(reduce.matches?1:Math.min(1,(f-moveAt)*3.6))
  for(let i=0;i<6;i++){
   const y=40+i*38
   if(selected===i)rect(5,y,510,36,'#cbe7e4',6)
   text(rooms[i].id,16,y+25,20);text(rooms[i].size+'석',49,y+24,16,gray)
   rect(99,y+6,364,24,'#fff')
   for(let j=1;j<9;j++)line(pos(540+j*60),y+6,pos(540+j*60),y+30,'#d5e3e6')
   for(const b of state.bookings)if(live(b)&&b.room===i)rect(pos(b.start),y+6,pos(b.end)-pos(b.start),24,b.mine?blue:'#8194a3',3)
   rect(pos(a),y+3,Math.max(2,pos(Math.min(1080,a+filter.duration))-pos(a)),30,entries[i]?'#e8965e99':'#009480bd',2)
   text(entries[i]?'×':'○',488,y+25,21,entries[i]?rust:teal,700,'center')
  }
  text('회색  기존 예약',13,294,16,gray);text('○ 예약 가능',193,294,16,teal);text('× 조건 불일치',347,294,16,rust)
 }
 function example(n,gear,start){filter.duration=30;pick(n,gear,start)}
 return {motion:true,hidden:()=>admin||page!==0,paint,update:values,steps:[
 ['3인 회의에 맞는 방을 찾습니다. 선택된 방의 여유 좌석을 확인하세요.',()=>example(3,'',540)],
 ['인원을 7명으로 바꿨습니다. 같은 시간에 정원이 충분한 방만 ○로 표시됩니다.',()=>example(7,'',540)],
 ['화상 설비를 추가하고 시작 시간을 옮겼습니다. 회의실별 기존 예약과 비교하세요.',()=>example(7,'화상',600)],
 ['예약 조건 확인을 누르면 실제 데모의 예약 버튼으로 이동합니다. 시연만으로 예약되지는 않습니다.',()=>example(4,'화상',630)]
 ]}
}

})()
