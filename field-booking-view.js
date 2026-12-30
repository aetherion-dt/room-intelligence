'use strict'
;(()=>{
 const {t,num,pct,stat,sites,source,mount}=fieldPanel()
 const min=t('분',' min','分')
 const durations=xs=>xs.map(x=>[String(x),x+min])
 const methods={
  'active/rolling':t('움직임 · 연속 공실','Motion · rolling','人感・連続空室'),
  'active/arrival':t('움직임 · 시작만','Motion · start only','人感・開始時のみ'),
  'building/guard':t('복합 신호 · 시작만','Combined · start only','複合・開始時のみ'),
  'midpoint/rolling':t('조도 · 연속 공실','Light · rolling','照度・連続空室'),
  'fusion/rolling':t('조도와 CO₂ · 연속 공실','Light and CO₂ · rolling','照度とCO₂・連続空室'),
  'fusion/arrival':t('조도와 CO₂ · 시작만','Light and CO₂ · start only','照度とCO₂・開始時のみ')
 }
 const headers=[t('신호와 규칙','Signals and rule','信号とルール'),t('오류 / 해제','Wrong / released','誤解除 / 解除'),t('오류율','Error rate','誤解除率'),t('확보 시간','Free time','空き時間')]
 const exampleTitle=t('예약을 잘못 취소한 사례','One incorrect release','誤解除の一例')
 function timeline(example){
  if(!example)return ''
  const [at,votes,truth]=example,step=truth.length===60||votes.length===30?1:5
  const first=truth.indexOf('1',at/step)*step
  const band=v=>`<div class="sample" aria-hidden="true">${[...v].map((c,i)=>`<i class="${c==='1'?'yes':c==='?'?'gap':''} ${i*step===at?'at':''}"></i>`).join('')}</div>`
  return `<h3>${exampleTitle}</h3><p>${t('시작 후','After start','開始から')} +${at}${min} · ${t('해제','Released','解除')} → +${first}${min} · ${t('재실 확인','Occupied','在室確認')}</p>
   <small>${t('센서 판정','Sensor vote','センサー判定')}</small>${band(votes)}
   <small>${t('실측 이용 기록','Reference occupancy','実測の在室')}</small>${band(truth)}
   <p>${t('녹색은 사람이 있던 시간, 회색은 비어 있던 시간입니다. 주황색 세로선이 해제 시점입니다.','Green means occupied, grey means empty. The orange line marks release.','緑は在室、灰色は空室、オレンジの線は解除時刻です。')} ${votes.includes('?')?t('주황색 칸은 신호 누락입니다.','Orange cells indicate missing inputs.','オレンジのマスは欠測です。'):''}</p>`
 }
 mount(t('더 기다리면 예약을 잘못 취소하는 일이 줄어들까요?','Does waiting prevent incorrect releases?','待つと誤解除は減る？'),
 t('사무실 실측 기록에 가상 예약을 연달아 넣었습니다. 대기 시간을 바꿔 누군가 쓸 방을 잘못 풀어준 횟수와 확보한 시간을 비교하세요.','These are hypothetical back-to-back bookings on measured office data. Change the wait and compare errors with time recovered.','オフィスの実測記録に連続した仮の予約を設定しました。待ち時間を変えて誤解除と空き時間を比較します。'),
 [[t('평가 장소','Site','場所'),sites],[t('가상 예약','Booking','仮予約'),durations([30,60]),'30'],[t('대기 시간','Wait','待ち時間'),durations([5,10,15,20,25]),'10']],
 (site,length,wait)=>{
  const be=site==='Belgium',keys=Object.keys(methods).filter(k=>fieldBookings[site][k+'/'+length+'/'+wait])
  const get=k=>fieldBookings[site][k+'/'+length+'/'+wait]
  const ref=get(keys[0])
  const chosen=be?'fusion/arrival':'active/arrival'
  const [observed,missing,partial,gaps,released,wrong,inside,later,minutes,example]=get(chosen)
  const rate=(n,d)=>pct(d?n/d:null)
  const delta=n=>(n>0?'+':'')+num(n)
  function decision(){
   if(be)return ''
   const limit=t('8~9월 A~E실에서 해제 오류율 5% 이하로 가장 많은 시간을 확보한 대기 기준입니다.','Based on August–September in rooms A–E, maximizing recovered time at up to 5% errors per release.','8〜9月のA〜E室で誤解除率5%以下の条件から空き時間が最長のものを選びました。')
   const chosenWait=reviewWait[length]
   if(!chosenWait)return `<p class="decisionNote">${t('60분 예약은 5~25분 중 어느 대기 시간도 8~9월 오류율 5% 기준을 충족하지 못했습니다. 직접 확인을 권합니다.','For one-hour bookings none of the waits met the 5% target in August–September. Review manually.','60分予約ではどの待ち時間も8〜9月の誤解除率5%以下を満たしません。手動で確認してください。')}</p>`
   const [,,,,n,e,,,free]=fieldBookings[site][chosen+'/'+length+'/'+chosenWait]
   return `<p class="decisionNote"><b>${t('대기 기준 예시','Example wait','待ち時間の例')} · ${chosenWait}${min}</b><br>${limit}<br>${t('10~12월 결과','October–December','10～12月の結果')} · ${num(e)} / ${num(n)} (${rate(e,n)}) · ${num(free)}${min} ${!n||e/n>0.05?t('· 직접 확인 권장','· Review manually','· 手動確認を推奨'):''}</p>`
  }
  function adaptive(){
   if(be)return ''
   const {manual,wrong:e,released:n,minutes:free,waits}=priorMonths[length][site]
   const adverse=[...'ABCDEF'].filter(k=>{
    const r=priorMonths[length][k]
    return r.released&&r.wrong/r.released>0.05
   })
   const plan=waits?t('10월부터 월별 대기 시간','Waits from October','10月からの待ち時間')+' · '+waits.map(w=>w?w+min:'—').join(' / '):t('오류율이 5%를 넘은 방','Rooms over 5%','誤解除率が5%を超えた部屋')+' · '+(adverse.join(', ')||'—')
   return `<details class="history"><summary>${t('방마다 대기 시간을 다르게 했다면?','What if each room had its own wait?','部屋別に待ち時間を変えたら？')}</summary>
   <p>${t('위 대기 시간 대신 직전 두 달의 실별 기록만 사용한 추가 실험입니다. 해제한 날이 10일 미만이거나 해제가 40건 미만이면 직접 확인합니다. 하루를 뺄 때마다 오류율이 5% 이하여야 합니다.','Exploratory alternative using the preceding two months per room instead of the wait above. At least 40 releases on 10 days are required. Errors must stay within 5% even after omitting any single day.','上の設定とは別に直前2か月の部屋別記録のみを使用。解除が40件以上かつ10日以上で、どの1日を除いても誤解除率5%以下の場合に限ります。')}</p>
   <p>${plan}</p>
   <p>${headers[1]} · ${num(e)} / ${num(n)} (${rate(e,n)}) · ${headers[3]} ${num(free)}${min}</p>
   <p>${t('기준을 고르지 못해 직접 확인','Manual review without a qualifying wait','条件を満たさず手動確認')} · ${num(manual)} / ${num(observed)}</p></details>`
  }
  const row=k=>{
   const [,,,,n,e,,,free]=get(k)
   return `<div class="decision${k===chosen?' picked':''}"><span>${methods[k]}</span><b>${num(e)} / ${num(n)}</b><span>${rate(e,n)}</span><span>${num(free)}${min}</span></div>`
  }
  const explain=t('연속 공실은 예약 중 언제든 대기 시간만큼 비면 해제합니다. 시작만 확인하면 처음 대기 구간에 움직임이나 누락이 있을 때 예약을 끝까지 유지합니다.','Rolling releases after any continuous empty wait. Start only checks once and protects a booking if the initial wait includes presence or a gap.','連続空室では予約中いつでも待ち時間分空けば解除。開始時のみの場合は最初の待ち時間中に在室か欠測があると予約を保持します。')
  return {body:`<h3>${methods[chosen]}</h3><div class="stats">${stat(headers[1],num(wrong)+' / '+num(released))}${stat(headers[2],rate(wrong,released))}${stat(headers[3],num(minutes)+min)}</div>
  <p>${methods[keys[0]]} ${t('대비 잘못 취소한 예약 수 변화','→ selected · change in errors','と比較した誤解除数の差')} ${delta(wrong-ref[5])} · ${headers[3]} ${delta(minutes-ref[8])}${min}</p>
  <p>${t('예약을 풀 때 이미 이용 중','In use at release','解除時に在室')} ${num(inside)} · ${t('예약을 푼 뒤 입실','Later arrivals','解除後に入室')} ${num(later)}</p>
  ${released&&ref[4]&&wrong/released>ref[5]/ref[4]?`<p class="caution">${t('해제 건당 오류 비율은 첫 행보다 높습니다.','The error rate per release exceeds the first row.','解除あたりの誤りの割合は最初の行より高くなります。')}</p>`:''}
  ${decision()}<div class="decision labels">${headers.map(h=>`<span>${h}</span>`).join('')}</div>${keys.map(row).join('')}
  <p>${explain}</p>${adaptive()}${timeline(example)}
  <p>${t('평가한 가상 예약','Scored slots','評価した仮予約')} ${num(observed)} / ${num(observed+missing+partial)} · ${t('인원 기록 누락','Missing labels','人数の欠測')} ${num(missing)} · ${t('불완전한 구간','Partial slots','不完全な区間')} ${num(partial)} · ${t('평가 중 신호 누락 포함','Scored with gaps','信号欠測あり')} ${num(gaps)}</p>`,
  note:source(be)+`<p>${t('해제 이후 예약이 끝날 때까지 한 번이라도 사람이 있으면 오류입니다. 끝까지 비어 있던 경우에만 남은 시간을 더했습니다. 실제 예약 이력이나 취소 결과가 아닙니다.','Any presence from release to the end counts as an error. Only fully vacant remainders contribute minutes. No actual booking or cancellation records are used.','解除から終了までに一度でも在室すると誤りです。最後まで空室の場合だけ残り時間を集計します。実際の予約や取消履歴は使用していません。')}</p>`}
 })
})()
