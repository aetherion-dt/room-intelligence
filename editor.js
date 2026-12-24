let plan=null,bitmap=null,pending=null,historyStack=[],loadId=0
const canvas=el('board'),ctx=canvas.getContext('2d')
let drawingKey
function install(next,image=null,key='sample-1'){
 drawingKey=key
 el('feedback').textContent=''
 bitmap?.close()
 canvas.width=1
 bitmap=image
 plan=next
 pending=null
 historyStack=[]
 el('editing').hidden=!plan
 el('closed').parentElement.hidden=!!plan
 el('limit').max=plan?plan.nodes.filter(n=>n.kind==='seat').length:12
 el('limit').value=el('limit').max
 el('notice').textContent=bitmap?tr('내 도면 · 합성 예약','Your plan · simulated bookings','自分の図面 · 合成予約'):plan?tr('합성 연습 도면','Simulated practice plan','合成の練習用図面'):tr('기본 합성 배치','Default simulated layout','標準の合成配置')
 if(plan){
  canvas.width=image?.width||900
  canvas.height=image?.height||760
  el('meters').value=plan.meters
  el('tool').value=image?'scale':'edge'
 }
 draw()
}
el('openImage').onclick=()=>el('file').click()
el('file').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 const id=++loadId
 try{
  if(!['image/jpeg','image/png'].includes(file.type)||file.size>20000000)throw Error()
  const digest=crypto.subtle?await crypto.subtle.digest('SHA-256',await file.arrayBuffer()):null
  const key=digest?Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join(''):null
  const img=await createImageBitmap(file)
  if(id!==loadId||img.width*img.height>24000000){img.close();throw Error()}
  install({nodes:[],edges:[],scale:[],meters:5},img,key)
 }catch{
  if(id===loadId)el('notice').textContent=tr('열지 못했습니다. 20 MB, 24 MP 이하의 PNG나 JPEG를 고르세요. 지금 배치는 그대로입니다.','Could not open it. Choose a PNG or JPEG up to 20 MB and 24 MP. The current layout is unchanged.','開けませんでした。20 MB、24 MP以下のPNGかJPEGを選んでください。現在の配置はそのままです。')
 }
}
el('sample').onclick=()=>{loadId++;install(samplePlan())}
el('reset').onclick=()=>{loadId++;install(null)}
el('tool').onchange=()=>{pending=null;draw()}
el('meters').oninput=e=>{plan.meters=Number(e.target.value);draw()}
function remember(){
 historyStack.push(structuredClone(plan))
 if(historyStack.length>60)historyStack.shift()
}
el('undo').onclick=()=>{
 if(pending!==null)pending=null
 else if(historyStack.length){
  plan=historyStack.pop()
  el('meters').value=plan.meters
  el('limit').max=plan.nodes.filter(n=>n.kind==='seat').length
 }
 draw()
}
canvas.onclick=e=>{
 const box=canvas.getBoundingClientRect(),k=canvas.width/box.width
 const pt={x:(e.clientX-box.left)*k,y:(e.clientY-box.top)*k}
 const tool=el('tool').value,{nodes,edges}=plan
 const d=n=>Math.hypot(n.x-pt.x,n.y-pt.y)
 const nearest=nodes.slice().sort((a,b)=>d(a)-d(b))[0]
 if(tool==='scale'){
  if(plan.scale.length===1&&d(plan.scale[0])<2*k)return
  remember()
  plan.scale=plan.scale.length===1?[plan.scale[0],pt]:[pt]
 }else if(tool==='edge'){
  if(!nearest||d(nearest)>20*k){el('hint').textContent=tr('연결할 지점을 눌러 주세요.','Tap a point to connect.','つなぐ点を押してください。');return}
  const b=nearest.index
  if(pending===null)pending=b
  else{
   const a=pending
   pending=null
   if(a!==b){
    remember()
    const edge=edges.find(t=>t.a===a&&t.b===b||t.a===b&&t.b===a)
    if(edge)edge.closed=!edge.closed
    else edges.push({a,b})
   }
  }
 }else{
  if(nearest&&d(nearest)<5*k)return
  remember()
  const existing=nodes.find(n=>n.kind===tool&&tool.length===1)
  if(existing)Object.assign(existing,pt)
  else nodes.push({...pt,kind:tool,index:nodes.length})
  if(tool==='seat'){
   el('limit').max=nodes.filter(n=>n.kind==='seat').length
   el('limit').value=el('limit').max
  }
 }
 draw()
}
function paintPlan(p,speed){
 const {nodes,edges,scale}=plan
 const k=canvas.width/canvas.getBoundingClientRect().width
 const colors={B:'#00e1ab',C:'#ffad54',E:'#b894ff'}
 ctx.fillStyle='#fbfcfa'
 ctx.fillRect(0,0,canvas.width,canvas.height)
 if(bitmap)ctx.drawImage(bitmap,0,0)
 else{
  ctx.fillStyle='#dae4e9'
  ctx.fillRect(145,145,310,210)
 }
 function line(points,color,width,dash=false){
  ctx.beginPath()
  ctx.setLineDash(dash?[6*k,4*k]:[])
  for(const n of points)ctx.lineTo(n.x,n.y)
  ctx.lineWidth=width*k
  ctx.strokeStyle=color
  ctx.stroke()
  ctx.setLineDash([])
 }
 function dot(n,color,text){
  ctx.beginPath()
  ctx.arc(n.x,n.y,(text?9:5)*k,0,Math.PI*2)
  ctx.fillStyle=color
  ctx.fill()
  ctx.lineWidth=k
  ctx.strokeStyle='#102432'
  ctx.stroke()
  ctx.fillStyle='#0e1923'
  ctx.font='bold '+11*k+'px system-ui'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillText(text,n.x,n.y)
 }
 for(const e of edges)line([nodes[e.a],nodes[e.b]],e.closed?'#bd2418':'#6499da',3,e.closed)
 for(const path of p.paths)line(path.points,{B:'#007567',C:'#be5015',E:'#663bae'}[path.room],4)
 line(scale,'#a16a00',2,true)
 if(scale.length===2&&p.ratio){
  const text=plan.meters+' m'
  ctx.font='bold '+13*k+'px system-ui'
  const w=ctx.measureText(text).width+10*k
  const x=Math.max(w/2,Math.min(canvas.width-w/2,(scale[0].x+scale[1].x)/2))
  const y=Math.max(11*k,(scale[0].y+scale[1].y)/2-14*k)
  ctx.fillStyle='#ffefc1'
  ctx.fillRect(x-w/2,y-10*k,w,20*k)
  ctx.fillStyle='#714900'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillText(text,x,y)
 }
 scale.forEach(n=>dot(n,'#a16a00',''))
 const blocked=new Set(p.closures.flatMap(c=>c.blocked))
 for(const n of nodes){
  const seat=p.seats.find(s=>s.index===n.index)
  if(seat&&blocked.has(seat.id)){
   ctx.beginPath()
   ctx.arc(n.x,n.y,12*k,0,Math.PI*2)
   ctx.strokeStyle='#b32218'
   ctx.lineWidth=2*k
   ctx.stroke()
  }
  dot(n,pending===n.index?'#ffdc42':seat?(colors[seat.room]||'#ccdfef'):'#90cafa',
   seat?(seat.id>+el('limit').value?'×':seat.id):n.kind==='junction'?'':n.kind)
 }
 const tool=el('tool').value
 el('hint').textContent=tool==='scale'?(scale.length===1?tr('두 번째 기준점을 누르세요.','Tap the second scale point.','2つ目の基準点を押してください。'):tr('거리를 입력하고 기준점 두 곳을 누르세요.','Enter the distance and tap two points.','距離を入力し、基準点を2か所押してください。')):
 tool==='edge'?(pending===null?tr('두 지점을 눌러 연결하세요. 이미 연결된 두 지점을 누르면 막거나 다시 엽니다.','Tap two points to connect them. Tapping a connected pair closes or reopens it.','2点を押してつなぎます。つながっている2点を押すと閉鎖・復旧します。'):tr('끝 지점을 누르세요.','Tap the end point.','終点を押してください。')):tr('도면을 눌러 배치하세요. 같은 방의 출입구는 하나이며 다시 누르면 옮겨집니다.','Tap the plan to place it. Each room has one door; tapping again moves it.','図面を押して配置します。出入口は部屋ごとに1つで、もう一度押すと移動します。')
 el('result').innerHTML=`<p><b>${policyNames[selected]} · ${tr(`${p.paths.length}명 배정, ${p.missing}명 미배정`,`${p.paths.length} seated, ${p.missing} without a seat`,`${p.paths.length}人を割当、${p.missing}人は未割当`)}</b><br>`+
 (p.ratio?tr('100 px는 ','100 px is ','100 pxは')+(100*p.ratio).toFixed(2)+' m · '+tr('모두 ','','合計')+p.distance.toFixed(1)+' m · '+p.walk.toFixed(1)+tr('분',' min','分'):tr('축척을 설정하세요.','Set the scale first.','縮尺を設定してください。'))+'</p>'+
 p.closures.map(c=>`<p class="warnText">${roomLabel(c.room)} · ${tr('막힌 통로 때문에 갈 수 없는 자리','Seats cut off by the closure','閉鎖で行けない席')} ${c.blocked.join(', ')}`+(c.replacements.length?`<br><b>${tr('대체 좌석','Seats used instead','代わりの席')} ${c.replacements.join(', ')}</b>`:'')+'</p>').join('')+
 (p.issues.length?'<p>'+p.issues.map(issueText).join('<br>')+'</p>':'')+
 (p.paths.length?'<ul class="rows">'+p.paths.map(a=>`<li>${roomLabel(a.room)} → ${tr(a.seat.id+'번','seat '+a.seat.id,a.seat.id+'番')} · ${a.meters.toFixed(1)} m · ${(a.meters/speed).toFixed(0)}${tr('초',' s','秒')}</li>`).join('')+'</ul>':'')
}
window.addEventListener('resize',()=>{if(plan)draw()})

const feedback=el('feedback')
const geometryNames=tr({},{'축척':'scale','회의실 위치':'room positions','좌석 위치·순서':'seat positions and order','분기점':'junctions','통로 연결·폐쇄':'paths and closures'},{'축척':'縮尺','회의실 위치':'会議室の位置','좌석 위치·순서':'席の位置・順序','분기점':'分岐点','통로 연결·폐쇄':'通路の接続・閉鎖'})
function currentSettings(){
 const controls={limit:+el('limit').value,speed:+el('speed').value,grace:+el('g').value,
  late:+el('l').value,fault:el('f').checked,policy:selected}
 const edges=plan.edges.map(({a,b,closed=false})=>({a,b,closed}))
 return {version:1,source:drawingKey,plan:{...plan,edges},controls}
}
el('savePlan').onclick=()=>{
 if(!drawingKey){feedback.textContent=tr('이 브라우저에서는 원본 도면을 확인할 수 없어 저장하지 못합니다.','This browser cannot verify the plan, so saving is off.','このブラウザーでは図面を確認できないため保存できません。');return}
 const text=JSON.stringify(currentSettings())
 try{
  readSettings(text,drawingKey,canvas.width,canvas.height)
  const file=new Blob([text],{type:'application/json'})
  if(file.size>2000000)throw Error()
  const link=document.createElement('a')
  link.href=URL.createObjectURL(file)
  link.download='room-settings.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  feedback.textContent=tr('설정 파일을 내려받습니다.','Downloading the settings file.','設定ファイルをダウンロードします。')
 }catch{feedback.textContent=tr('저장할 수 없습니다. 축척 기준점 두 곳과 거리, 통로를 확인하세요.','Cannot save yet. Check the two scale points, the distance and the paths.','保存できません。基準点2か所と距離、通路を確認してください。')}
}
el('openPlan').onclick=()=>el('jsonFile').click()
el('jsonFile').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 const id=++loadId
 let data
 try{
  if(!drawingKey||file.size>2000000)throw Error()
  const text=await file.text()
  if(id!==loadId)return
  data=readSettings(text,drawingKey,canvas.width,canvas.height)
 }catch(error){
  if(id===loadId)feedback.textContent=error.message==='Source mismatch'
   ?tr('다른 도면의 설정입니다. 같은 도면을 먼저 여세요. 지금 상태는 그대로입니다.','These settings belong to another plan. Open that plan first. Nothing changed.','別の図面の設定です。同じ図面を先に開いてください。現在の状態はそのままです。')
   :tr('설정을 읽지 못했습니다. 파일을 확인하세요. 지금 상태는 그대로입니다.','Could not read the settings. Check the file. Nothing changed.','設定を読み込めませんでした。ファイルを確認してください。現在の状態はそのままです。')
  return
 }
 const dialog=el('review')
 const before=currentSettings()
 const values=({plan:p,controls:c})=>[
  p.nodes.filter(n=>n.kind.length===1).length,p.nodes.filter(n=>n.kind==='seat').length,
  p.edges.length,p.edges.filter(e=>e.closed).length,p.nodes.filter(n=>n.kind==='junction').length,
  p.scale.length===2&&p.meters>0?p.meters+' m':tr('미설정','Not set','未設定'),c.limit,policyNames[c.policy],
  minutesText(c.grace),minutesText(c.late),c.fault?tr('있음','Yes','あり'):tr('없음','None','なし'),c.speed+' m/s']
 const labels=tr(['회의실','좌석','통로','폐쇄 통로','분기점','기준 거리','개방 좌석','해제 방식','해제 유예','B실 지연','센서 장애','보행 속도'],['Rooms','Seats','Paths','Closed paths','Junctions','Scale distance','Open seats','Rule','Wait','Delay in B','Sensor outage','Walking speed'],['会議室','席','通路','閉鎖した通路','分岐点','基準の距離','開放する席','解除方法','猶予','B室の遅れ','センサー障害','歩行速度'])
 const left=values(before),right=values(data)
 el('match').textContent=bitmap?tr('같은 도면입니다(파일 지문 일치).','Same plan (file fingerprint matches).','同じ図面です（ファイル指紋が一致）。'):tr('같은 합성 연습 도면입니다.','Same practice plan.','同じ練習用図面です。')
 const table=el('comparison')
 table.replaceChildren()
 labels.forEach((label,i)=>{
  const row=table.insertRow()
  for(const v of [label,left[i],right[i]])row.insertCell().textContent=v
  if(left[i]!==right[i])row.className='differs'
 })
 const changes=geometryChanges(before.plan,data.plan)
 el('differences').textContent=changes.length?tr('배치 변경 · ','Layout changes · ','配置の変更 · ')+changes.map(c=>geometryNames[c]||c).join(', '):tr('배치 변경 없음','No layout change','配置の変更なし')
 dialog.returnValue='cancel'
 dialog.onclose=()=>{
  dialog.onclose=null
  if(id!==loadId||drawingKey!==data.source)return
  if(dialog.returnValue==='apply')applySettings(data)
  else feedback.textContent=tr('취소했습니다. 지금 상태는 그대로입니다.','Cancelled. Nothing changed.','キャンセルしました。現在の状態はそのままです。')
 }
 dialog.showModal()
}
function applySettings(data){
 const c=data.controls
 plan=data.plan
 pending=null
 historyStack=[]
 el('meters').value=plan.meters
 el('limit').max=plan.nodes.filter(n=>n.kind==='seat').length
 el('limit').value=c.limit
 el('speed').value=c.speed
 el('g').value=c.grace
 el('l').value=c.late
 el('f').checked=c.fault
 selected=c.policy
 draw()
 feedback.textContent=tr('설정을 적용했습니다.','Settings applied.','設定を適用しました。')
}
