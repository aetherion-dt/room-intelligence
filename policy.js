'use strict'
// One waiting time and three release rules, judged on two kinds of evidence: six simulated rooms and one recorded day.
const policyNames=tr(['예약 유지','시간 기준','장애 시 보류'],['Keep bookings','Timed release','Hold on outage'],['予約維持','時間基準','障害時は保留'])
const policyNotes=tr(['해제하지 않음','감지가 없으면 센서가 멈춰도 해제','센서가 답할 때만 해제'],['Never release','No detection means release, even if the sensor is down','Release only while the sensor answers'],['解除しない','検知がなければセンサー停止中でも解除','センサーが応答している間だけ解除'])
const waits=Array.from({length:21},(_,i)=>i+5)
const evidence={}   // panel id → {result(rule, wait), kept(), paint()}
const node=(tag,name,text)=>{
 const n=document.createElement(tag)
 if(name)n.className=name
 if(text!==undefined)n.textContent=text
 return n
}
const foldKept=id=>{try{return sessionStorage.getItem('fold '+location.pathname+' '+id)}catch{return null}}
let shown='six',selected=2,activeRoom=1,previousPolicy=null

const asked=Number(params.get('grace'))
if(waits.includes(asked))el('g').value=asked
if(['0','1','2'].includes(params.get('policy')))selected=Number(params.get('policy'))
el('policies').setAttribute('aria-label',tr('해제 방식','Release rule','解除方法'))
if(lang!=='ko')for(const [id,en,ja] of [['less','One minute less','1分短く'],['more','One minute more','1分長く']])el(id).setAttribute('aria-label',tr('',en,ja))
if(lang!=='ko')document.querySelector('[data-up]').setAttribute('aria-label',tr('','Back to the rule','基準に戻る'))
if(lang!=='ko')el('board').setAttribute('aria-label',tr('','Plan editor and walking routes','図面の編集と移動経路'))

// The waiting time is set on the chart of its own consequences.
const columns=waits.map(()=>{
 const column=node('span')
 column.append(node('span','miss'),node('span','back'))
 el('curve').querySelector('.bars').append(column)
 return column
})
el('rule').querySelector('.ticks').append(...waits.map(w=>node('span','',w%5?'':lang==='en'&&w<25?String(w):minutesText(w))))
const ruleButtons=policyNames.map((name,i)=>{
 const b=node('button')
 b.type='button'
 b.innerHTML=`<span><b>${name}</b><small>${policyNotes[i]}</small></span><span class="nums"><b></b><small></small></span>`
 b.onclick=()=>{selected=i;draw()}
 el('policies').append(b)
 return b
})
const gap=tr(' ',' ','')
const wrongText=n=>tr(`잘못 취소한 예약 ${n}건`,`${n} wrong release${n===1?'':'s'}`,`誤った解除 ${n}件`)
function answer(points,now){
 const {wait,back,wrong}=now
 if(!selected)return [evidence[shown].kept(),null]
 const first=wrong?tr(`${wait}분 기다리면 다른 팀이 ${back}분 더 쓸 수 있지만, 예약 ${wrong}건이 잘못 취소됩니다.`,`Waiting ${wait} minutes wins back ${back} minutes and makes ${wrong} wrong release${wrong===1?'':'s'}.`,`${wait}分待つと${back}分を取り戻し、${wrong}件を誤って解除します。`):
  tr(`${wait}분 기다리면 다른 팀이 ${back}분 더 쓸 수 있습니다. 잘못 취소한 예약은 없습니다.`,`Waiting ${wait} minutes wins back ${back} minutes with no wrong release.`,`${wait}分待つと${back}分を取り戻し、誤った解除はありません。`)
 const safer=measured.safer(points,wait),shorter=measured.shorter(points,wait)
 if(safer)return [first+gap+(safer.wrong?tr(`${safer.wait}분으로 늘리면 잘못 취소한 예약은 ${safer.wrong}건으로 줄고, 다른 팀이 쓸 수 있는 시간은 ${safer.back}분이 됩니다.`,`At ${safer.wait} minutes it drops to ${safer.wrong}, and ${safer.back} minutes come back.`,`${safer.wait}分なら${safer.wrong}件に減り、取り戻す時間は${safer.back}分になります。`):
  tr(`${safer.wait}분이면 잘못 취소한 예약이 없어지고 ${safer.back}분을 확보합니다.`,`At ${safer.wait} minutes there is none, and ${safer.back} minutes come back.`,`${safer.wait}分なら誤った解除はなくなり、${safer.back}分を取り戻せます。`)),safer.wait]
 if(shorter)return [first+gap+tr(`${shorter.wait}분으로 줄여도 잘못 취소한 예약은 늘지 않고 ${shorter.back}분을 확보합니다.`,`${shorter.wait} minutes makes no more mistakes and wins back ${shorter.back}.`,`${shorter.wait}分に縮めても誤った解除は増えず、${shorter.back}分を取り戻せます。`),shorter.wait]
 return [first+gap+(wrong?tr(`25분까지 기다려도 예약 ${wrong}건이 잘못 취소됩니다.`,`${wrong} remain${wrong===1?'s':''} even at 25 minutes.`,`25分まで延ばしても${wrong}件は残ります。`):tr('이보다 짧게 기다리면 잘못 취소하는 예약이 생깁니다.','This is the shortest wait without a wrong release.','誤った解除のない最短の猶予です。')),null]
}
// Hold a reference from the current evidence set. Re-evaluate both waits
// on the same inputs whenever the schedule or sensor assumptions change.
let pinned=null
const preview=node('div','waitPair')
el('answer').before(preview)
const headline=node('div','waitOptions')
const pin=node('button'),restore=node('button')
pin.type=restore.type='button'
pin.onclick=()=>{pinned={shown,selected,wait:+el('g').value};drawRule()}
restore.onclick=()=>{if(pinned){el('g').value=pinned.wait;pinned=null;draw();el('g').focus({preventScroll:true})}}
headline.append(pin,restore)
const compareRows=[0,1].map(()=>{
 const row=node('div','waitRow')
 row.innerHTML='<span></span><div><i></i></div><b></b><small></small>'
 preview.append(row)
 return row
})
preview.append(headline)
function previewWait(points,now,next,top){
 if(pinned&&(shown!==pinned.shown||selected!==pinned.selected))pinned=null
 preview.hidden=!selected
 if(!selected)return
 const compare=pinned?.wait??next??(now.wait===10?15:10)
 pin.textContent=tr('현재 값 고정','Pin this wait','現在値を固定')
 pin.disabled=compare===now.wait&&!!pinned
 restore.hidden=!pinned
 restore.textContent=tr(minutesText(compare)+'으로 복귀','Restore '+minutesText(compare),minutesText(compare)+'に戻す')
 ;[now,points[waits.indexOf(compare)]].forEach(({wait,back,wrong},i)=>{
  const [name,track,minutes,errors]=compareRows[i].children
  name.textContent=(i?(pinned?tr('고정','Pinned','固定'):tr('비교','Try','比較')):tr('현재','Now','現在'))+' '+minutesText(wait)
  track.firstChild.style.width=back/top*100+'%'
  minutes.textContent=minutesText(back)
  errors.textContent=lang==='en'?wrong+(wrong===1?' error':' errors'):wrongText(wrong)
  errors.className=wrong?'wrong':''
 })
}
function drawRule(){
 const g=+el('g').value,source=evidence[shown]
 const table=policyNames.map((_,k)=>waits.map(wait=>({wait,...source.result(k,wait)})))
 const points=table[selected],now=points[waits.indexOf(g)]
 const top=Math.max(1,...table.flat().map(p=>p.back)),worst=Math.max(3,...table.flat().map(p=>p.wrong))
 el('curve').style.setProperty('--unit',Math.min(7,Math.floor(33/worst))+'px')
 columns.forEach((column,i)=>{
  const {wait,back,wrong}=points[i]
  column.className=wait===g?'now':''
  column.lastChild.style.height=back/top*100+'%'
  if(column.firstChild.childElementCount!==wrong)column.firstChild.replaceChildren(...Array.from({length:wrong},()=>node('i')))
 })
 el('gv').textContent=minutesText(g)
 el('g').setAttribute('aria-valuetext',`${minutesText(g)}, ${tr(`${now.back}분 확보`,`${now.back} minutes won back`,`${now.back}分を回収`)}, ${wrongText(now.wrong)}`)
 const [text,next]=answer(points,now)
 previewWait(points,now,next,top)
 el('answer').textContent=text
 const better=el('better')
 better.disabled=next===null
 better.textContent=!selected?tr('유예를 쓰지 않는 방식입니다','This rule has no wait','猶予を使わない方法です'):next===null?tr('더 나은 유예가 없습니다','No better wait','これより良い猶予はありません'):tr(`${next}분으로 바꾸기`,`Use ${next} minutes`,`${next}分にする`)
 better.onclick=()=>{if(!pinned)pinned={shown,selected,wait:g};el('g').value=next;draw();el('g').focus({preventScroll:true})}
 el('nowWait').textContent=tr(`유예 ${g}분`,`${g} min wait`,`猶予 ${g}分`)
 el('nowResult').textContent=selected?tr(`${now.back}분 확보`,`${now.back} min back`,`${now.back}分を回収`)+'\n'+wrongText(now.wrong):policyNames[0]
 el('less').disabled=g===5
 el('more').disabled=g===25
 ruleButtons.forEach((b,k)=>{
  const {back,wrong,held}=table[k][waits.indexOf(g)]
  b.setAttribute('aria-pressed',k===selected)
  const [minutes,notes]=b.lastChild.children
  minutes.textContent=minutesText(back)
  notes.innerHTML=`<span class="${wrong?'wrong':''}">${wrongText(wrong)}</span>${k===2&&held!==undefined?`<span class="sep"> · </span><span>${tr(`보류 ${held}건`,`${held} held`,`保留 ${held}件`)}</span>`:''}`
 })
}
// Paint shares of a track: [class, from, to] between 0 and 1, plus single marks [class, at].
function fillTrack(track,parts,marks=[]){
 for(const old of track.querySelectorAll('i'))old.remove()
 for(const [kind,from,to] of [...parts,...marks.map(([k,at])=>[k,at,at])]){
  if(from>to)continue
  const i=node('i',kind)
  i.style.left=from*100+'%'
  if(to>from)i.style.width=(to-from)*100+'%'
  track.append(i)
 }
}

// Six simulated rooms during one hour.
const lanes=Array.from('ABCDEF',(id,i)=>{
 const row=node('div','lane'),b=node('button'),track=node('div','track')
 b.type='button'
 b.innerHTML=`<span class="room">${id}</span><span><b></b><small></small></span>`
 b.onclick=()=>choosePolicyRoom(i)
 row.append(b,track)
 el('lanes').append(row)
 return {row,b,track}
})
const late=node('input')
Object.assign(late,{type:'range',id:'l',min:0,max:30,value:14})
if(/^\d+$/.test(params.get('late')||'')&&+params.get('late')<=30)late.value=params.get('late')
if(params.get('fault')==='0')el('f').checked=false
lanes[1].track.append(late)
const axis=node('div','lane axis'),hours=node('div','track hours')
hours.append(...['09:00','09:15','09:30','09:45','10:00'].map(t=>node('span','',t)))
axis.append(node('span','',tr('점을 끌어 B실 도착을 바꾸세요','Drag the dot to change when B arrives','点を動かしてB室の到着を変更')),hours)
el('lanes').append(axis)
el('laneKeys').innerHTML=[['wait',tr('기다리는 동안','Waiting','待っている間')],['free',tr('확보한 시간','Won back','取り戻した時間')],['in',tr('사용 중','In use','使用中')],['clash',tr('잘못 취소한 예약','Wrong release','誤った解除')],['gap',tr('센서 미상','Sensor unknown','センサー不明')]].map(([k,t])=>`<span class="k ${k}">${t}</span>`).join('')
function roomStory(r,g){
 const who=r.arrival===null?tr('노쇼','No-show','未利用'):r.arrival?tr(`${r.arrival}분 늦음`,`${r.arrival} min late`,`${r.arrival}分遅れ`):tr('정시 도착','On time','定刻')
 const [state,tone]=r.error?[tr('잘못 취소','Wrong release','誤った解除'),'wrong']:r.release?[tr(`${60-g}분 확보`,`${60-g} min back`,`${60-g}分を回収`),'ok']:
  selected===2&&r.offline?[tr('센서 미상 · 보류','Unknown, held','不明のため保留'),'held']:
  r.arrival===null?[tr('빈 채로 유지','Kept empty','空室のまま維持'),'held']:[tr('유지','Kept','維持'),'']
 return {who:`${who} · ${peopleText(r.people)}`,state,tone}
}
// The hour comparison stays visible while the visitor inspects one instant.
const journey=node('div','journey')
journey.id='journey'
const cursor=node('input')
Object.assign(cursor,{type:'range',min:0,max:60,step:1,value:10,id:'bookingMinute'})
cursor.setAttribute('aria-label',tr('모의 예약 시각','Simulated booking time','模擬予約の時刻'))
const instant=node('b'),roomPick=node('select'),summary=node('div','momentSummary')
roomPick.setAttribute('aria-label',tr('예약을 살펴볼 방','Booking to inspect','予約を確認する部屋'))
for(const id of 'ABCDEF')roomPick.add(new Option(roomLabel(id),id))
roomPick.onchange=()=>choosePolicyRoom(roomPick.selectedIndex)
const heading=node('div','momentHeading')
heading.append(roomPick,instant,node('span','',tr('선택 시점 · 모의','Simulation at cursor','選択時点・模擬')))
const jumps=node('div','momentJumps')
summary.setAttribute('role','status')
journey.append(heading,cursor,jumps,summary)
el('laneKeys').after(journey)
const timeAt=m=>m===60?'10:00':'09:'+String(m).padStart(2,'0')
const events=[
 tr('예약 시작','Start','予約開始'),tr('판정','Decision','判定'),
 tr('도착','Arrival','到着'),tr('종료','End','終了')
].map(label=>{
 const button=node('button')
 button.type='button'
 button.append(node('span','',label),node('small'))
 button.onclick=()=>{cursor.value=button.value;inspectBooking()}
 return button
})
let inspected,cutoff
function inspectBooking(){
 const t=+cursor.value,r=inspected
 const {phase,sensor,ended,remaining}=bookingMoment(r,cutoff,t)
 const stage={
  waiting:tr('입실 대기','Awaiting arrival','入室待ち'),
  entered:tr('예약팀 입실','Team entered','予約者が入室'),
  returned:tr('대기팀 입실','Waiting team entered','待機組が入室'),
  displaced:tr('예약팀이 방을 잃음','Original team displaced','予約者が利用不可'),
  unused:tr('미사용 종료','Ended unused','未使用で終了')
 }[phase]
 const signal=sensor==='unknown'?tr('센서 미상','Sensor unknown','センサー不明'):sensor==='detected'?tr('재실 감지','Presence detected','在室検知'):tr('감지 없음','No detection','検知なし')
 let note=signal
 if(phase==='waiting'){
  note+=!selected?tr(' · 예약 유지',' · Booking retained',' · 予約維持'):
   remaining?tr(' · 판정까지 '+remaining+'분',' · Decision in '+remaining+' min',' · 判定まで'+remaining+'分'):
   tr(' · 장애로 해제 보류',' · Outage blocks release',' · 障害のため解除保留')
 }else if(phase==='returned'){
  note=ended?tr('미입실 · '+r.minutes+'분 재사용','No arrival · '+r.minutes+' min reused','未入室・'+r.minutes+'分再利用'):
   tr('예약팀 미도착으로 반환','Released while the booking team was absent','予約者不在で開放')
  if(r.offline)note+=' · '+signal
 }else if(phase==='displaced'){
  note=timeAt(r.arrival)+tr(' 도착',' arrival',' 到着')+' · '+timeAt(cutoff)+tr(' 잘못 취소',' wrong release',' 誤解除')
  if(r.offline)note+=' · '+signal
 }else if(phase==='entered')note=timeAt(r.arrival)+' · '+signal
 instant.textContent=timeAt(t)
 summary.dataset.phase=phase
 summary.textContent=(ended&&phase!=='unused'?tr('종료 · ','Ended · ','終了 · '):'')+stage+' — '+note
 cursor.setAttribute('aria-valuetext',timeAt(t)+' · '+stage)
 for(const b of events)b.setAttribute('aria-pressed',+b.value===t)
 for(const {track} of lanes)track.style.setProperty('--minute',t/60*100+'%')
}
cursor.oninput=inspectBooking
function drawJourney(r,g){
 inspected=r;cutoff=g
 roomPick.selectedIndex=activeRoom
 const times=[0,selected?g:null,r.arrival,60]
 events.forEach((b,i)=>{
  b.value=times[i]??-1
  b.disabled=times[i]===null
  b.lastChild.textContent=b.disabled?'—':timeAt(times[i])
 })
 const order=events.slice().sort((a,b)=>(a.disabled?61:+a.value)-(b.disabled?61:+b.value))
 if(order.some((b,i)=>jumps.children[i]!==b))jumps.replaceChildren(...order)
 inspectBooking()
}
function drawHour(p,g){
 drawJourney(p.rows[activeRoom],g)
 p.rows.forEach((r,i)=>{
  const {b,track}=lanes[i],{who,state,tone}=roomStory(r,g)
  const [title,note]=b.lastChild.children
  title.textContent=who
  note.textContent=state
  note.className=tone
  b.setAttribute('aria-pressed',i===activeRoom)
  const at=n=>n/60,parts=[]
  if(r.offline&&selected)parts.push(['gap',0,1])
  if(selected&&!(r.offline&&selected===2))parts.push(['wait',0,at(g)])
  if(r.release)parts.push(r.error?['clash early',at(g),at(r.arrival)]:['free',at(g),1])
  if(r.arrival!==null)parts.push([r.error?'clash':r.offline?'in low':'in',at(r.arrival),1])
  fillTrack(track,parts,[...selected?[['now',at(g)]]:[],...r.arrival===null||i===1?[]:[['dot',at(r.arrival)]]])
 })
 late.setAttribute('aria-label',tr('B실 도착 지연','Delay in Room B','B室の到着遅れ'))
 late.setAttribute('aria-valuetext',minutesText(+late.value))
}
window.choosePolicyRoom=i=>{activeRoom=i;draw()}

function adviceText(text){
 const wait=/^유예 (\d+)분으로 변경$/.exec(text)
 return wait?tr(`유예를 ${wait[1]}분으로 바꾸기`,`Wait ${wait[1]} minutes`,`猶予を${wait[1]}分に変更`):
  text==='센서 복구 후 재판정'?tr('C·D실 센서를 고친 뒤 다시 판정','Repair the sensors in C and D, then judge again','C・D室のセンサー復旧後に再判定'):
  text==='장애 시 보류 정책 검토'?tr('장애 시 보류로 바꾸기','Switch to Hold on outage','「障害時は保留」に変更'):
  tr('25분보다 늦게 옵니다. 해제 전에 이용 여부를 물어보세요.','Later than 25 minutes. Ask before releasing.','25分より遅い到着です。解除前に利用の有無を確認してください。')
}
const issueText=text=>text.replace(/^([A-F]) · /,(_,r)=>roomLabel(r)+' · ')
 .replace('축척 필요',tr('축척이 필요합니다','set the scale first','縮尺が必要です')).replace('출입구 없음',tr('출입구가 없습니다','no door placed','出入口がありません'))
 .replace(/^(.*)(좌석 부족|통로 단절) · 접근 가능한 빈자리 (\d+)석 \/ 필요 (\d+)석 · 팀 전체 미배정$/,(_,room,why,free,need)=>room+(why==='좌석 부족'?tr('자리가 모자랍니다','not enough seats','席が足りません'):tr('통로가 끊겼습니다','the path is broken','通路が途切れています'))+tr(` (갈 수 있는 빈자리 ${free}석, 필요 ${need}석)`,` (${free} reachable, ${need} needed)`,`（行ける空席 ${free}、必要 ${need}）`))
const signed=n=>(n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(1)
const pointsText=n=>tr(signed(n).replace('+','')+'점',signed(n).replace('+','')+' pts',signed(n).replace('+','')+'点')
function showPriorities(scores,current,g,weights){
 const items=roomPriorities(scores,selected,g,+late.value,el('f').checked)
 el('queueTitle').textContent=tr(`우선 점검 · ${items.length?items.length+'실':'없음'}`,`Check first · ${items.length?items.length+' room'+(items.length===1?'':'s'):'nothing'}`,`優先点検 · ${items.length?items.length+'室':'なし'}`)
 const before=recoveryCost(current,...weights)
 // Both dead sensors are repaired together, so they share one entry.
 const groups=[]
 for(const r of items){
  const apply=r.offline?'repair':r.missed?'hold':r.preview?'wait '+r.arrival:'',same=apply&&groups.find(x=>x.apply===apply)
  if(same)same.rooms.push(r)
  else groups.push({apply,rooms:[r]})
 }
 el('queue').innerHTML=groups.map(({apply,rooms},i)=>{
  const [r]=rooms,sum=key=>rooms.reduce((n,x)=>n+Number(x[key]),0),missing=sum('missing'),moved=rooms.reduce((n,x)=>n+(x.error?x.moved:0),0),missed=sum('missed')
  const flags=[missing?tr(`${missing}명 앉을 자리 없음`,`${missing} without a seat`,`${missing}人の席なし`):'',moved?tr(`${moved}명을 잘못 내보냄`,`${moved} wrongly sent away`,`${moved}人を誤って退出`):'',
   r.offline?tr('센서 장애','sensor down','センサー障害'):'',missed?tr(`빈 채로 ${missed*(60-g)}분`,`${missed*(60-g)} min not won back`,`${missed*(60-g)}分が未回収`):''].filter(Boolean)
  let effect=''
  if(r.preview){
   const next=assignSeats(r.preview,el('closed').checked,+el('limit').value,+el('speed').value,plan)
   const after=recoveryCost(next,...weights)
   effect=`<small>${tr('6실 합계','All six rooms','6室合計')} · ${tr('확보한 시간','won back','回収')} ${current.minutes} → ${r.preview.minutes}${tr('분',' min','分')}, ${tr('잘못 취소한 예약','wrong','誤り')} ${current.errors} → ${r.preview.errors}, ${tr('순점수','net','純点数')} ${pointsText(before.net)} → ${pointsText(after.net)}</small>`
  }
  const ids=rooms.map(x=>x.room),name=tr(ids.join('·')+'실',(ids.length>1?'Rooms ':'Room ')+ids.join(', '),ids.join('・')+'室')
  return `<li><p><b>${i+1}. ${name}</b> · ${flags.join(' · ')}</p>${apply?`<button type="button" data-apply="${apply}">${adviceText(r.action)}</button>`:`<p>${adviceText(r.action)}</p>`}${effect}</li>`
 }).join('')||`<li><p>${tr('지금 조건에서는 점검할 방이 없습니다.','Nothing to check under these conditions.','この条件で点検する部屋はありません。')}</p></li>`
}
el('queue').onclick=e=>{
 const apply=e.target.closest('[data-apply]')?.dataset.apply
 if(!apply)return
 if(apply==='repair')el('f').checked=false
 else if(apply==='hold')selected=2
 else el('g').value=apply.slice(5)
 draw()
 el('queueTitle').closest('summary').focus({preventScroll:true})
}
function compareRooms(data,g,weights){
 const scores=data.map(p=>roomScores(p,+el('speed').value,...weights))
 showPriorities(scores[selected],data[selected],g,weights)
 const mark=i=>i===selected?' class="chosen"':''
 el('compareHead').innerHTML=`<tr><th>${tr('방','Room','部屋')}</th>${policyNames.map((n,i)=>`<th scope="col"${mark(i)}>${n}</th>`).join('')}</tr>`
 const changed=[],rows=[]
 scores[0].forEach((base,j)=>{
  const cells=scores.map(c=>c[j]),differs=cells.some(c=>c.release!==base.release)
  if(differs)changed.push(base.room)
  if(!differs&&el('diffOnly').checked)return
  rows.push(`<tr><th scope="row">${base.room}${base.offline?`<small>${tr('장애','down','障害')}</small>`:''}</th>${cells.map((c,i)=>`<td${mark(i)}><span class="${c.error?'wrong':c.release?'ok':''}">${c.error?tr(`취소로 ${c.moved}명 이동`,`Wrong, ${c.moved} people`,`誤解除 ${c.moved}人`):c.release?tr(`${c.minutes}분 확보`,`${c.minutes} min back`,`${c.minutes}分回収`):tr('유지','Kept','維持')}</span><small>${pointsText(c.net)}</small></td>`).join('')}</tr>`)
 })
 el('compareBody').innerHTML=rows.join('')||`<tr><td colspan="4">${tr('세 방식의 판정이 모두 같습니다.','All three rules agree.','3つの方法の判定は同じです。')}</td></tr>`
 el('compareTitle').textContent=changed.length?tr(`방별 비교 · ${changed.join('·')}실에서 갈림`,`Room by room · differs in ${changed.join(', ')}`,`部屋別の比較 · ${changed.join('・')}室で違い`):tr('방별 비교 · 모두 같음','Room by room · no difference','部屋別の比較 · 違いなし')
}
function showCosts(data,g){
 const weights=[+el('roomRate').value,+el('interrupt').value,+el('unseated').value]
 compareRooms(data,g,weights)
 const scores=data.map(p=>recoveryCost(p,...weights)),v=scores[selected],p=data[selected]
 el('costTitle').textContent=tr(`비용과 추천 · 순점수 ${pointsText(v.net)}`,`Costs and suggestion · net ${pointsText(v.net)}`,`費用と推奨 · 純点数 ${pointsText(v.net)}`)
 el('costHead').innerHTML=`<tr>${tr(['해제 방식','가치','비용','순점수'],['Rule','Value','Cost','Net'],['解除方法','価値','費用','純点数']).map(t=>`<th>${t}</th>`).join('')}</tr>`
 el('costRows').innerHTML=scores.map((c,i)=>`<tr${i===selected?' class="chosen"':''}><th scope="row">${policyNames[i]}</th><td>${c.benefit.toFixed(1)}</td><td>${c.cost.toFixed(1)}</td><td>${signed(c.net)}</td></tr>`).join('')
 el('costBreakdown').textContent=tr(`비용은 중단 ${v.disruption.toFixed(1)}점, 걷기 ${v.walking.toFixed(1)}점, 미배정 ${v.shortage.toFixed(1)}점입니다. ${p.moved}명이 방을 잃습니다.`,`Costs: interruption ${v.disruption.toFixed(1)}, walking ${v.walking.toFixed(1)}, unseated ${v.shortage.toFixed(1)} points. ${p.moved} people lose their room.`,`費用は中断${v.disruption.toFixed(1)}点、歩行${v.walking.toFixed(1)}点、未割当${v.shortage.toFixed(1)}点です。${p.moved}人が部屋を失います。`)
 const budget=+el('budget').value,rates=Array.from(el('roomRate').options,o=>Number(o.value))
 const {threshold,excess,minimum}=releaseThreshold(p,v.cost,budget,rates)
 el('threshold').textContent=excess?tr(`지금 조건은 허용한 건수를 ${excess}건 넘습니다.`,`The current setting exceeds your limit by ${excess}.`,`現在の条件は許容数を${excess}件超えています。`):
  threshold===null?tr('확보한 시간이 없어 손익을 따질 수 없습니다.','No time is won back, so there is nothing to weigh.','取り戻した時間がないため損益を計算できません。'):
  tr(`1실·분이 ${threshold.toFixed(2)}점을 넘으면 이득입니다.${minimum===null?' 고를 수 있는 점수로는 비용을 넘지 못합니다.':''}`,`It pays off above ${threshold.toFixed(2)} points per room-minute.${minimum===null?' No selectable value covers the cost.':''}`,`1室・1分が${threshold.toFixed(2)}点を超えると得です。${minimum===null?'選べる点数では費用を超えません。':''}`)
 advise(p,g)
}
function advise(current,g){
 const best=recommendPolicy(+late.value,el('f').checked,+el('budget').value,g)
 const same=selected===best.index&&g===best.grace
 const name=best.index?tr(`${policyNames[best.index]}, 유예 ${best.grace}분`,`${policyNames[best.index]}, ${best.grace} minutes`,`${policyNames[best.index]}、猶予${best.grace}分`):policyNames[0]
 el('advice').textContent=tr('추천: ','Suggestion: ','推奨：')+name+' · '+tr(`확보한 시간 ${current.minutes} → ${best.minutes}분, 잘못 취소한 예약 ${current.errors} → ${best.errors}건`,`won back ${current.minutes} → ${best.minutes} min, wrong releases ${current.errors} → ${best.errors}`,`取り戻した時間 ${current.minutes} → ${best.minutes}分、誤った解除 ${current.errors} → ${best.errors}件`)
 el('applyPolicy').disabled=same
 el('applyPolicy').textContent=same?tr('이미 추천 설정입니다','Already in use','すでに推奨設定です'):tr('추천 적용','Apply','推奨を適用')
 el('applyPolicy').onclick=()=>{
  previousPolicy={selected,g}
  selected=best.index
  el('g').value=best.grace
  el('rollback').hidden=false
  draw()
 }
}
el('rollback').onclick=()=>{
 selected=previousPolicy.selected
 el('g').value=previousPolicy.g
 el('rollback').hidden=true
 draw()
 el('applyPolicy').focus({preventScroll:true})
}
evidence.six={
 result:(rule,wait)=>{
  const p=policyScores(wait,+late.value,el('f').checked)[rule]
  return {back:p.minutes,wrong:p.errors}
 },
 kept:()=>tr('예약을 유지하면 잘못 취소한 예약은 없지만 노쇼 2실이 10:00까지 비어 있습니다.','Keeping every booking avoids wrong releases, but two no-show rooms stay empty until 10:00.','予約を維持すると誤った解除はありませんが、未利用の2室が10:00まで空いたままです。'),
 paint(){
  const g=+el('g').value,closed=el('closed').checked,limit=+el('limit').value,speed=+el('speed').value
  el('lv2').textContent=tr(limit+'석',String(limit),limit+'席')
  el('sv').textContent=speed.toFixed(1)+' m/s'
  const data=simulate(g,+late.value,el('f').checked,closed,limit,speed,plan),p=data[selected]
  if(plan)paintPlan(p,speed)
  else floor(p,closed,speed)
  teamList(p,speed)
  drawHour(p,g)
  window.showPolicyView?.(p,activeRoom,g,closed,speed,plan)
  showCosts(data,g)
 }
}
if(matchMedia('(min-width:960px)').matches&&!foldKept('queueFold'))el('queueFold').open=true
function draw(){
 drawRule()
 evidence[shown].paint()
}
el('methodText').textContent=tr('모의 예약 6건의 도착 시각을 미리 알고 비교합니다. 대기 시간이 지나도 사람이 감지되지 않으면 예약을 취소합니다. 실제로 방을 쓰는 팀의 예약까지 취소하면 잘못 취소한 건으로 셉니다. 시간 기준은 센서가 멈춘 방도 해제하고 장애 시 보류는 센서가 정상인 방만 판정합니다. 아무도 오지 않은 방에서만 예약 취소 시점부터 10:00까지를 다른 팀이 쓸 수 있는 시간으로 셉니다. 추천은 유예 5~25분과 세 방식 가운데 허용한 건수 안에서 확보하는 시간이 가장 긴 조합입니다. 걷는 시간은 합성 도면의 통로 길이를 보행 속도로 나눈 값이고, 먼저 온 팀부터 같은 줄에 앉힙니다.',
 'The arrival times of the six simulated bookings are known in advance. A room is released when nothing is detected during the wait. If the team arrives later, that release was wrong. Timed release also frees rooms whose sensor is down; Hold on outage judges only rooms with a working sensor. A waiting team is assumed to move in at once, so the time left until 10:00 counts as won back. The suggestion is the rule and wait from 5 to 25 minutes that wins back most within your limit. Walking time is the aisle length on the simulated plan divided by walking speed. Teams are seated in one row, first come first served.',
 '合成予約6件の到着時刻はあらかじめ分かっています。猶予が終わるまで検知がなければ解除し、後からチームが来れば誤った解除です。時間基準はセンサーが止まった部屋も解除し、障害時は保留は正常な部屋だけを判定します。解除後すぐ別のチームが使うと仮定し、10:00までの残りを取り戻した時間とします。推奨は猶予5〜25分と3つの方法のうち、許容数の範囲で取り戻す時間が最も長い組み合わせです。歩行時間は合成図面の通路の長さを歩行速度で割った値で、先に来たチームから同じ列に座ります。')
for(const [id,step] of [['less',-1],['more',1]])el(id).onclick=()=>{el('g').value=+el('g').value+step;draw()}
for(const id of ['g','l','f','limit','speed','closed'])el(id).addEventListener('input',draw)
for(const id of ['roomRate','interrupt','unseated','budget','diffOnly'])el(id).addEventListener('change',draw)
el('policyPage').addEventListener('sectionshow',e=>{
 if(!evidence[e.target.id])return
 shown=e.target.id
 e.target.prepend(el('rule'))
 draw()
})
