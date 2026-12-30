'use strict'
// Five roles look at the same day. Whatever one role does is what the next role sees.
const roleTabs=['staff','guest','desk','field','owner']
const askedRole=roleTabs.includes(params.get('role'))?params.get('role'):''
const settled=['예약 없음','정상 이용','유예 중']
const urgency=['노쇼 확인 필요','재실 · 체크인 누락','센서 미상 · 현장 확인','체크인 · 재실 불일치','예약 없이 재실']
// The day keeps what the roles tell each other: checks the desk asked for, what the inspector saw at the door (valid for the
// current minute), what was passed on to the desk, and how far the visitor has walked.
const sawNow=r=>state.seen[r]?.at===state.now?state.seen[r]:null
const bookingNow=r=>state.bookings.find(b=>b.room===r&&active(state,b))
const roomStates=()=>rooms.map((room,r)=>({room,r,status:diagnosis(state,r),b:bookingNow(r)}))
const openChecks=()=>roomStates().filter(x=>!settled.includes(x.status)).sort((a,b)=>urgency.indexOf(a.status)-urgency.indexOf(b.status)||(doorDistance(a.r)??999)-(doorDistance(b.r)??999))
const tone=status=>status==='노쇼 확인 필요'?'warn':settled.includes(status)?'ok':'wait'
const lede=(id,text)=>`<p class="lede">${text}</p>`

window.dayReset=()=>{round={at:-1,order:[]}}
function invitation(){
 // The visitor follows the tenant's own booking. Without one there is a standing invitation to Room D at 09:00.
 const visit=state.bookings[state.visit]
 if(visit&&visit.status!=='취소')return visit
 const own=mineList(),next=own.find(x=>live(x.b))??own.find(x=>x.b.status!=='취소')
 state.visit=next?next.i:-1
 state.step=0
 return next?.b
}
function invite(){
 const start=[state.now,...starts].find(t=>t>=state.now&&!availability(state,3,t,30,3,''))
 if(start===undefined)return ''
 const text=reserve(state,3,start,30,3,'')
 state.visit=-1
 return say(text)
}

function renderStaff(){
 const free=rooms.filter((_,r)=>vacant(r)).length,own=mineList().filter(x=>live(x.b))
 document.querySelector('#staff .lede').textContent=own.length?tr(`내 예약 ${own.length}건 · ${own.map(({b})=>rooms[b.room].id+'실 '+clock(b.start)).join(', ')}`,`${own.length} booking${own.length===1?'':'s'} · ${own.map(({b})=>'Room '+rooms[b.room].id+' '+clock(b.start)).join(', ')}`,`自分の予約${own.length}件 · ${own.map(({b})=>rooms[b.room].id+'室 '+clock(b.start)).join('、')}`):
  tr(`${clock(filter.start)}부터 ${filter.duration}분 동안 ${free}실이 비어 있습니다.`,`${free} room${free===1?' is':'s are'} free for ${filter.duration} minutes from ${clock(filter.start)}.`,`${clock(filter.start)}から${filter.duration}分間、${free}室が空いています。`)
}
function renderGuest(){
 const host=el('guest'),b=invitation()
 if(!b||!live(b)){
  host.innerHTML=lede('guest',b?tr('방문이 끝났습니다.','The visit is over.','訪問は終了しました。'):tr('받은 방문 안내가 없습니다.','No invitation yet.','訪問案内はまだありません。'))+
   `<div class="card empty"><p>${b?`${roomLabel(rooms[b.room].id)} · ${spanText(b)} · ${say(b.status)}`:tr('입주사 직원이 회의실을 예약하면 가는 길을 안내합니다.','Once a tenant books a room, the way there appears here.','入居企業の社員が予約すると、ここに行き方が表示されます。')}</p>${act(tr('D실 방문 안내 받기 (모의)','Get an invitation to Room D (demo)','D室の訪問案内を受け取る（模擬）'),'invite','','primary')}</div>`
  return
 }
 const i=state.bookings.indexOf(b),room=rooms[b.room],way=directions(b.room,state.closed,b.people).door,now=active(state,b)
 if(!way){
  host.innerHTML=lede('guest',tr(`${room.id}실로 가는 통로가 막혀 있습니다. 안내 데스크에 문의하세요.`,`The way to Room ${room.id} is closed. Ask at reception.`,`${room.id}室への通路が閉鎖されています。受付にお尋ねください。`))+`<div class="card">${planSvg(b.room,{people:b.people})}</div>`
  return
 }
 const steps=routeSteps(way.points),turns=[0]
 // Walk by turns, not by graph nodes: two straight pieces in a row are one instruction.
 way.points.slice(1).forEach((p,k)=>{
  const a=way.points[turns.at(-1)],c=way.points[k+2]
  if(!c||Math.abs((p.x-a.x)*(c.y-p.y)-(p.y-a.y)*(c.x-p.x))>1e-6)turns.push(k+1)
 })
 const end=turns.length-1
 const visitStep=state.step=Math.min(state.step,end)
 const arrived=visitStep===end,inside=b.status==='체크인'
 const action=inside?act(tr('퇴실','Leave','退室'),'퇴실',i,'primary'):arrived?now?act(tr('체크인','Check in','チェックイン'),'체크인',i,'primary'):act(tr(`${clock(b.start)} 시작 시각으로`,`Go to ${clock(b.start)}`,`${clock(b.start)}の開始時刻へ`),'until',b.start,'primary'):act(visitStep+1===end?tr(`${room.id}실에 도착했어요`,`I am at Room ${room.id}`,`${room.id}室に着きました`):tr('여기까지 왔어요','I am here now','ここまで来ました'),'step',visitStep+1,'primary')
 host.innerHTML=lede('guest',inside?tr(`체크인했습니다. ${clock(b.end)}까지 이용하세요.`,`Checked in. The room is yours until ${clock(b.end)}.`,`チェックインしました。${clock(b.end)}まで利用できます。`):tr(`${room.id}실 ${say(room.name)}에서 ${clock(b.start)}에 만나요. 로비에서 ${way.meters} m입니다.`,`Meet in Room ${room.id} at ${clock(b.start)}. It is ${way.meters} m from the lobby.`,`${room.id}室「${say(room.name)}」で${clock(b.start)}に会いましょう。ロビーから${way.meters} mです。`))+
 `<div class="card route"><div><ol class="steps walk">${steps.map((t,k)=>`<li ${k===visitStep&&!inside?'aria-current="step"':''} class="${k<visitStep||inside?'done':''}">${t}</li>`).join('')}<li ${arrived&&!inside?'aria-current="step"':''} class="${inside?'done':''}">${arrival(b.room)}</li></ol>
 <div class="actions">${action}${visitStep&&!inside?act(tr('이전 위치','Back','前の位置'),'step',visitStep-1):''}</div><p><small>${tr('파란 점은 선택한 위치입니다. 실제 위치는 추적하지 않습니다.','The blue dot is the position you tapped. Your real location is not tracked.','青い点は自分で押した位置です。実際の位置は追跡しません。')}</small></p></div><div>${planSvg(b.room,{people:b.people,here:turns[visitStep]})}</div></div>`
}
function roomButtons({r,status,b}){
 if(status==='노쇼 확인 필요'&&!handoff(state,b).eligible)return tr('확인 중','Pending','確認中')
 if(status==='노쇼 확인 필요')return act(tr('해제 검토','Review release','解除を検討'),'release',state.bookings.indexOf(b),'primary')
 if(status==='재실 · 체크인 누락')return act(tr('이용 확인','Confirm use','利用を確認'),'현장 체크인',state.bookings.indexOf(b),'primary')
 if(settled.includes(status))return ''
 if(state.told[r]===status)return `<small>${tr('현장에서 확인함','Checked on site','現地で確認済み')}</small>`
 return state.requested.includes(r)?`<small>${tr('현장 확인 요청함','On-site check requested','現地確認を依頼済み')}</small>`:act(tr('현장 확인 요청','Request a check','現地確認を依頼'),'ask',r)
}
let reviewRoom=1
function compareTeams(role){
 const list=state.bookings.filter(b=>active(state,b))
 if(!list.length)return ''
 const b=list.find(x=>x.room===reviewRoom)||list[0],r=b.room
 const {eligible,conflict,left,wait,other,fits}=handoff(state,b)
 const pending=state.requested.includes(r)
 const elapsed=state.now-b.start,remaining=state.grace-elapsed
 const check=diagnosis(state,r),seen=sawNow(r)
 const reason=conflict?tr('예약이 겹쳐 유지합니다','Overlapping bookings · hold','予約重複のため保留'):say(check)
 const evidence=seen?tr('방금 현장에서 확인','Checked on site now','現地で確認済み'):tr('현재 신호만 표시','Current signal only','現在の信号のみ')
 const advice=conflict?tr('겹친 예약을 먼저 확인하세요.','Check the overlapping bookings first.','重複した予約を先に確認してください。')
  :pending?tr('현장 답변이 올 때까지 예약을 유지합니다.','Keep the booking until the on-site reply.','現場からの返答まで予約を維持します。')
  :b.status==='체크인'?tr('체크인한 팀의 예약을 유지합니다.','Keep the checked-in team’s booking.','チェックイン済みの予約を維持します。')
  :check==='유예 중'?tr(`${remaining}분 더 기다린 뒤 확인하세요.`,`Wait ${remaining} min before checking.`,`あと${remaining}分待ってから確認してください。`)
  :!eligible?tr('사용 중인지 직접 확인하세요.','Verify occupancy on site.','現地で利用状況を確認してください。')
  :!fits?tr('30분을 온전히 쓸 수 없습니다. 다른 방을 찾으세요.','Look for another room for the full 30 min.','30分使える別の部屋を探してください。')
  :seen?tr('빈방을 확인했습니다. 늦게 오는 팀을 고려하세요.','Vacancy confirmed. Allow for late arrivals.','空室を確認しました。遅れて来る場合も考慮してください。')
  :tr('계속 비어 있었는지는 모릅니다. 먼저 현장에서 확인하세요.','Continuous vacancy is unknown. Check on site first.','空室が続いていたかは不明です。まず現地で確認してください。')
 const rows=[
  [tr('예약을 유지하면 대기 팀은','Keep · waiting team','維持・待機組'),wait],
  [tr('다른 팀에 주면 기존 팀은','Reassign · original team','再割当・先約組'),eligible&&fits?30:null]
 ]
 const scale=Math.max(30,wait||0)
 const ask=role==='desk'&&!pending&&!conflict&&!settled.includes(diagnosis(state,r))&&!sawNow(r)
 return `<details id="deskCompare${role}" class="fold teamReview" ${folds.has('deskCompare'+role)?'open':''}>
 <summary>${tr('누가 얼마나 기다릴까요?','Who would wait?','どちらが何分待つ？')} · ${clock(state.now)}</summary>
 <label>${tr('모의 비교','Simulation','模擬比較')} <select data-review="${role}">${list.map(x=>`<option value="${x.room}" ${x===b?'selected':''}>${rooms[x.room].id} · ${clock(x.start)}–${clock(x.end)}</option>`).join('')}</select></label>
 <div aria-live="polite"><p><b>${reason}</b> · ${say(b.status)}</p>
 <div class="reviewEvidence"><span>${clock(b.start)} → ${clock(state.now)} · ${tr(`시작 후 ${elapsed}분 / 대기 기준 ${state.grace}분`,`${elapsed} min elapsed / ${state.grace} min grace`,`開始から${elapsed}分 / 猶予${state.grace}分`)}</span>
 <meter min="0" max="${state.grace}" value="${Math.min(elapsed,state.grace)}" aria-label="${tr('예약 시작 후 대기 시간','Elapsed grace period','開始後の待ち時間')}"></meter>
 <span>${evidence} · ${say(state.signals[r]||'미상')}</span><strong>${advice}</strong></div>
 <small>${tr('기존 팀이 지금 도착하고 같은 인원의 다른 팀도 30분간 방을 쓰려는 상황입니다.','Assume the original team arrives now and an equal-sized team needs 30 minutes.','先約組が今到着し、同人数の待機組が30分の利用を希望すると仮定します。')}</small>
 ${rows.map(([label,n],j)=>`<div class="teamWait"><span>${label}</span><b>${n===null?(j?tr('보류','Hold','保留'):tr('오늘 불가','No slot today','本日空きなし')):minutesText(n)}</b>${n===null?'':`<progress aria-label="${label}" max="${scale}" value="${n}"></progress>`}</div>`).join('')}
 ${eligible&&fits?'<p>'+tr(`빈방을 확인하고 바로 넘기면 기존 팀은 남은 ${left}분 중 30분을 잃습니다.`,`If vacancy is confirmed and the room reassigned now, the original team loses 30 of its remaining ${left} min.`,`空室確認後すぐ再割当すると、先約組は残り${left}分のうち30分を失います。`)+'</p>':''}
 <b>${other<0?tr('지금 대체실 없음','No alternative now','今は代替室なし'):tr(`대기 팀 → ${rooms[other].id}실 · 대기 0분`,`Waiting team → ${rooms[other].id} · 0 min wait`,`待機組 → ${rooms[other].id}室・待ち時間0分`)}</b>
 <small>${tr('이동 시간은 뺐습니다. 실제 예약은 바뀌지 않습니다.','Excludes travel · no booking changes','移動時間を除く・予約変更なし')}</small></div>
 ${ask?act(tr('현장 확인 요청하기','Request simulated check and hold','模擬確認を依頼して保留'),'ask',r):''}</details>`
}
function renderDesk(){
 const list=roomStates(),due=openChecks(),{impact}=operations(state),now=impact.find(x=>x.grace===state.grace)
 const waiting=state.bookings.filter(b=>active(state,b)&&diagnosis(state,b.room)==='유예 중')
 const deadline=waiting.length?Math.min(...waiting.map(b=>b.start+state.grace)):null
 const most=Math.max(1,...impact.map(x=>x.minutes))
 el('desk').innerHTML=lede('desk',due.length?tr(`${clock(state.now)} · 확인할 방 ${due.length}실`,`${clock(state.now)} · ${due.length} room${due.length===1?'':'s'} to check`,`${clock(state.now)} · 確認する部屋 ${due.length}室`)+(deadline?tr(`, ${clock(deadline)}에 빈방인지 확인할 회의실 ${waiting.length}실`,`, ${waiting.length} more at ${clock(deadline)}`,`、${clock(deadline)}に未利用を確認する部屋 ${waiting.length}室`):''):tr(`${clock(state.now)} · 지금 확인할 방이 없습니다.`,`${clock(state.now)} · No room needs a check.`,`${clock(state.now)} · 今すぐ確認する部屋はありません。`))+
 `<div class="columns"><div class="card"><h2>${tr('회의실 6개','Six rooms','会議室6室')}</h2><ul class="rows states">${list.map(x=>`<li><span class="room">${x.room.id}</span><span><b class="${tone(x.status)}">${say(x.status)}</b><small>${x.b?spanText(x.b)+' · '+say(x.b.status):(b=>b?tr('다음 ','Next ','次 ')+clock(b.start):tr('남은 예약 없음','No more bookings today','残りの予約なし'))(state.bookings.filter(b=>live(b)&&b.room===x.r&&b.start>state.now).sort((a,b)=>a.start-b.start)[0])}</small></span>${roomButtons(x)}</li>`).join('')}</ul></div>
 <div class="card"><h2>${tr('예약 시작 후 몇 분까지 기다릴까요?','How long do you wait for arrivals?','到着を何分待ちますか')}</h2><div class="grace">${impact.map(x=>`<button type="button" data-cmd="grace" data-id="${x.grace}" aria-pressed="${x.grace===state.grace}">${minutesText(x.grace)}<small>${tr(x.count+'건',x.count===1?'1 booking':x.count+' bookings',x.count+'件')}</small></button>`).join('')}</div>
 <p>${now.count?tr(`${state.grace}분을 기다리면 지금 해제를 검토할 예약은 ${now.count}건, 남은 예약 시간은 모두 ${now.minutes}분입니다.`,`With ${state.grace} minutes, ${now.count} booking${now.count===1?'':'s'} can be reviewed now, with ${now.minutes} minutes left in total.`,`${state.grace}分待つ場合、今解除を検討できる予約は${now.count}件、残り時間の合計は${now.minutes}分です。`):tr(`${state.grace}분을 기다리면 지금 해제를 검토할 예약이 없습니다.`,`With ${state.grace} minutes, no booking can be reviewed now.`,`${state.grace}分待つ場合、今解除を検討できる予約はありません。`)} ${tr('신호가 없거나 사람이 있는 방은 제외합니다. 예약은 자동으로 풀리지 않습니다.','Rooms with an unknown sensor or people inside are not counted. Nothing is released automatically.','センサー不明や在室の部屋は数えません。予約は自動では解除されません。')}</p>
 ${compareTeams('desk')}
 <p><a class="tap" href="../index.html?grace=${state.grace}#measured">${tr('하루치 실측 기록으로 비교하기 →','Test this wait on a recorded day →','実測の1日でこの基準を試す →')}</a></p></div></div>
 <details class="fold" id="deskTickets"><summary>${tr(`쾌적성 의견 ${state.tickets.length}건`,`Comfort reports · ${state.tickets.length}`,`快適性の意見 ${state.tickets.length}件`)}</summary>${state.tickets.length?`<ul class="rows">${ticketRows(true)}</ul>`:`<p>${tr('받은 의견이 없습니다.','No reports.','意見はありません。')}</p>`}</details>
 <details class="fold" id="deskSetup"><summary>${tr('센서와 통로 상황 바꾸기 (모의)','Change sensors and passages (simulated)','センサーと通路の状況を変える（模擬）')}</summary><div class="fields three">${rooms.map((room,r)=>pickList(roomLabel(room.id),'signal'+r,['비어 있음','재실','미상'],state.signals[r],say)).join('')}${pickList(tr('통로','Passages','通路'),'closed',[0,1,2],state.closed,i=>say(closures[i]))}</div></details>
 <details class="fold" id="deskLog"><summary>${tr(`오늘 기록 ${state.events.length}건`,`Log · ${state.events.length}`,`本日の記録 ${state.events.length}件`)}</summary>${state.events.length?`<ul class="rows log">${state.events.map(t=>{const [time,...rest]=t.split('　');return `<li><time>${time}</time><span>${say(rest.join('　'))}</span></li>`}).join('')}</ul>`:`<p>${tr('아직 기록이 없습니다.','Nothing yet.','まだ記録はありません。')}</p>`}</details>`
}
// The order is set once per minute, so a card does not jump away while somebody is answering it.
let round={at:-1,order:[]}
function rounds(){
 const due=openChecks().filter(x=>state.told[x.r]!==x.status)
 if(round.at!==state.now)round={at:state.now,order:[]}
 for(const x of due)if(!round.order.includes(x.r))round.order.push(x.r)
 return due.sort((a,b)=>round.order.indexOf(a.r)-round.order.indexOf(b.r))
}
function renderField(){
 const due=rounds()
 el('field').innerHTML=lede('field',due.length?tr(`${clock(state.now)} · 직접 볼 방 ${due.length}실. 급한 순서, 가까운 순서입니다.`,`${clock(state.now)} · ${due.length} room${due.length===1?'':'s'} to visit, urgent and near first.`,`${clock(state.now)} · 見に行く部屋 ${due.length}室。急ぐ順、近い順です。`):tr(`${clock(state.now)} · 볼 방이 없습니다. 시각을 옮기면 새로 생길 수 있습니다.`,`${clock(state.now)} · Nothing to visit. Move the time to see new checks.`,`${clock(state.now)} · 見に行く部屋はありません。時刻を進めると増えることがあります。`))+
 `<ol class="queue">${due.map(({room,r,status,b})=>`<li class="card"><header>${roomTitle(r)}<em class="${tone(status)}">${say(status)}</em></header>
 <p>${b?spanText(b)+' · '+say(b.status):tr('지금 예약 없음','No booking now','現在の予約なし')}<br>${tr('센서 ','Sensor: ','センサー：')}${say(state.signals[r])} · ${distanceText(r)}${state.requested.includes(r)?' · <b>'+tr('관리실 요청','Asked by the desk','管理室の依頼')+'</b>':''}</p>
 <div class="seen"><span>${tr('문을 열어 보니','What did you see?','ドアを開けると')}</span>${act(tr('사람 있음','Occupied','人がいる'),'seen1',r,sawNow(r)?.occupied===true?'chosen':'')}${act(tr('비어 있음','Empty','無人'),'seen0',r,sawNow(r)?.occupied===false?'chosen':'')}</div>
 ${!sawNow(r)?'':`<div class="actions">${status==='노쇼 확인 필요'?act(tr(`예약 해제 · ${b.end-state.now}분 되찾기`,`Release · ${b.end-state.now} min back`,`予約を解除 · ${b.end-state.now}分を取り戻す`),'free',state.bookings.indexOf(b),'primary'):status==='재실 · 체크인 누락'?act(tr('이용 중으로 기록','Record as in use','利用中と記録'),'현장 체크인',state.bookings.indexOf(b),'primary'):act(status==='예약 없이 재실'?tr('예약 없는 이용을 관리실에 알리기','Report use without a booking','予約なしの利用を管理室に知らせる'):tr('빈 방을 관리실에 알리기','Report the empty room','無人を管理室に知らせる'),'tell',r,'primary')}</div>`}</li>`).join('')}</ol>
 ${state.checked.length?`<div class="card"><h2>${tr('오늘 확인한 방','Checked today','本日確認した部屋')}</h2><ul class="rows">${state.checked.map(({r,at,status})=>`<li><span><b>${roomLabel(rooms[r].id)}</b> ${say(status)} <small>${clock(at)}</small></span></li>`).join('')}</ul></div>`:''}`
}
// Prior completed days: booked sessions, confirmed no-shows, occupied room-minutes.
const recentDays=[[24,3,1458],[27,4,1620],[29,2,1944],[26,3,1782],[32,2,2106]]
function renderOwner(){
 const stats=operations(state),due=openChecks().length+state.tickets.filter(t=>t.status!=='처리 완료').length
 const freed=state.bookings.filter(b=>b.status==='노쇼 해제').reduce((m,b)=>m+(b.releasedAt===undefined?0:b.end-b.releasedAt),0)
 const busy=state.bookings.filter(b=>active(state,b)).length,last=recentDays.at(-1),before=recentDays.at(-2),rate=d=>Math.round(d[2]/32.4)
 el('owner').innerHTML=lede('owner',tr(`${clock(state.now)} · 오늘 ${stats.releases}건을 해제해 ${freed}분을 되찾았고, 남은 일은 ${due}건입니다.`,`${clock(state.now)} · ${stats.releases} released today, ${freed} minutes back, ${due} still open.`,`${clock(state.now)} · 本日${stats.releases}件を解除して${freed}分を取り戻し、残りは${due}件です。`))+
 `<div class="columns"><div class="card"><h2>${tr('지금','Now','現在')}</h2><dl class="facts"><div><dt>${tr('예약 중인 방','Booked rooms','予約中の部屋')}</dt><dd>${busy} / 6</dd></div><div><dt>${tr('노쇼 해제','No-shows released','未利用の解除')}</dt><dd>${tr(stats.releases+'건',stats.releases,stats.releases+'件')}</dd></div><div><dt>${tr('남은 일','Still open','残り')}</dt><dd>${tr(due+'건',due,due+'件')}</dd></div><div><dt>${tr('오늘 체크인','Check-ins today','本日のチェックイン')}</dt><dd>${tr(stats.checks+'건',stats.checks,stats.checks+'件')}</dd></div></dl>
 <p><small>${tr('센서 신호나 체크인 기록이 없다는 이유만으로 미사용으로 보지 않습니다.','Unknown sensors and missing check-ins are not counted as no-shows.','センサー不明や未チェックインは未利用として数えません。')}</small></p></div>
 <div class="card"><h2>${tr('최근 5영업일 · 합성 기록','Last five working days · synthetic','直近5営業日 · 合成記録')}</h2><table><thead><tr><th>${tr('일자','Day','日付')}</th><th>${tr('예약','Booked','予約')}</th><th>${tr('노쇼','No-shows','未利用')}</th><th>${tr('이용률','Use','利用率')}</th></tr></thead><tbody>${recentDays.map((d,i)=>`<tr><th>${tr(`${5-i}일 전`,`${5-i} d ago`,`${5-i}日前`)}</th><td>${d[0]}</td><td>${d[1]}</td><td><meter min="0" max="100" value="${rate(d)}"></meter> ${rate(d)}%</td></tr>`).join('')}</tbody></table>
 <p><small>${tr(`이용률은 하루 3,240실·분 중 실제로 쓴 시간입니다. 어제는 그 전날보다 ${rate(last)-rate(before)}%p 높고 노쇼는 ${before[1]-last[1]}건 적습니다.`,`Use is the share of 3,240 room-minutes a day. Yesterday was ${rate(last)-rate(before)} points higher than the day before, with ${before[1]-last[1]} fewer no-show.`,`利用率は1日3,240室・分のうち実際に使われた時間です。昨日は前日より${rate(last)-rate(before)}ポイント高く、未利用は${before[1]-last[1]}件少なくなりました。`)}</small></p></div></div>`
}
function renderClock(){
 clockBar(el('controls'),state.bookings)
}
// Rebuilding a panel must not close a fold that somebody opened.
const folds=new Set(['deskComparedesk'])
document.addEventListener('toggle',e=>{if(e.target.isConnected&&e.target.id?.startsWith('desk'))folds[e.target.open?'add':'delete'](e.target.id)},true)
window.renderRoles=()=>{
 renderStaff()
 el('deskComparestaff')?.remove()
 el('bookings').insertAdjacentHTML('afterend',compareTeams('staff'))
 renderGuest();renderDesk();renderField();renderOwner();renderClock()
 for(const id of folds)if(el(id))el(id).open=true
}
function releaseBooking(b){
 const text=say(changeBooking(state,b,'확인 해제'))
 if(b.status==='노쇼 해제')record(b.room,'노쇼 해제')
 render(text)
}
function record(r,status){state.checked=[{r,at:state.now,status},...state.checked.filter(x=>x.r!==r)]}
function look(r,occupied){
 const text=say(inspectRoom(state,r,occupied))
 state.seen[r]={at:state.now,occupied}
 state.requested=state.requested.filter(x=>x!==r)
 delete state.told[r]
 const status=diagnosis(state,r)
 if(settled.includes(status))record(r,status)
 render(text)
}
addEventListener('DOMContentLoaded',()=>{
 Object.assign(commands,{
  invite:()=>render(invite()),
  step:i=>{state.step=i;render();document.querySelector('#guest .primary')?.focus({preventScroll:true})},
  ask:(r,button)=>{const fromCompare=button?.closest('.teamReview');if(state.requested.includes(r))return;state.requested.push(r);logEvent(state,rooms[r].id+'실 현장 확인 요청');render(tr(`${rooms[r].id}실 현장 확인을 요청했습니다. 현장 화면에 표시됩니다.`,`Check requested for Room ${rooms[r].id}. It shows on the On site page.`,`${rooms[r].id}室の現地確認を依頼しました。現場の画面に表示されます。`));if(fromCompare)el('deskComparedesk').querySelector('select').focus({preventScroll:true})},
  grace:i=>{if(state.grace!==i){state.grace=i;logEvent(state,'도착 대기 '+i+'분 적용')}render()},
  seen1:r=>look(r,true),
  seen0:r=>look(r,false),
  '현장 체크인':i=>{const r=state.bookings[i].room,text=say(changeBooking(state,state.bookings[i],'현장 체크인'));record(r,'정상 이용');render(text)},
  free:i=>releaseBooking(state.bookings[i]),
  tell:r=>{
   const status=diagnosis(state,r)
   state.told[r]=status
   record(r,status)
   render(say(logEvent(state,rooms[r].id+'실 관리실에 알림 · '+status)))
  },
  release:i=>{
   const b=state.bookings[i],dialog=el('confirm')
   el('question').textContent=tr(`${rooms[b.room].id}실 · ${spanText(b)}. 시작한 지 ${state.now-b.start}분이 지났고 체크인하지 않았습니다. 문을 열어 빈 방임을 확인했을 때만 해제하세요.`,`Room ${rooms[b.room].id} · ${spanText(b)}. Started ${state.now-b.start} minutes ago without check-in. Release only after opening the door and finding it empty.`,`${rooms[b.room].id}室 · ${spanText(b)}。開始から${state.now-b.start}分たち、チェックインがありません。ドアを開けて無人を確認した場合だけ解除してください。`)
   dialog.returnValue='no'
   dialog.onclose=()=>{if(dialog.returnValue==='yes')releaseBooking(b)}
   dialog.showModal()
  }
 })
 document.addEventListener('change',e=>{
  if(e.target.dataset.review){
   const role=e.target.dataset.review
   reviewRoom=+e.target.value
   render()
   document.querySelector('[data-review="'+role+'"]')?.focus({preventScroll:true})
   return
  }
  const key=e.target.dataset.key||''
  if(!key.startsWith('signal'))return
  const r=+key.slice(6)
  delete state.seen[r]
  state.signals[r]=e.target.value
  logEvent(state,rooms[r].id+'실 신호 · '+e.target.value)
  render()
 })
 // Direct links to the working roles start when the first grace period has just ended.
 if(!restored&&['desk','field','owner'].includes(askedRole))advance(state,10)
 if(!restored&&askedRole==='guest')invite()
 if(askedRole&&!location.hash)window.openSection(askedRole,false)
 render()
})
