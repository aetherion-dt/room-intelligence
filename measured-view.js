'use strict'
// The recorded day: a real headcount and a sensor estimate from one office room, with an assumed timetable on top.
;(()=>{
 const hm=s=>[Math.floor(s/3600),Math.floor(s/60)%60].map(n=>String(n).padStart(2,'0')).join(':')
 const span=(a,b)=>hm(a)+'–'+hm(b)
 const whole=s=>Math.round(s/60)
 const {open,close}=measured
 el('measured').innerHTML=`<section class="card" id="dayCard">
 <h2>${tr('사무실 1실','One office','事務室1室')} · 2017-12-23</h2>
 <p><small>${tr('인원은 실제 기록, 센서는 조도로 추정한 값입니다. 예약은 가정이며 09시부터 21시까지 빈틈없이 잡혀 있다고 봅니다.','Headcount is recorded and the sensor is an estimate from light levels. Bookings are assumed: back to back from 09:00 to 21:00.','人数は実際の記録、センサーは照度からの推定です。予約は仮定で、9時から21時まで隙間なく入っているとします。')}</small></p>
 <div class="head"><span id="lengthLabel">${tr('가정한 예약 길이','Assumed booking length','仮定した予約の長さ')}</span><div class="choice" role="group" aria-labelledby="lengthLabel">${[30,60].map(n=>`<button type="button" data-length="${n}">${minutesText(n)}</button>`).join('')}</div></div>
 <div id="dayTracks">${[0,1].map(()=>`<div class="half"><div class="track hours"></div><p>${tr('기록된 인원 (1–3명)','Recorded people (1 to 3)','記録された人数（1〜3人）')}</p><div class="track people"></div><p>${tr('센서 추정','Sensor estimate','センサー推定')}</p><div class="track seen"></div><p>${tr('예약별 결과','Result per booking','予約ごとの結果')}</p><div class="track slots"></div></div>`).join('')}</div>
 <p class="keys">${[['in',tr('사람 있음','Occupied','在室')],['gap',tr('기록 없음(미상)·보류','No record (unknown), held','記録なし（不明）・保留')],['free',tr('확보한 시간','Won back','取り戻した時間')],['clash',tr('잘못 취소한 예약','Wrong release','誤った解除')]].map(([k,t])=>`<span class="k ${k}">${t}</span>`).join('')}</p>
 </section>
 <section class="card" id="quiet">
 <label class="check"><input type="checkbox" id="quietOn"><span>${tr('센서가 1시간 멈췄다고 가정','Assume the sensor was silent for an hour','センサーが1時間止まったと仮定')}</span></label>
 <label id="quietRow"><span>${tr('멈춘 시간','Silent','止まった時間')} <b id="quietTime"></b></span><input type="range" id="quietAt" min="540" max="1200" step="15" value="720"></label>
 <p id="quietNote" aria-live="polite"></p>
 <div id="noonCase" translate="no">
 <h3>${tr('한 명이 있는데 예약을 풀면?','Release a room still in use?','1人いる部屋の予約を解除すると？')}</h3>
 <small>${tr('별도 모의 예약 12:00–12:30 · 대기 10분','Fixed example · simulated booking 12:00–12:30 · 10 min grace','独立した模擬予約 12:00–12:30・猶予10分')}</small>
 <label class="check"><input type="checkbox" id="maskNoon" checked>${tr('11:15–12:15 조도 추정값 누락 가정','Simulate missing light estimates 11:15–12:15','11:15–12:15の照度推定値を欠測と仮定')}</label>
 <div class="noonSteps" role="group" aria-label="${tr('비교 시각','Compare times','比較時刻')}">${[9,10,15].map((m,j)=>`<button type="button" data-noon="${m}">${hm(43200+60*m)}<small>${[tr('1분 전','Before','1分前'),tr('판단','Decision','判定'),tr('5분 후','After','5分後')][j]}</small></button>`).join('')}</div>
 <div id="noonResult" role="status" aria-atomic="true"></div></div>
 </section>
 <section class="card" id="slot">
 <div class="head"><button type="button" id="slotBack" aria-label="${tr('이전 예약','Previous booking','前の予約')}">‹</button><h2 id="slotTitle"></h2><button type="button" id="slotNext" aria-label="${tr('다음 예약','Next booking','次の予約')}">›</button></div>
 <div class="track" id="slotTrack"></div><div class="track hours" id="slotHours"></div>
 <p id="slotText" aria-live="polite"></p>
 <p><a class="tap" id="slotSource" target="_blank" rel="noopener"></a></p>
 <div class="examples" id="slotJump"></div>
 </section>
 <section id="evenings" class="card">
 <h2>${tr('다른 날도 같은 규칙이 통할까요?','Does the rule hold on other days?','別の日でも同じルールが通用する？')}</h2>
 <p id="eveningBasis"></p>
 <div id="eveningResults" role="list"></div>
 <div id="eveningTrade" tabindex="-1"><p id="eveningDelta" role="status"></p><button id="eveningTry" type="button" hidden></button></div>
 <p><small id="eveningNote"></small></p>
 </section>
 <details class="fold" id="dayMethod"><summary>${tr('자료와 계산 방식','Data and method','データと計算方法')}</summary>
 <p>${tr('센서 추정값으로 방이 대기 시간 내내 비어 보이면 가상 예약을 취소합니다. 실제 인원 기록에서 취소 당시 사람이 있었거나 예약 종료 전에 누군가 들어왔다면 잘못 취소한 예약으로 셉니다.','The rule only sees the sensor estimate. The recorded headcount decides afterwards whether it was right. A booking is released once the room has looked empty for the whole wait. If anybody is recorded before the booking ends, the release was wrong.','判定にはセンサー推定だけを使い、正しかったかは実際の人数記録で確かめます。猶予の間ずっと空室に見えれば解除します。予約の終了前に人が記録されれば誤った解除です。')}</p>
 <p>${tr('60초 넘게 기록이 끊기면 미상입니다. 장애 시 보류는 그때 유예를 처음부터 다시 재고, 시간 기준은 빈 것으로 봅니다. 잘못 취소한 예약은 제외하고, 취소 후 빈방으로 기록된 시간만 다른 팀이 쓸 수 있는 시간으로 셉니다. 기록이 없는 시간은 제외합니다.','More than 60 seconds without a sample is unknown. Hold on outage then restarts the wait, while Timed release treats it as empty. Unrecorded time after a release is not counted as won back.','60秒を超えて記録が途切れると不明です。障害時は保留はそこで猶予を測り直し、時間基準は空室とみなします。解除後の記録がない時間は取り戻した時間に含めません。')}</p>
 <p>${tr('세 날짜 모두 같은 방의 기록입니다. 예약과 센서 장애는 가정입니다. 12월 22일에 학습한 조도 기준을 세 날짜에 똑같이 적용했습니다.','All three dates use the same room and the same light model fitted on 22 December. Bookings and the added outage are hypothetical.','3日とも同じ部屋で、12月22日に学習した照度の基準を使います。予約とセンサー停止は仮定です。')}</p>
 <p><small>Singh, A. &amp; Chaudhari, S. (2018). <a href="https://doi.org/10.24432/C5P605" target="_blank" rel="noopener">Room Occupancy Estimation</a> · UCI Machine Learning Repository · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. ${tr('12월 23일의 시각과 인원, 조도 추정을 구간으로 묶었습니다.','Times, headcount and light-based estimates of 23 December, merged into runs.','12月23日の時刻・人数・照度推定を区間にまとめました。')}</small></p></details>`
 let minute=10
 function showNoon(){
  const {count,estimate,timed,safe}=measured.noon(measuredDay,minute,el('maskNoon').checked)
  for(const btn of el('noonCase').querySelectorAll('button'))btn.setAttribute('aria-pressed',+btn.dataset.noon===minute)
  const labels={
   released:tr('12:10 취소','Released 12:10','12:10 解除'),
   hold:tr('판단 보류','On hold','判定保留'),
   keep:tr('예약 유지','Kept','予約維持'),
   wait:tr('1분 더 대기','Wait 1 min','あと1分')
  }
  const people=n=>n===null?tr('신호 없음','Missing','欠測'):tr(n+'명',n+' person',n+'人')
  const note=estimate!==null?
   timed==='released'?tr('신호가 돌아와도 이미 취소한 예약은 복원되지 않습니다.','The signal is back. The released booking stays cancelled.','受信が再開しても解除した予約は元に戻りません。'):
   tr('조도 추정값이 있어 두 방식 모두 예약을 유지합니다.','Both rules detect occupancy and keep the booking.','どちらも在室を検知し、予約を維持します。'):
   timed==='released'?tr('신호가 없는 10분을 빈방으로 간주해 사용 중인 예약을 취소했습니다.','Counting 10 silent minutes as empty cancelled an occupied booking.','欠測の10分間を空室とみなし、利用中の予約を解除しました。'):
   tr('시간 기준은 신호가 없는 9분을 빈방으로 셉니다.','Timed release counts nine silent minutes as empty.','時間基準では欠測の9分間を空室とみなします。')
  el('noonResult').innerHTML=`<p>${hm(43200+60*minute)} · ${tr('기록 인원','Recorded','実測人数')} ${people(count)} · ${tr('조도 추정','Light estimate','照度推定')} ${people(estimate)}</p>
   <div class="noonPair">${[timed,safe].map((state,j)=>`<div class="${state}"><small>${policyNames[j+1]}</small><b>${labels[state]}</b></div>`).join('')}</div><p>${note}</p>`
 }
 el('maskNoon').onchange=showNoon
 el('noonCase').querySelectorAll('button').forEach(btn=>btn.onclick=()=>{minute=+btn.dataset.noon;showNoon()})
 showNoon()
 const halves=Array.from(el('dayTracks').children,(box,i)=>({from:(9+6*i)*3600,to:(15+6*i)*3600,box,find:name=>box.querySelector('.'+name)}))
 for(const {box,from,find} of halves)find('hours').append(...Array.from({length:7},(_,k)=>node('span','',from/3600+k+(k?'':tr('시','h','時')))))
 let length=params.get('len')==='60'?60:30,start=null
 const quietAsked=/^(\d\d):(00|15|30|45)$/.exec(params.get('quiet')||'')
 if(quietAsked&&quietAsked[1]>=9&&quietAsked[1]<=20){
  el('quietOn').checked=true
  el('quietAt').value=quietAsked[1]*60+ +quietAsked[2]
 }
 let runs=measuredDay,memo=new Map()
 function prepare(){
  const from=el('quietAt').value*60
  runs=el('quietOn').checked?measured.outage(measuredDay,from,from+3600):measuredDay
  memo=new Map()
 }
 function dayFor(rule,wait){
  const key=rule+' '+wait
  if(!memo.has(key))memo.set(key,measured.day(runs,{wait,length,hold:rule===2}))
  return memo.get(key)
 }
 const recordedEmpty=whole(measured.spent(measuredDay,open,close,n=>n===0))
 function kept(b){
  return {...b,at:null,kind:b.first===null?'idle':'used'}
 }
 function bookings(){
  const {bookings:list}=dayFor(selected,+el('g').value)
  return selected?list:list.map(kept)
 }
 const inside=(a,b,{from,to})=>[(Math.max(a,from)-from)/(to-from),(Math.min(b,to)-from)/(to-from)]
 const overlaps=(a,b,range)=>b>range.from&&a<range.to
 function outcome(b){
  if(b.kind==='freed')return [['wait',b.start,b.at],['free',b.at,b.end]]
  if(b.kind==='wrong')return [['wait',b.start,b.at],['clash early',b.at,b.after],['clash',b.after,b.end]]
  return [[{held:'held',used:'in thin',idle:'none'}[b.kind],b.start,b.end]]
 }
 function story(b){
  const back=whole(b.back)
  if(b.kind==='wrong'){
   const people=measured.countAt(runs,b.after)
   return b.inside?tr(`${hm(b.at)}에 가상 예약을 취소했지만 그때 ${b.people}명이 안에 있었습니다. 이 예약은 유지했어야 합니다.`,`Released at ${hm(b.at)} while ${b.people} ${b.people===1?'person was':'people were'} inside. The release was wrong.`,`${hm(b.at)}に解除しましたが、そのとき${b.people}人が中にいました。誤った解除です。`):
    tr(`${hm(b.at)}에 가상 예약을 취소했는데 ${hm(b.after)}에 ${people}명이 왔습니다. 이 예약은 유지했어야 합니다.`,`Released at ${hm(b.at)}, but ${people} ${people===1?'person':'people'} came at ${hm(b.after)}. The release was wrong.`,`${hm(b.at)}に解除しましたが、${hm(b.after)}に${people}人が来ました。誤った解除です。`)
  }
  if(b.kind==='freed')return (b.first===null?tr(`${hm(b.at)}에 해제했고 ${hm(b.end)}까지 아무도 오지 않았습니다. ${back}분을 확보했습니다.`,`Released at ${hm(b.at)} and nobody came until ${hm(b.end)}. ${back} minutes won back.`,`${hm(b.at)}に解除し、${hm(b.end)}まで誰も来ませんでした。${back}分を取り戻しました。`):
   tr(`${hm(b.last)}에 모두 나갔고 ${hm(b.at)}에 해제해 ${back}분을 확보했습니다.`,`Everybody left at ${hm(b.last)}. Released at ${hm(b.at)}, ${back} minutes won back.`,`${hm(b.last)}に全員が退室し、${hm(b.at)}に解除して${back}分を取り戻しました。`))+
   (b.blank?gap+tr(`기록이 없는 ${whole(b.blank)}분은 세지 않았습니다.`,`${whole(b.blank)} unrecorded minute${whole(b.blank)===1?' is':'s are'} not counted.`,`記録のない${whole(b.blank)}分は数えていません。`):'')
  if(b.kind==='held')return tr('센서 값이 없어 유예를 다시 재느라 해제하지 않았습니다. ','Without a sensor reading the wait restarted, so nothing was released. ','センサーの値がなく猶予を測り直したため、解除しませんでした。')+
   (b.mistake?tr('예약을 취소했다면 이 방을 쓰는 팀이 피해를 봤을 겁니다.','A release would have been wrong.','解除していれば誤った解除でした。'):tr(`실제로는 비어 있어 ${whole(b.missed)}분을 확보하지 못했습니다.`,`The room was empty, so ${whole(b.missed)} minutes were not won back.`,`実際は空室で、${whole(b.missed)}分を取り戻せませんでした。`))
  if(!selected)return b.first===null?tr('아무도 오지 않았지만 예약을 끝까지 유지했습니다.','Nobody came, but the booking was kept to the end.','誰も来ませんでしたが、予約を最後まで維持しました。'):tr('사람이 있었고 예약을 유지했습니다.','The room was used and the booking was kept.','利用があり、予約を維持しました。')
  return b.first===null?tr('비어 있었지만 유예가 끝나기 전에 예약이 끝났습니다.','The room was empty, but the booking ended before the wait did.','空室でしたが、猶予の前に予約が終わりました。'):tr('유예 시간만큼 계속 빈 적이 없어 해제하지 않았습니다.','The room never looked empty for the whole wait, so it was kept.','猶予の間ずっと空室になることがなく、解除しませんでした。')
 }
 function paintDay(list,picked){
  for(const half of halves){
   const inHalf=runs.filter(([a,b])=>overlaps(a,b,half)),place=([kind,a,b])=>[kind,...inside(a,b,half)]
   fillTrack(half.find('people'),inHalf.filter(r=>r[3]!==0).map(([a,b,,n])=>place([n===null?'gap':'in n'+n,a,b])))
   fillTrack(half.find('seen'),inHalf.filter(r=>r[2]!==0).map(([a,b,n])=>place([n===null?'gap':'in',a,b])))
   const slots=list.filter(b=>overlaps(b.start,b.end,half))
   fillTrack(half.find('slots'),[...slots.flatMap(b=>outcome(b).map(place)),...slots.filter(b=>b===picked).map(b=>place(['pick',b.start,b.end]))],slots.slice(1).map(b=>['edge',inside(b.start,b.end,half)[0]]))
  }
 }
 function paintSlot(list,b){
  const range={from:b.start,to:b.end},place=([kind,a,z])=>[kind,...inside(a,z,range)]
  const parts=[]
  if(selected)parts.push(place(['wait',b.start,b.at??b.end]))
  if(b.at!==null)parts.push(place([b.after?'clash early':'free',b.at,b.after??b.end]))
  for(const [a,z,,n] of runs.filter(r=>overlaps(r[0],r[1],range)&&r[3]>0))if(b.at===null||z<=b.at||a>=b.at)parts.push(place([b.at!==null&&a>=b.at?'clash':'in',a,z]))
   else parts.push(place(['in',a,b.at]),place(['clash',b.at,z]))
  for(const [a,z] of runs.filter(r=>overlaps(r[0],r[1],range)&&r[2]===null))parts.push(place(['gap',a,z]))
  fillTrack(el('slotTrack'),parts,b.at===null?[]:[['now',inside(b.at,b.at,range)[0]]])
  el('slotHours').replaceChildren(...[0,1/3,2/3,1].map(k=>node('span','',hm(b.start+(b.end-b.start)*k))))
  el('slotTitle').textContent=tr(`${span(b.start,b.end)} 예약`,`Booking ${span(b.start,b.end)}`,`${span(b.start,b.end)}の予約`)
  el('slotText').textContent=story(b)
  el('slotBack').disabled=b===list[0]
  el('slotNext').disabled=b===list.at(-1)
  const at=b.after??b.last??b.at??b.start,time=hm(at)+':'+String(at%60).padStart(2,'0')
  el('slotSource').href='https://labs.atrn.ai/demo/occupancy-engine/room.html?at='+time+(lang==='ko'?'':'&lang='+lang)
  el('slotSource').textContent=tr(`원본 기록에서 ${hm(at)} 보기 ↗`,`See ${hm(at)} in the original record ↗`,`元の記録で${hm(at)}を見る ↗`)
 }
 function paintJump(list,picked){
  const groups=[[tr('잘못 취소한 예약','Wrong releases','誤った解除'),list.filter(b=>b.kind==='wrong')],[tr('보류','Held','保留'),list.filter(b=>b.kind==='held')]].filter(([,items])=>items.length)
  el('slotJump').innerHTML=groups.map(([name,items])=>`<div role="group" aria-label="${name}"><span>${name}</span>${items.map(b=>`<button type="button" data-start="${b.start}" aria-pressed="${b===picked}">${hm(b.start)}</button>`).join('')}</div>`).join('')||`<span>${selected?tr('잘못 취소하거나 판단을 보류한 예약이 없습니다.','No wrong or held release.','誤った解除と保留はありません。'):tr('해제한 예약이 없습니다.','No booking was released.','解除した予約はありません。')}</span>`
 }
 function paintEvenings(wait,outage){
  const minutes=n=>tr(n+'분',n+' min',n+'分')
  const overlap=outage!==null&&outage+3600>16*3600&&outage<21*3600
  const basis=['16:00–21:00',policyNames[selected],minutes(length)+' × '+(300/length)]
  if(selected)basis.push(tr('유예 ','Wait ','猶予 ')+minutes(wait))
  if(overlap)basis.push(tr('센서 멈춤 ','Outage ','停止 ')+span(Math.max(outage,16*3600),Math.min(outage+3600,21*3600)))
  el('eveningBasis').replaceChildren(...basis.map(v=>node('span','',v)))
  const {now,next}=measured.compareWait(Object.values(measuredEvenings),{length,wait,rule:selected,outage})
  el('eveningResults').replaceChildren(...Object.keys(measuredEvenings).map((date,i)=>{
   const r=now.days[i]
   const card=node('div','evening')
   card.setAttribute('role','listitem')
   const count=node('strong',r.wrong?'hasWrong':'',tr('잘못 취소한 예약 ','Wrong releases ','誤解除 ')+r.wrong)
   const bar=node('progress')
   bar.max=5*3600;bar.value=r.back
   bar.setAttribute('aria-label',date+' · '+tr('확보한 시간','Recovered time','回収時間'))
   bar.setAttribute('aria-valuetext',minutes(whole(r.back)))
   const note=tr('사용 ','Occupied ','在室 ')+minutes(whole(r.occupied))+' · '+tr('미상 ','Unknown ','不明 ')+minutes(whole(r.unknown))
   card.append(node('b','',date),count,node('span','',tr('확보 ','Recovered ','回収 ')+minutes(whole(r.back))),bar,node('small','',note))
   return card
  }))
  const change=el('eveningTry')
  change.hidden=!next
  el('eveningTrade').hidden=!selected
  const summary=tr('세 날짜 합계','Three dates combined','3日間の合計')
  const mistakes=tr('잘못 취소한 예약','Wrong releases','誤解除')
  const reclaimed=tr('확보한 시간','Recovered','回収時間')
  el('eveningDelta').textContent=summary+' · '+mistakes+' '+now.wrong+(next?' → '+next.wrong:'')+' · '+reclaimed+' '+minutes(whole(now.back))+(next?' → '+minutes(whole(next.back)):'')
  if(next){
   change.textContent=tr('유예를 ','Try a ','猶予を')+minutes(next.wait)+tr('으로 바꿔 보기',' wait','に変更して比較')
   change.onclick=()=>{
    el('g').value=next.wait;draw()
    el('eveningTrade').focus({preventScroll:true})
   }
  }else change.onclick=null
  el('eveningNote').textContent=tr('같은 방의 공통 5시간만 비교합니다. 막대는 예약 해제 후 실제로 비어 있던 시간입니다. 인원 기록이 없는 구간은 제외합니다.','The bars show confirmed vacant time recovered within the same five hours in one room. Gaps in headcounts earn no credit.','同じ部屋で共通の5時間を比較。棒は解除後に空室を確認できた時間です。人数の記録がない区間は含みません。')
 }
 function choose(at){
  start=at
  evidence.measured.paint()
 }
 evidence.measured={
  result:(rule,wait)=>{
   if(!rule)return {back:0,wrong:0,held:0}
   const day=dayFor(rule,wait)
   return {back:whole(day.back),wrong:day.wrong.length,held:day.held.length}
  },
  kept:()=>tr(`예약을 유지하면 잘못 취소한 예약은 없지만, 기록상 비어 있던 ${recordedEmpty}분을 하나도 확보하지 못합니다.`,`Keeping every booking avoids wrong releases, but none of the ${recordedEmpty} minutes recorded as empty come back.`,`予約を維持すると誤った解除はありませんが、記録上空いていた${recordedEmpty}分は少しも取り戻せません。`),
  paint(){
   const list=bookings(),g=+el('g').value
   if(start===null)start=(list.find(b=>b.kind==='wrong')||list[0]).start
   const picked=list.find(b=>start>=b.start&&start<b.end)
   for(const b of el('dayCard').querySelectorAll('[data-length]'))b.setAttribute('aria-pressed',+b.dataset.length===length)
   paintDay(list,picked)
   paintSlot(list,picked)
   paintJump(list,picked)
   const on=el('quietOn').checked,from=el('quietAt').value*60
   paintEvenings(g,on?from:null)
   el('quietRow').hidden=!on
   el('quietTime').textContent=span(from,from+3600)
   el('quietAt').setAttribute('aria-valuetext',span(from,from+3600))
   const line=rule=>{const r=evidence.measured.result(rule,g);return `${policyNames[rule]}: ${tr(`${r.back}분 확보하고 ${r.wrong}건 잘못 취소`,`${r.back} min back, ${r.wrong} wrong`,`${r.back}分を回収、誤った解除${r.wrong}件`)}`}
   el('quietNote').textContent=on?tr('인원 기록은 그대로 두고 센서 추정만 지웠습니다. ','The headcount stays; only the estimate is removed. ','人数の記録はそのままで、センサー推定だけを消しました。')+'\n'+line(2)+'\n'+line(1):tr('센서가 멈춘 동안 두 방식이 어떻게 달라지는지 봅니다.','See how the two rules differ while the sensor is silent.','センサーが止まっている間、2つの方法がどう違うかを確かめます。')
  }
 }
 for(const half of halves)half.find('slots').onclick=e=>{
  const box=half.find('slots').getBoundingClientRect(),step=length*60
  const at=half.from+(half.to-half.from)*Math.min(.9999,Math.max(0,(e.clientX-box.left)/box.width))
  choose(open+Math.floor((at-open)/step)*step)
 }
 el('slotBack').onclick=()=>choose(bookings().findLast(b=>b.end<=start)?.start??start)
 el('slotNext').onclick=()=>choose(bookings().find(b=>b.start>start)?.start??start)
 el('slotJump').onclick=e=>{const at=e.target.closest('[data-start]')?.dataset.start;if(at){choose(+at);el('slotJump').querySelector('[aria-pressed=true]')?.focus({preventScroll:true})}}
 el('dayCard').addEventListener('click',e=>{
  const next=+e.target.closest('[data-length]')?.dataset.length
  if(!next||next===length)return
  length=next
  start=open+Math.floor((start-open)/(length*60))*length*60
  prepare()
  draw()
 })
 for(const id of ['quietOn','quietAt'])el(id).addEventListener('input',()=>{prepare();draw()})
 prepare()
 shown=el('measured').hidden?'six':'measured'
 el(shown).prepend(el('rule'))
 draw()
})()
