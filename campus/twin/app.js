'use strict'
function startTwin(){
const $=id=>document.getElementById(id),names=['B1','1F','2F','3F']
const spaces=floors.flatMap((floor,f)=>floor.map(r=>({...r,f})))
const rooms=spaces.filter(r=>[1,4,7,52,59,60,75,78,90,94,106,109].includes(r.id))
const canvas=document.querySelector('canvas'),g=canvas.getContext('2d')
let selected=rooms[7],level=-1,paths=[],timer,tone,release=false
const label=r=>names[r.f]+' · R'+r.id
for(const r of rooms)$('room').add(new Option(label(r),r.id))
for(let n=0;n<=12;n++)$('ble').add(new Option(n+'대',n))
const camera=window.attachOrbit(canvas,{
 lang:new URLSearchParams(location.search).get('lang')||document.documentElement.lang,
 after:$('scene'),onChange:draw,
 onPick(x,y){
  const u=x*canvas.width/canvas.clientWidth,v=y*canvas.height/canvas.clientHeight
  const hit=paths.slice().reverse().find(([p])=>g.isPointInPath(p,u,v))
  if(hit)select(hit[1],hit[1].f)
 }
})
// This canvas projects orthographically and consumes only screen transforms.
camera.bar.querySelector('[data-orbit="projection"]')?.remove()
// Fixed world pivots and radial bounds keep every bearing at one magnification.
const frames=new Map()
for(const f of [-1,0,1,2,3]){
 const list=spaces.filter(r=>f<0||r.f===f)
 const points=list.flatMap(r=>r.p)
 const middle=i=>{
  const values=points.map(p=>p[i])
  return (Math.min(...values)+Math.max(...values))/2
 }
 const cx=middle(0),cy=middle(1)
 const radius=Math.max(...points.map(([x,y])=>Math.hypot(x-cx,y-cy)))
 frames.set(f,{list,cx,cy,radius,height:f<0?57:3})
}
function draw(){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,devicePixelRatio)
 if(!w||!h)return
 canvas.width=w*d;canvas.height=h*d;g.scale(canvas.width/w,canvas.height/h)
 const v=camera.read(),angle=-.54-v.azimuth
 const c=Math.cos(angle),s=Math.sin(angle),multi=level<0
 const {list,cx,cy,radius,height}=frames.get(level)
 const pitch=Math.min(multi ? .72 : 1.32,Math.max(.22,Math.asin(.48)+v.elevation))
 const tilt=Math.sin(pitch),rise=Math.cos(pitch)/Math.sqrt(1-.48**2)
 const scale=v.scale*Math.min((w-74)/(2*radius),(h-18)/(radius*.96+height))
 function project([x,y],z){
  x-=cx;y-=cy
  return [x*c-y*s,(x*s+y*c)*tilt-(z-height/2)*rise]
 }
 function xy(p,z){
  const [x,y]=project(p,z)
  return [(w+24)/2+v.dx+x*scale,h/2+v.dy+y*scale]
 }
 const dark=document.documentElement.dataset.theme==='dark'
 const path=ps=>{let a=new Path2D();ps.forEach(([x,y])=>a.lineTo(x,y));a.closePath();return a}
 function fill(a,color,stroke,width=.65){g.fillStyle=color;g.fill(a);g.strokeStyle=stroke;g.lineWidth=width;g.stroke(a)}
 const wash=g.createLinearGradient(0,0,0,h)
 wash.addColorStop(0,dark?'#172f43':'#eef5f7');wash.addColorStop(1,dark?'#0d1e2a':'#d8e6ec')
 g.fillStyle=wash;g.fillRect(0,0,w,h)
 g.save()
 g.strokeStyle='#8bafbf30';g.lineWidth=.7
 for(let n=-100;n<=100;n+=5){
  g.beginPath();g.moveTo(...xy([n,-100],0));g.lineTo(...xy([n,100],0))
  g.moveTo(...xy([-100,n],0));g.lineTo(...xy([100,n],0));g.stroke()
 }
 g.restore()
 paths=[]
 for(const r of list.sort((a,b)=>a.f-b.f||project(a.mid,0)[1]-project(b.mid,0)[1])){
  const z=multi?r.f*18:0,high=r.id===selected.id,active=rooms.some(v=>v.id===r.id)
  const base=r.p.map(p=>xy(p,z)),top=r.p.map(p=>xy(p,z+(high?3:1.1)))
  for(let i=1;i<base.length;i++)fill(path([base[i-1],base[i],top[i],top[i-1]]),high?'#244758':'#b9cbd6','#9db4c1')
  const face=path(top)
  const mark=$('controls').hidden?null:priorityColors.get(r.id)
  fill(face,mark||(high?tone:active?'#81d7bf':'#f7fafc'),high?'#163951':'#8ba7b6',high?1.8:.8)
  if(active)paths.push([face,r])
  if(!multi&&active&&!high&&w>360){g.fillStyle='#132e43';g.font='bold 11px system-ui';g.textAlign='center';g.fillText('R'+r.id,...xy(r.mid,z+1.6))}
 }
 const [x,y]=xy(selected.mid,(multi?selected.f*18:0)+3)
 const glow=g.createRadialGradient(x,y,2,x,y,23)
 glow.addColorStop(0,$('controls').hidden?tone:priorityColors.get(selected.id)||tone);glow.addColorStop(1,'transparent')
 g.fillStyle=glow;g.fillRect(x-23,y-23,46,46)
 const px=Math.max(46,Math.min(w-46,x+(x>w/2?-53:53))),py=y<46?y+30:y-30
 g.save();g.lineWidth=1.6;g.strokeStyle='#0e3c50';g.beginPath();g.moveTo(x,y);g.lineTo(px,py);g.stroke()
 g.beginPath();g.roundRect(px-40,py-12,80,24,7);g.fillStyle='#0e3c50';g.fill()
 g.fillStyle='white';g.font='bold 12px system-ui';g.textAlign='center';g.textBaseline='middle'
 g.fillText(label(selected),px,py);g.restore()
 g.beginPath();g.arc(x,y,6,0,2*Math.PI);g.fillStyle='#172e42';g.fill();g.strokeStyle='white';g.lineWidth=2;g.stroke()
}
// Independent simulated bookings share the clock, never archive samples.
const profiles=new Map(rooms.map(r=>{
 const mode=r===selected?'empty':r.id===1?'loss':r.id===52?'ble':'meeting'
 return [r.id,{mode,devices:{empty:0,loss:0,ble:1,meeting:3}[mode],link:'normal',links:[],release:false}]
}))
const queue=document.createElement('div')
queue.id='reviewRooms'
queue.setAttribute('translate','no')
$('controls').prepend(queue)
const lang=(new URLSearchParams(location.search).get('lang')||document.documentElement.lang).split('-')[0]
const tr=(ko,en,ja)=>lang==='en'?en:lang==='ja'?ja:ko
function evaluateRoom(r,t,p){
 const signals=sample(p.mode,t,r.area,p.devices,hourlyCO2[10])
 const network=FixtureBLE.simulate('R'+r.id,['L1','L2','L3','L4'],signals.people,signals.ble,p.link)
 // A repaired feed cannot backfill confirmed vacancy.
 if(p.onlineAt!=null)signals.emptyMinutes=Math.min(signals.emptyMinutes,Math.max(0,t-p.onlineAt))
 if(p.repair)signals.emptyMinutes=Math.min(signals.emptyMinutes,Math.max(0,t-p.repair.at))
 const result=decide({...signals,ble:network.heard})
 if(network.hold&&network.online<4&&!signals.people){
  result.candidate=false;result.light=null;result.status='신호 누락'
 }
 return {signals,network,result}
}
const priorityColors=new Map()
const queueHeading=document.createElement('strong')
const queueList=document.createElement('div')
queueList.className='reviewList'
queue.append(queueHeading,queueList)
const checkButtons=new Map()
function review(t){
 const checks=[]
 priorityColors.clear()
 for(const r of rooms){
  const p=profiles.get(r.id)
  if(p.release){priorityColors.set(r.id,'#b6bdc7');continue}
  const {signals,network,result}=evaluateRoom(r,t,p)
  const elapsed=signals.emptyMinutes,remaining=10-elapsed
  let rank,reason
  if(signals.people==null){
   rank=0;reason=tr('센서 단절 · 해제 보류','Sensor offline · Hold','センサー断 · 解除保留')
  }else if(network.online<4){
   rank=0;reason=tr('수신망 점검','Check receivers','受信確認')+' '+network.online+'/4'
  }else if(result.status==='현장 확인'){
   rank=1;reason=tr('공실·기기 신호 상충','Conflicting signals','空室・機器信号矛盾')
  }else if(result.candidate){
   rank=2;reason=tr('공실 '+elapsed+'분 · 현장 확인','Vacant '+elapsed+' min · Verify','空室'+elapsed+'分 · 要確認')
  }else if(signals.people===0){
   rank=3
   const until=t+remaining
   reason=until<60?tr('확인 예정 ','Recheck ','再確認 ')+stamp(until):tr('종료 전 확인 불가','Too late to verify','終了前に確認不可')
  }else continue
  const color=['#ff957e','#ff957e','#ffca65','#82b8fb'][rank]
  priorityColors.set(r.id,color)
  checks.push({r,rank,reason,elapsed,remaining,color})
 }
 checks.sort((a,b)=>a.rank-b.rank||(a.rank>=2?b.elapsed-a.elapsed:0)||a.r.id-b.r.id)
 const wait=checks.filter(c=>c.rank===3).length
 queueHeading.textContent=tr('모의 예약','Simulated','模擬予約')+' · '+stamp(t)+'  /  '+tr('지금 확인 ','Check now ','要確認 ')+(checks.length-wait)+' · '+tr('대기 ','Wait ','待機 ')+wait
 const keep=new Set(checks.map(c=>c.r.id))
 for(const [id,b] of checkButtons)if(!keep.has(id))b.remove()
 checks.forEach(({r,rank,reason,elapsed,remaining,color},i)=>{
  let b=checkButtons.get(r.id)
  if(!b){
   b=document.createElement('button')
   b.type='button';b.dataset.review=r.id
   b.innerHTML='<b></b><span></span><em></em><progress max="10" aria-hidden="true"></progress>'
   b.onclick=()=>{
    camera.reset()
    select(r,r.f)
    const rect=$('scene').getBoundingClientRect()
    if(rect.bottom<36||rect.top>innerHeight)$('scene').scrollIntoView({block:'nearest'})
   }
   checkButtons.set(r.id,b)
  }
  b.setAttribute('aria-pressed',r.id===selected.id)
  b.dataset.priority=rank
  b.firstChild.textContent=(i+1)+'. R'+r.id
  b.querySelector('span').textContent=reason
  b.querySelector('em').textContent=rank===3&&t+remaining>=60?tr('보류','Hold','保留'):rank===3?tr('대기 ','Wait ','待機 ')+remaining+tr('분',' min','分'):
   rank===2?tr('방문','Visit','現地'):tr('점검','Check','点検')
  const bar=b.querySelector('progress')
  bar.hidden=rank!==3
  bar.value=Math.min(10,elapsed)
  if(queueList.children[i]!==b)queueList.insertBefore(b,queueList.children[i]||null)
 })
 queueList.hidden=!checks.length
}
const repairBox=document.createElement('div')
repairBox.id='repairBox'
repairBox.setAttribute('translate','no')
repairBox.innerHTML='<strong></strong><div role="status"></div><button type="button" id="tryRepair"></button><button type="button" id="advanceCheck"></button>'
queue.after(repairBox)
const repairTitle=repairBox.querySelector('strong'),evidence=repairBox.querySelector('[role=status]')
const stamp=t=>'10:'+String(t).padStart(2,'0')
function repairView(p,t,signals,result){
 const prior=p.repair
 const lost=p.mode==='loss'&&signals.people===null
 const conflict=p.mode==='ble'&&result.status==='현장 확인'
 repairBox.hidden=!prior&&(!(lost||conflict)||p.link!=='normal'||release)
 $('mode').disabled=$('link').disabled=!!prior
 $('ble').disabled=!!prior||p.mode==='empty'
 // Clearing the last conflicting device requires the explicit vacancy check.
 $('ble').options[0].disabled=p.mode==='ble'&&p.devices>0
 if(repairBox.hidden)return
 const sensor=prior?prior.mode==='loss':lost
 repairTitle.textContent='R'+selected.id+' · '+tr('모의 조치','Simulated action','模擬対応')+' · '+stamp(prior?prior.at:t)
 const before=sensor?tr('재실 미상 · 해제 금지','Occupancy unknown · Blocked','在室不明 · 解除不可'):
  tr('공실과 BLE 상충 · 해제 금지','Vacancy conflicts with BLE · Blocked','空室とBLEが矛盾 · 解除不可')
 const action=sensor?tr('센서 복구 가정 · 4명 재실','Restore sensor · 4 present','センサー復旧 · 4人在室'):
  tr('기기 회수·현장 공실 확인 가정','Simulate device removal and verify vacancy','機器回収・現地空室確認を仮定')
 const wait=10-signals.emptyMinutes
 const after=sensor?tr('4명 재실 · 해제 금지','4 present · Blocked','4人在室 · 解除不可'):
  tr('공실 · BLE 없음','Vacant · No BLE','空室 · BLEなし')+' · '+signals.emptyMinutes+' min · '+
  (release?tr('해제됨','Released','解除済み'):result.candidate?tr('수동 해제 가능','Manual release allowed','手動解除可'):
   tr('연속 10분 필요','10 continuous minutes required','連続10分必要'))
 evidence.textContent=before+(prior?' → '+after:'')
 $('tryRepair').textContent=prior?tr('조치 취소','Undo action','対応を取り消す'):action
 $('advanceCheck').hidden=!prior||sensor||wait<=0||t+wait>59
 $('advanceCheck').textContent=tr('확인 시각','Check at','確認時刻')+' '+stamp(t+wait)
 if(prior&&!release&&!sensor&&!result.candidate){
  $('why').textContent=t+wait>59?tr('예약 종료 전 10분 확인 불가 · 해제 보류','Less than 10 minutes before booking ends · Hold','予約終了までに10分の確認不可 · 保留'):
   tr('복구 전 시간은 제외합니다.','Time before recovery is excluded.','復旧前の時間は除きます。')
 }
}
$('tryRepair').onclick=()=>{
 stop()
 if(repairBox.hidden||$('tryRepair').disabled)return
 $('tryRepair').disabled=true
 setTimeout(()=>{$('tryRepair').disabled=false},350)
 const p=profiles.get(selected.id),t=+$('minute').value
 if(p.repair){
  p.mode=p.repair.mode;p.devices=p.repair.devices
  delete p.repair
 }else{
  const sensor=p.mode==='loss'
  p.repair={at:t,mode:p.mode,devices:p.devices}
  p.mode=sensor?'meeting':'empty'
  if(!sensor)p.devices=0
 }
 p.release=false
 select(selected,selected.f)
}
$('advanceCheck').onclick=()=>{
 const prior=profiles.get(selected.id).repair
 if(!prior||prior.at+10>59)return
 stop();$('minute').value=prior.at+10;render()
}
// Show completed minute intervals only. Derive evidence from simulation inputs.
const trace=document.createElement('div')
trace.id='vacancyTrace'
trace.setAttribute('translate','no')
trace.innerHTML='<div class="traceHead"><b></b><span></span></div><div class="traceTicks" role="img"></div><div class="traceReason" role="status"></div>'
$('minute').parentElement.after(trace)
const ticks=trace.querySelector('.traceTicks')
const bins=Array.from({length:10},()=>ticks.appendChild(document.createElement('span')))
const terms={
 gap:tr('수신 불완전','Incomplete feed','受信不足'),
 loss:tr('재실 미상','Occupancy unknown','在室不明'),
 conflict:tr('신호 상충','Conflicting signals','信号矛盾'),
 used:tr('재실','Occupied','在室'),
 prior:tr('이전 공실 · 제외','Earlier vacancy · excluded','以前の空室・除外'),
 valid:tr('확인 공실','Verified vacancy','確認済み空室'),
 released:tr('모의 해제됨','Simulated release','模擬解除済み')
}
function vacancyTrace(p,t,signals,network,result){
 const start=Math.max(p.onlineAt??0,p.repair?.at??0)
 const kind=(s,link)=>s.people==null?'loss':link!=='normal'?'gap':s.people>0?'used':
  s.ble||s.checked||!s.doorClear?'conflict':'valid'
 const current=p.release?'released':kind(signals,p.link)
 const count=current==='valid'?Math.min(10,signals.emptyMinutes):0
 const remaining=10-count
 const runs=[]
 let link=p.link,j=p.links.length-1
 for(let i=9;i>=0;i--){
  const m=t-10+i,bin=bins[i]
  if(m<0){bin.dataset.kind='none';bin.removeAttribute('title');continue}
  while(j>=0&&p.links[j].at>m)link=p.links[j--].before
  const scenario=p.repair&&m<p.repair.at?p.repair:p
  const s=sample(scenario.mode,m,selected.area,scenario.devices,hourlyCO2[10])
  let k=p.release&&m>=p.releasedAt?'released':kind(s,link)
  if(k==='valid'&&(m<start||current!=='valid'&&current!=='released'))k='prior'
  bin.dataset.kind=k
  bin.title=stamp(m)+'–'+stamp(m+1)+' · '+terms[k]
  if(runs[0]?.k===k)runs[0].from=m
  else runs.unshift({k,from:m,to:m+1})
 }
 const text=runs.map(v=>stamp(v.from)+'–'+stamp(v.to)+' '+terms[v.k]).join(' · ')
 ticks.setAttribute('aria-label',text||tr('시작 시점','Start','開始時点'))
 trace.querySelector('b').textContent=p.release?tr('모의 해제 완료','Simulated release','模擬解除済み'):tr('모의 연속 공실','Simulated vacancy','模擬連続空室')+' · '+count+'/10 min'
 trace.querySelector('.traceHead span').textContent=stamp(Math.max(0,t-10))+'–'+stamp(t)
 const hold=tr('해제 보류','Hold','解除保留')
 let reason=terms[current]
 if(current==='valid'){
  const gap=runs.find(v=>v.k==='gap'&&v.to===start)
  const disconnected=gap&&p.links.filter(e=>e.before==='normal'&&e.at<start).at(-1)
  const prefix=gap?stamp(disconnected?.at??gap.from)+'–'+stamp(gap.to)+tr(' 수신 부족 · ',' gap · ',' 受信不足 · '):
   start?stamp(start)+tr(' 복구 · ',' restored · ',' 復旧 · '):''
  reason=prefix+(result.candidate?tr('현장 확인 후 수동 해제','Verify on site before manual release','現地確認後に手動解除'):
   t+remaining>=60?tr('종료 전 10분 미충족','Not enough time before 11:00','終了までに10分未満'):
   tr('남은 시간 ','Wait ','あと ')+remaining+tr('분',' min','分')+' → '+stamp(t+remaining))
 }else if(current!=='released'){
  if(current==='gap')reason+=' '+network.online+'/4'
  reason+=' · '+hold
 }
 trace.querySelector('.traceReason').textContent=reason
}
function render(){
 const t=+$('minute').value
 // Rewinding across an action restores the preceding simulated signals.
 for(const p of profiles.values()){
  if(p.release&&t<p.releasedAt){
   p.release=false
   if(p===profiles.get(selected.id))release=false
  }
  // As with simulated repairs, rewinding undoes later network changes.
  while(p.links.length&&p.links.at(-1).at>t){
   const event=p.links.pop()
   p.link=event.before
   p.onlineAt=event.previousStart
   if(p===profiles.get(selected.id))$('link').value=p.link
  }
  if(p.repair&&t<p.repair.at){
   p.mode=p.repair.mode;p.devices=p.repair.devices;p.release=false
   delete p.repair
   if(p===profiles.get(selected.id)){
    $('mode').value=p.mode;$('ble').value=p.devices;release=false
   }
  }
 }
 const profile=profiles.get(selected.id)
 Object.assign(profile,{mode:$('mode').value,devices:+$('ble').value,link:$('link').value,release})
 const {signals,network,result}=evaluateRoom(selected,t,profile)
 $('health').textContent=network.online+'/4 정상'
 review(t)
 vacancyTrace(profile,t,signals,network,result)
 $('room').value=selected.id
 $('tag').textContent=label(selected)+' · '+Math.round(selected.area)+' m²'
 $('status').textContent=release?'예약 해제됨':result.status
 $('clock').textContent='10:'+String(t).padStart(2,'0')
 $('people').textContent=signals.people==null?'미상':signals.people+'명'
 $('co2').textContent=signals.co2??'미상'
 $('light').textContent=result.light==null?'유지':result.light+'%'
 $('vent').textContent=result.vent
 $('release').disabled=!result.candidate||release
 if(release)$('status').textContent=tr('모의 해제 · ','Simulated release · ','模擬解除 · ')+stamp(profile.releasedAt)+' · '+(60-profile.releasedAt)+' min'
 $('why').textContent=release?'모의 예약만 해제했습니다. 초기화로 다시 시작하세요.':({
 '미사용 의심':'10분 이상 연속 공실입니다. 현장 확인 후 모의 예약을 해제할 수 있습니다.',
 '현장 확인':'BLE 신호와 공실 판단이 다릅니다. 기기 수를 인원으로 환산하지 않습니다.',
 '사용 중':result.vent==='환기 강화'?'모의 CO₂가 설정값을 넘었습니다. 환기 강화 요청을 표시합니다.':'시간을 움직여 재실과 공기질에 따른 제어 변화를 확인하세요.',
 '입실 대기':'시작 후 10분간 입실을 기다립니다. 재생하거나 시간을 옮겨 보세요.',
 '신호 누락':'재실과 공기질을 확인할 수 없어 예약과 조명 상태를 유지합니다.'
 })[result.status]
 if(network.online<4&&!signals.people)$('why').textContent='조명 수신기 보고가 누락돼 예약 해제와 자동 감광을 보류합니다.'
 $('why').translate=!(profile.onlineAt!=null&&signals.people===0&&network.online===4&&!network.hold&&!result.candidate)
 $('status').translate=!release
 if(profile.onlineAt!=null&&signals.people===0&&network.online===4&&!network.hold&&!result.candidate)
  $('why').textContent=tr('수신 복구 후 연속 공실 ','Vacant since reconnection ','受信復旧後の連続空室 ')+signals.emptyMinutes+'/10 min'
 repairView(profile,t,signals,result)
 tone=release?'#b6bdc7':result.candidate?'#ffb23d':result.vent==='환기 강화'?'#ff866e':'#51b5fc'
 document.querySelectorAll('[data-f]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.f===level))
 draw()
}
function stop(){clearInterval(timer);timer=null;$('play').textContent='재생 ▷'}
function select(r,f){
 if(level!==f)camera.reset()
 selected=r;level=f;stop()
 const p=profiles.get(r.id)
 $('mode').value=p.mode;$('link').value=p.link
 $('ble').value=p.devices;$('ble').disabled=p.mode==='empty'
 release=p.release;render()
}
$('room').onchange=e=>{const r=rooms.find(r=>r.id===+e.target.value);select(r,r.f)}
$('levels').onclick=e=>{if(!e.target.hasAttribute('data-f'))return
 const f=+e.target.dataset.f;select(f<0||selected.f===f?selected:rooms.find(r=>r.f===f),f)}
$('mode').onchange=()=>{
 stop();release=false
 profiles.get(selected.id).links=[]
 delete profiles.get(selected.id).onlineAt
 const mode=$('mode').value
 $('ble').value=({empty:0,meeting:3,ble:1,crowd:6,loss:0})[mode]
 $('ble').disabled=mode==='empty'
 $('minute').value=mode==='crowd'?35:12;render()
}
$('link').onchange=()=>{
 const p=profiles.get(selected.id)
 if($('link').value===p.link)return
 p.links.push({at:+$('minute').value,before:p.link,previousStart:p.onlineAt})
 if($('link').value==='normal'&&p.link!=='normal'){
  p.onlineAt=+$('minute').value
 }else delete p.onlineAt
 stop();release=false;render()
}
$('minute').oninput=()=>{stop();render()}
$('ble').onchange=()=>{stop();release=false;render()}
$('play').onclick=()=>{if(timer)return stop()
 if(+$('minute').value>=59){$('minute').value=0;render()}
 $('play').textContent='정지 Ⅱ'
 timer=setInterval(()=>{$('minute').stepUp();render();if(+$('minute').value>=59)stop()},500)}
$('release').onclick=()=>{
 if($('release').disabled)return
 stop()
 profiles.get(selected.id).releasedAt=+$('minute').value
 release=true
 render()
}
$('reset').onclick=()=>{delete profiles.get(selected.id).repair;$('link').value='normal';$('mode').value='empty';$('mode').onchange();$('minute').value=0;render()}
const imports=new Map()
$('csv').onchange=async e=>{
 const file=e.target.files[0],day=$('day').selectedIndex
 if(!file)return
 try{
  if(file.size>2048)throw Error('2KB 이하의 예약 건수 파일만 사용하세요.')
  const values=readCounts(await file.text())
  imports.set(day,values);$('error').textContent='';demand()
 }catch(error){$('error').textContent=error.message}
 finally{e.target.value=''}
}
$('clearData').onclick=()=>{imports.delete($('day').selectedIndex);$('error').textContent='';demand()}
function demand(){
 const day=$('day').selectedIndex
 const {next,mae}=forecast(imports.get(day)||historyFor(day))
 $('dataLabel').textContent=imports.has(day)?'내 CSV · 같은 요일 5주 · 12실 기준':'합성 예약 이력 · 같은 요일 5주 · 12실 기준'
 const peak=next.indexOf(Math.max(...next))
 $('peak').textContent=(peak+9)+'시 최대 '+next[peak]+'실 예상'
 $('bars').replaceChildren()
 function pick(h){
  Array.from($('bars').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===h))
  $('pred').textContent=(h+9)+'시 · 여유 '+(12-next[h])+'실. '+(next[h]>=10?'대체 시간 안내를 준비하세요.':'예상 수요가 공급 이내입니다.')+' 과거 검증 오차 '+mae.toFixed(1)+'실.'
 }
 next.forEach((v,h)=>{const b=document.createElement('button')
 b.innerHTML=v+'<i></i>'+(h+9)+'시';b.querySelector('i').style.height=(v*7)+'px';b.onclick=()=>pick(h);$('bars').append(b)})
 pick(peak)
}
$('day').onchange=demand
for(const id of ['ops','demand','records'])$(id).onclick=()=>{
 stop();pauseArchive()
 $('controls').hidden=id!=='ops';$('forecast').hidden=id!=='demand';$('archive').hidden=id!=='records'
 for(const k of ['ops','demand','records'])$(k).setAttribute('aria-pressed',k===id)
 draw()
 if(id==='demand')demand()
}
$('ref').textContent=hourlyCO2[10]
new ResizeObserver(draw).observe(canvas)
new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
$('mode').onchange()
}

function loadPlan(){
 if(typeof floors!=='undefined'){startTwin();return}
 const main=document.querySelector('main')
 const message=document.createElement('section')
 const en=document.documentElement.lang==='en',ja=document.documentElement.lang==='ja'
 message.id='planStatus'
 message.setAttribute('translate','no')
 message.setAttribute('role','status')
 main.before(message)
 main.setAttribute('inert','')
 const retry=document.createElement('button')
 retry.textContent=en?'Retry':ja?'再試行':'다시 시도'
 function failed(){
  message.textContent=en?'Floor plan unavailable. Check your connection. ':ja?'図面を読み込めません。接続を確認してください。':'도면을 불러오지 못했습니다. 연결을 확인해 주세요. '
  message.append(retry)
 }
 function request(){
  message.textContent=en?'Reloading floor plan…':ja?'図面を再読み込みしています…':'도면을 다시 불러오고 있습니다…'
  const source=document.createElement('script')
  source.src='building.js?retry='+Date.now()
  source.onerror=failed
  source.onload=()=>{
   if(typeof floors==='undefined'){failed();return}
   main.removeAttribute('inert')
   message.remove()
   startTwin()
  }
  document.head.append(source)
 }
 retry.onclick=request
 request()
}
loadPlan()
