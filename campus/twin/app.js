'use strict'
// The title follows the open tab, so a link to one tab never shows the question of another.
const questions={
 check:[['빈방처럼 보이는데 예약을 풀어도 될까요?','Can this booking be released?','この予約は解除してよい？'],['R1과 R78을 눌러 이유를 비교해 보세요.','Press R1, then R78, and compare the reasons.','R1とR78を押して理由を比べます。']],
 forecast:[['다음 주 회의실이 모자랄까요?','Will rooms run short next week?','来週、会議室は足りる？'],['요일을 바꿔 가장 붐비는 시간을 찾아보세요.','Change the day to find the busiest hour.','曜日を変えて一番混む時間を探します。']],
 archive:[['CO₂ 값이 늦게 오면 어떻게 될까요?','What if a CO₂ reading arrives late?','CO₂の値が遅れて届いたら？'],['‘30분 늦게’를 눌러 판단이 바뀌는지 보세요.','Press “30 min late” and see if the decision changes.','「30分 遅れ」で判断が変わるか見ます。']]
}
function ask(tab){
 const parts=questions[tab]
 if(!parts)return
 ['question','firstStep'].forEach((id,i)=>{el(id).translate=false;el(id).textContent=tr(...parts[i])})
}
el('twin').addEventListener('sectionshow',e=>ask(e.target.id))
ask(document.querySelector('#twin [role=tab][aria-selected=true]')?.id.slice(0,-3))
function startTwin(){
 const names=[tr('지하 1층','B1','地下1階'),tr('1층','1F','1階'),tr('2층','2F','2階'),tr('3층','3F','3階')],short=['B1','1F','2F','3F']
 const spaces=floors.flatMap((floor,f)=>floor.map(r=>({...r,f})))
 const rooms=spaces.filter(r=>[1,4,7,52,59,60,75,78,90,94,106,109].includes(r.id))
 const base=hourlyCO2[10],planned=[1,52,78]
 const stamp=t=>t>=END?'11:00':'10:'+String(t).padStart(2,'0')
 const fresh=()=>new Map(rooms.map(r=>{
  const mode={78:'empty',1:'loss',52:'ble'}[r.id]||'meeting'
  return [r.id,{mode,devices:{empty:0,loss:0,ble:1,meeting:3}[mode],link:'normal',links:[]}]
 }))
 let books=fresh(),timer,selected=rooms.find(r=>r.id===+params.get('room'))||rooms.find(r=>r.id===78)
 const minute=el('minute'),now=()=>+minute.value
 const book=()=>books.get(selected.id)
 const see=r=>judge(r,now(),books.get(r.id),base)

 // Short state for the list and the drawing, then the reason in one sentence.
 function tell(v,r){
  const n=v.minutes
  switch(v.kind){
  case 'lost':return {state:tr('센서 끊김','Sensor lost','センサー断'),mark:tr('인원 확인 불가','people unknown','人数不明'),badge:tr('예약 유지','Keep','そのまま'),
   title:tr('예약을 그대로 둡니다','Keep this booking','予約はそのまま残します'),
   text:tr(`${stamp(v.since)}에 센서가 끊겨 지금 사람이 있는지 알 수 없습니다.`,`The sensor went silent at ${stamp(v.since)}, so nobody can tell whether people are inside.`,`${stamp(v.since)}にセンサーが途切れ、今、人がいるかどうか分かりません。`)}
  case 'receivers':return {state:tr('수신기 끊김','Receivers out','受信機断'),mark:tr('확인 불가','not confirmed','確認不可'),badge:tr('예약 유지','Keep','そのまま'),
   title:tr('예약을 그대로 둡니다','Keep this booking','予約はそのまま残します'),
   text:tr(`천장 수신기 4개 중 ${v.online}개만 응답해 빈방인지 확정할 수 없습니다.`,`Only ${v.online} of 4 ceiling receivers respond, so an empty room cannot be confirmed.`,`天井の受信機4個のうち${v.online}個しか応答せず、無人と確定できません。`)}
  case 'mixed':return {state:tr('서로 다른 신호','Mixed signals','信号が矛盾'),mark:tr('0명 · 기기 '+v.devices+'대','0 people · '+v.devices+' device'+(v.devices===1?'':'s'),'0人・機器'+v.devices+'台'),badge:tr('예약 유지','Keep','そのまま'),
   title:tr('예약을 그대로 둡니다','Keep this booking','予約はそのまま残します'),
   text:tr(`사람은 감지되지 않았지만 휴대폰 등 기기 ${v.devices}대의 신호가 잡힙니다.`,`The count says nobody, yet ${v.devices} device${v.devices===1?', such as a phone, is':'s, such as phones, are'} heard in the room.`,`人数は0人ですが、スマートフォンなどの機器が${v.devices}台検出され、食い違っています。`)}
  case 'free':return {state:tr(`빈 지 ${n}분`,`Empty ${n} min`,`無人${n}分`),mark:tr(`0명 · ${n}분째`,`0 people · ${n} min`,`0人・${n}分`),badge:tr('해제 가능','Can release','解除可'),
   title:tr('해제할 수 있습니다','Can be released','解除できます'),
   text:v.visited==null?tr(`${n}분 동안 계속 비어 있었고 체크인도 기기 신호도 없습니다. 직접 빈방인지 확인한 뒤 예약을 푸세요.`,`Empty for ${n} minutes in a row, with no check-in and no device heard. Look into the room, then release it.`,`${n}分続けて無人で、チェックインも機器の信号もありません。部屋を確かめてから解除してください。`):
    tr(`${stamp(v.visited)}에 가서 확인한 뒤로 ${n}분 동안 계속 비어 있었습니다.`,`Empty for ${n} minutes in a row since the visit at ${stamp(v.visited)}.`,`${stamp(v.visited)}に現地で確認してから${n}分続けて無人です。`)}
  case 'waiting':return {state:tr(`빈 지 ${n}분`,`Empty ${n} min`,`無人${n}分`),mark:tr(`0명 · ${n}분째`,`0 people · ${n} min`,`0人・${n}分`),badge:tr('기다림','Wait','待機'),
   title:v.until?tr('조금 더 기다립니다','Wait a little longer','もう少し待ちます'):tr('예약을 그대로 둡니다','Keep this booking','予約はそのまま残します'),
   text:!v.until?tr('11:00 전에 10분을 채울 수 없어 해제하지 않습니다.','Ten empty minutes cannot be reached before 11:00, so the booking stays.','11:00までに10分に届かないため、解除しません。'):
    v.visited!=null?tr(`가 보니 기기만 있고 사람은 없었습니다. ${stamp(v.visited)}부터 10분을 다시 셉니다.`,`Only a device was there, nobody else. The ten minutes start again at ${stamp(v.visited)}.`,`行ってみると機器だけで、人はいませんでした。${stamp(v.visited)}から10分を数え直します。`):
    tr(`늦게 올 수 있으니 10분이 되는 ${stamp(v.until)}까지 기다립니다.`,`People may be late. Wait until ${stamp(v.until)}, when ten minutes have passed.`,`遅れて来るかもしれません。10分になる${stamp(v.until)}まで待ちます。`)}
  case 'met':return {state:tr(`${v.people}명 확인`,`People found`,`${v.people}人を確認`),mark:tr(v.people+'명',v.people+' people',v.people+'人'),badge:tr('사용 중','In use','使用中'),
   title:tr(`방에 ${v.people}명이 있었습니다`,`${v.people} people were inside`,`部屋には${v.people}人がいました`),
   text:tr('센서가 끊겼다고 예약을 해제했다면 회의하던 사람들이 방을 잃었을 것입니다.','Releasing the booking because the sensor was silent would have taken the room from them.','センサーが途切れたからと解除していたら、会議中の人たちが部屋を失うところでした。')}
  case 'released':return {state:tr('해제함','Released','解除済み'),mark:tr('예약 없음','no booking','予約なし'),badge:tr('빈방','Free','空室'),
   title:tr('모의 예약을 해제했습니다','Booking released','模擬予約を解除しました'),
   text:tr(`${stamp(v.at)}에 해제해 11:00까지 남은 ${v.left}분을 다른 사람이 쓸 수 있습니다.`,`Released at ${stamp(v.at)}. Others can use the remaining ${v.left} minutes until 11:00.`,`${stamp(v.at)}に解除したので、11:00までの残り${v.left}分をほかの人が使えます。`)}
  default:return {state:tr(`${v.people}명 사용 중`,`${v.people} in the room`,`${v.people}人が使用中`),mark:tr(v.people+'명',v.people+' people',v.people+'人'),badge:tr('사용 중','In use','使用中'),
   title:tr('사용 중인 방입니다','The room is in use','使用中の部屋です'),
   text:v.air?tr(`${v.people}명이 있고 CO₂ 계산값이 ${v.co2} ppm입니다. 예약은 두고 환기를 강화할 때입니다.`,`${v.people} people are inside and the calculated CO₂ is ${v.co2} ppm. Keep the booking and add ventilation.`,`${v.people}人がいて、CO₂の計算値は${v.co2} ppmです。予約は残し、換気を強める場面です。`):
    tr(`${v.people}명이 있는 것으로 나옵니다. 예약을 그대로 둡니다.`,`${v.people} people are counted inside. The booking stays.`,`${v.people}人がいると出ています。予約はそのまま残します。`)}
  }
 }

 for(const r of rooms)el('room').add(new Option(`${short[r.f]} · R${r.id} · ${Math.round(r.area)} m²`,r.id))
 for(let n=0;n<=12;n++)el('ble').add(new Option(tr(n+'대',String(n),n+'台'),n))
 el('room').setAttribute('aria-label',tr('회의실 고르기','Choose a room','会議室を選ぶ'))
 el('levels').setAttribute('aria-label',tr('층 보기','Floors','階の表示'))
 minute.setAttribute('aria-label',tr('시각','Time','時刻'))
 el('reset').setAttribute('aria-label',tr('처음 상태로','Start over','最初の状態に戻す'));el('reset').title=el('reset').getAttribute('aria-label')

 const scene=createScene(document.querySelector('#scene canvas'),{spaces,rooms,lang,container:el('scene'),
  onPick:r=>select(r),look(r){const v=see(r);return {kind:v.kind,check:v.check,people:v.signals.people,label:tell(v,r).mark}}})

 // The three rooms keep their places while the clock runs. Rooms that a visitor breaks are added after them.
 const list=document.querySelector('.reviewList'),rows=new Map()
 function row(r){
  if(rows.has(r.id))return rows.get(r.id)
  const b=document.createElement('button')
  b.type='button';b.dataset.review=r.id
  b.innerHTML='<b></b><small></small><span></span><em></em>'
  b.onclick=()=>select(r)
  rows.set(r.id,b)
  return b
 }
 function queue(){
  const seen=rooms.map(r=>({r,v:see(r)}))
  const shown=[...planned.map(id=>seen.find(x=>x.r.id===id)),...seen.filter(x=>!planned.includes(x.r.id)&&(x.v.check||x.v.kind==='waiting'||x.v.kind==='released'))]
  el('reviewTitle').textContent=tr('지금 확인 ','Check now ','要確認 ')+seen.filter(x=>x.v.check).length
  list.toggleAttribute('data-more',shown.length>3)
  shown.forEach(({r,v},i)=>{
   const b=row(r),words=tell(v,r)
   b.dataset.kind=v.kind
   b.setAttribute('aria-pressed',String(r===selected))
   b.children[0].textContent='R'+r.id
   b.children[1].textContent=names[r.f]
   b.children[2].textContent=words.state
   b.children[3].textContent=words.badge
   if(list.children[i]!==b)list.insertBefore(b,list.children[i]||null)
  })
  for(const b of [...list.children].slice(shown.length))b.remove()
 }

 const ticks=document.querySelector('.traceTicks'),bins=Array.from({length:PROOF},()=>ticks.appendChild(document.createElement('span')))
 const kinds={empty:tr('비어 있음','empty','無人'),used:tr('사람 있음','people in','在室'),lost:tr('알 수 없음','unknown','不明'),receivers:tr('수신기 끊김','receivers lost','受信機断'),
  mixed:tr('서로 다른 신호','mixed signals','信号が矛盾'),earlier:tr('확인 전이라 제외','before the check, not counted','確認前のため除外'),released:tr('해제됨','released','解除済み')}
 function proof(t,p,v){
  const {cells,runs}=lastTen(selected,t,p,base)
  cells.forEach((c,i)=>bins[i].dataset.kind=c.kind)
  const count=v.kind==='free'||v.kind==='waiting'?Math.min(PROOF,v.minutes):0
  el('traceTitle').textContent=v.kind==='released'?tr('최근 10분','Last 10 minutes','直近10分'):tr(`연속으로 빈 시간 ${count}분 / 10분 필요`,`Empty in a row: ${count} of 10 min needed`,`続けて無人 ${count}分 / 10分必要`)
  el('traceText').textContent=runs.length?runs.map(r=>`${stamp(r.from)}–${stamp(r.to)} ${kinds[r.kind]}`).join(' · '):tr('예약이 막 시작됐습니다.','The booking has just started.','予約が始まったところです。')
 }

 const put=(id,text)=>{if(el(id).textContent!==text)el(id).textContent=text}
 function render(){
  const t=now()
  // Going back in time takes back what was done later.
  for(const p of books.values()){
   if(p.releasedAt>t)delete p.releasedAt
   while(p.links.length&&p.links.at(-1).at>t){
    const last=p.links.pop()
    p.link=last.before;p.onlineAt=last.start
   }
   if(p.visit&&t<p.visit.at){p.mode=p.visit.mode;p.devices=p.visit.devices;delete p.visit}
  }
  const p=book(),v=see(selected),words=tell(v,selected),{signals,network,result}=v
  queue()
  put('status',`R${selected.id} · ${words.title}`)
  put('why',words.text)
  put('clock',stamp(t));minute.setAttribute('aria-valuetext',stamp(t))
  proof(t,p,v)
  // Two fixed places: release or its next step on the left, the visit on the right.
  const ahead=v.kind==='waiting'&&v.until
  el('advanceCheck').hidden=!ahead
  el('release').hidden=!!ahead
  put('advanceCheck',ahead?tr(`${stamp(v.until)} 시점으로 이동`,`Jump to ${stamp(v.until)}`,`${stamp(v.until)}へ進む`):'')
  el('release').disabled=!v.release&&v.kind!=='released'
  el('release').classList.toggle('primary',v.kind!=='released')
  put('release',v.kind==='released'?tr('해제 취소','Undo release','解除を取り消す'):tr('모의 예약 해제','Release simulated booking','模擬予約を解除'))
  const visit=el('tryRepair')
  visit.classList.toggle('idle',!p.visit&&!['lost','mixed'].includes(v.kind))
  visit.disabled=visit.classList.contains('idle')
  put('tryRepair',p.visit?tr('확인 취소','Undo the visit','確認を取り消す'):tr('가서 확인 (모의)','Visit (simulated)','現地で確認（模擬）'))
  // Assumptions and what they lead to stand together.
  el('mode').value=p.mode;el('ble').value=p.devices;el('link').value=p.link;el('room').value=selected.id
  el('mode').disabled=el('link').disabled=!!p.visit
  el('ble').disabled=!!p.visit||p.mode==='empty'
  el('ble').options[0].disabled=p.mode==='ble'
  put('outcome',`R${selected.id} · ${stamp(t)} · ${words.title}`)
  put('people',signals.people==null?tr('모름','Unknown','不明'):tr(signals.people+'명',String(signals.people),signals.people+'人'))
  put('co2',signals.co2==null?tr('모름','Unknown','不明'):signals.co2+' ppm')
  put('light',result.light==null?tr('그대로 유지','No change','現状維持'):result.light+'%')
  put('vent',{'측정 확인':tr('센서 확인','Check sensor','センサー確認'),'환기 강화':tr('강하게','High','強め'),'일반 환기':tr('보통','Normal','通常'),'대기':tr('대기','Standby','待機')}[result.vent])
  for(const b of el('levels').children)b.setAttribute('aria-pressed',String(+b.dataset.f===scene.level))
  document.querySelector('#scene canvas').setAttribute('aria-label',`${names[selected.f]} R${selected.id} · ${words.title}. ${tr('화살표 키로 돌려 볼 수 있습니다.','Arrow keys turn the view.','矢印キーで回転できます。')}`)
  scene.draw()
 }
 function stop(){clearInterval(timer);timer=null;el('play').textContent=tr('재생','Play','再生');el('play').setAttribute('aria-pressed','false')}
 function select(r){
  selected=r;stop();scene.room(r);render()
  rows.get(r.id)?.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 el('room').onchange=()=>select(rooms.find(r=>r.id===+el('room').value))
 el('levels').onclick=e=>{const b=e.target.closest('button');if(b){scene.floor(+b.dataset.f);render()}}
 el('release').onclick=()=>{
  stop()
  const p=book()
  if(p.releasedAt!=null)delete p.releasedAt
  else if(see(selected).release)p.releasedAt=now()
  render()
 }
 // A visit replaces the silent or contradictory signal with what was found there.
 el('tryRepair').onclick=()=>{
  const p=book(),kind=see(selected).kind
  stop()
  if(p.visit){p.mode=p.visit.mode;p.devices=p.visit.devices;delete p.visit;delete p.releasedAt}
  else if(kind==='lost'||kind==='mixed'){
   p.visit={at:now(),mode:p.mode,devices:p.devices}
   p.mode=kind==='lost'?'meeting':'empty'
   if(kind==='mixed')p.devices=0
  }
  render()
 }
 el('advanceCheck').onclick=()=>{
  const v=see(selected)
  stop()
  if(v.until){minute.value=v.until;render();el('release').focus({preventScroll:true})}
 }
 el('mode').onchange=()=>{
  const mode=el('mode').value
  stop()
  books.set(selected.id,{mode,devices:{empty:0,meeting:3,ble:1,crowd:6,loss:0}[mode],link:'normal',links:[]})
  minute.value=mode==='crowd'?35:12
  render()
 }
 el('ble').onchange=()=>{stop();Object.assign(book(),{devices:+el('ble').value});delete book().releasedAt;render()}
 el('link').onchange=()=>{
  const p=book(),to=el('link').value
  if(to===p.link)return
  p.links.push({at:now(),before:p.link,start:p.onlineAt})
  if(to==='normal')p.onlineAt=now();else delete p.onlineAt
  p.link=to;delete p.releasedAt
  stop();render()
 }
 minute.oninput=()=>{stop();render()}
 el('play').onclick=()=>{
  if(timer)return stop()
  if(now()>=END-1){minute.value=0;render()}
  el('play').textContent=tr('정지','Pause','停止');el('play').setAttribute('aria-pressed','true')
  timer=setInterval(()=>{minute.stepUp();render();if(now()>=END-1)stop()},500)
 }
 el('reset').onclick=()=>{books=fresh();minute.value=12;select(rooms.find(r=>r.id===78))}
 el('twin').addEventListener('sectionshow',e=>{if(e.target.id!=='check')stop();if(e.target.id==='forecast')demand()})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})

 // Next week's demand from five past weeks of the same weekday.
 const imports=new Map()
 const mistakes={'2KB 이하의 예약 건수 파일만 사용하세요.':['Use a booking count file of 2 KB or less.','2KB以下の予約件数ファイルを使ってください。'],
  '예시와 같은 머리글과 5행을 사용하세요.':['Use the header of the sample and five rows.','例と同じ見出しと5行にしてください。'],'각 행에는 0~12 범위의 정수 9개만 입력하세요.':['Each row needs nine whole numbers from 0 to 12.','各行には0～12の整数を9個だけ入力してください。']}
 el('csv').setAttribute('aria-label',tr('예약 건수 CSV','Booking count CSV','予約件数のCSV'))
 el('csv').onchange=async e=>{
  const file=e.target.files[0],day=el('day').selectedIndex
  if(!file)return
  try{
   if(file.size>2048)throw Error('2KB 이하의 예약 건수 파일만 사용하세요.')
   imports.set(day,readCounts(await file.text()));el('error').textContent='';demand()
  }catch(error){el('error').textContent=tr(error.message,...(mistakes[error.message]||[error.message,error.message]))}
  finally{e.target.value=''}
 }
 el('clearData').onclick=()=>{imports.delete(el('day').selectedIndex);el('error').textContent='';demand()}
 function demand(){
  const day=el('day').selectedIndex,{next,mae}=forecast(imports.get(day)||historyFor(day))
  const peak=next.indexOf(Math.max(...next)),hour=h=>tr(h+9+'시',h+9+':00',h+9+'時')
  el('dataLabel').textContent=imports.has(day)?tr('내 CSV · 같은 요일 5주 · 회의실 12개','My CSV · 5 weeks · 12 rooms','自分のCSV・同じ曜日5週間・会議室12室'):
   tr('모의 예약 기록 · 같은 요일 5주 · 회의실 12개','Simulated bookings · 5 weeks · 12 rooms','模擬の予約記録・同じ曜日5週間・会議室12室')
  el('peak').textContent=tr(`${hour(peak)}에 가장 붐빕니다`,`Busiest at ${hour(peak)}`,`最も混むのは${hour(peak)}です`)
  el('bars').setAttribute('aria-label',tr('시간별 예상 예약','Expected bookings by hour','時間別の予約予測'))
  el('bars').replaceChildren(...next.map((v,h)=>{
   const b=document.createElement('button')
   b.type='button'
   b.innerHTML='<b></b><i></i><span></span>'
   b.children[0].textContent=v;b.children[2].textContent=tr(hour(h),String(h+9),hour(h))
   b.children[1].style.setProperty('--full',v/12)
   b.setAttribute('aria-label',tr(`${hour(h)} ${v}실`,`${hour(h)}, ${v} rooms`,`${hour(h)} ${v}室`))
   b.onclick=()=>pick(h)
   return b
  }))
  function pick(h){
   ;[...el('bars').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===h)))
   const left=12-next[h]
   el('pred').textContent=tr(`${hour(h)}에는 12실 중 ${next[h]}실이 예약되고 ${left}실이 남을 것으로 보입니다. ${left<=2?'다른 시간을 함께 안내할 준비를 하세요.':'방이 모자라지 않습니다.'} 같은 방법으로 지난주를 맞혀 보면 평균 ${mae.toFixed(1)}실 차이가 났습니다.`,
    `At ${hour(h)}, ${next[h]} of 12 rooms should be booked and ${left} free. ${left<=2?'Have other times ready to offer.':'There are enough rooms.'} Tested on last week, the same method was off by ${mae.toFixed(1)} rooms on average.`,
    `${hour(h)}は12室中${next[h]}室が予約され、${left}室が残る見込みです。${left<=2?'別の時間も案内できるようにしておきましょう。':'部屋は足りています。'}同じ方法で先週を当てると、平均${mae.toFixed(1)}室の差がありました。`)
  }
  pick(peak)
 }
 el('day').setAttribute('aria-label',tr('다음 주 요일','Day next week','来週の曜日'))
 el('day').onchange=demand
 demand()
 stop();scene.room(selected);render()
}

function loadPlan(){
 if(typeof floors!=='undefined'){startTwin();return}
 const main=document.querySelector('main'),message=document.createElement('section')
 message.id='planStatus'
 message.translate=false
 message.setAttribute('role','status')
 main.before(message)
 main.setAttribute('inert','')
 const retry=document.createElement('button')
 retry.textContent=tr('다시 시도','Retry','再試行')
 function failed(){
  message.textContent=tr('도면을 불러오지 못했습니다. 연결을 확인해 주세요. ','Floor plan unavailable. Check your connection. ','図面を読み込めません。接続を確認してください。')
  message.append(retry)
 }
 function request(){
  message.textContent=tr('도면을 다시 불러오고 있습니다…','Reloading floor plan…','図面を再読み込みしています…')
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
