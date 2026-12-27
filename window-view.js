'use strict'
;(()=>{
 const {t,num,pct,stat,bar,sites,source,mount}=fieldPanel('longMeetings')
 const unit=t('분',' min','分'),options=xs=>xs.map(x=>[String(x),x+unit])
 const title=t('긴 회의가 늦게 시작하면 어떻게 할까요?','How much of a long booking should stay protected?','長い予約をどう保護する？')
 mount(title,t('예약을 유지한 채, 담당자가 짧은 공실만 확인할 때와 남은 시간을 전부 해제할 때를 비교합니다. 올보르의 실측 인원 기록에 가상 예약을 적용했습니다.','Keep the booking and review a short opening, or release the entire remainder. This replay overlays hypothetical bookings on measured occupancy in Aalborg.','予約を保持して短い空き時間だけを確認する場合と、残りをすべて解除する場合を比較します。オールボーの実測人数に仮の予約を重ねています。'),
 [[t('평가 장소','Office','評価場所'),sites.slice(0,-1)],[t('예약 길이','Booking length','予約時間'),options([60,90,120])],
  [t('첫 대기','Initial wait','最初の待機'),options([5,10,15,20,25]),'10'],[t('검토할 시간','Review window','確認する時間'),options([5,10,15]),'10']],
 (site,length,wait,minutes)=>{
  const d=windowReview[site][[length,wait,minutes].join('/')],a=+wait,b=a+Number(minutes)
  const blocks=Array.from({length:length/5},(_,i)=>`<i class="${i*5<a?'wait':i*5<b?'reviewSlice':'keep'}"></i>`).join('')
  const ratio=v=>d.review?pct(v/d.review):'—'
  const full=t('끝까지 개방','Whole remainder','終了まで開放'),brief=t('짧은 구간만','Short window','短い区間のみ')
  const compare=(key,display,cls)=>['full','short'].map((kind,i)=>bar(i?brief:full,d[kind+key],Math.max(1,d['full'+key],d['short'+key]),display(d[kind+key]),i?cls:'mutedBar')).join('')
  const [measured,missing,motion,seats]=meetingGaps[wait]
  const explain=t('주황색은 입실 확인이 필요한 시간입니다. 이후 예약은 유지됩니다.','Orange marks time requiring confirmation. The later booking remains intact.','オレンジは入室確認が必要な時間です。その後の予約は保持します。')
  return {body:`<div class="slotSteps" aria-hidden="true">${blocks}</div>
  <p>0–${a}${unit} ${t('대기','wait','待機')} · ${a}–${b}${unit} ${t('확인','check','確認')} · ${b}–${length}${unit} ${t('보호','protected','保護')}</p>
  <div class="stats">${stat(t('검토 후보','Review candidates','確認候補'),num(d.review))}${stat(t('전체 개방 시 충돌','Conflict if fully opened','全開放時の重複'),ratio(d.fullErrors))}${stat(t('짧게 개방 시 충돌','Short-window conflict','短時間の重複'),ratio(d.shortErrors))}</div>
  <p>${explain}</p>
  <h3>${t('실제 사용과 겹친 건수','Conflicts with recorded use','実際の利用との重複')}</h3>
  ${compare('Errors',num,'mistake')}
  <h3>${t('끝까지 비어 있었던 구간 합계','Time in fully vacant openings','最後まで空室だった時間の合計')}</h3>
  ${compare('Minutes',n=>num(n)+unit,'')}
  <p>${t('짧은 구간이 끝난 뒤 입실한 건수','Protected later arrivals','後から入室した保護対象')} ${num(d.late)} · ${t('초기 사용 감지','Detected early','開始時に在室')} ${num(d.held)} · ${t('신호 누락으로 보류','Held for missing signal','欠測で保留')} ${num(d.unknown)}</p>
  <p class="decisionNote">${t('빈방으로 확정하지 않습니다. 담당자가 확인하기 전에는 원래 예약을 유지합니다.','A quiet signal is inconclusive. Keep the original booking pending confirmation.','無反応だけで空室と判定せず、担当者の確認まで予約を保持します。')}</p>
  <h3>${t('한국 회의실에서도 감지 공백이 있었나요?','Did a Korean meeting room also have quiet periods?','韓国の会議室にも検出の空白があった？')}</h3>
  <p>${t('DOO-RE의 1시간 이상 그룹 활동 중 새 감지 신호가 없었던 사례입니다. 최소 공백 시간','Group activities in DOO-RE lasting at least an hour with no new positive event for at least','DOO-REの1時間以上のグループ活動で新たな検出がなかった時間')} ${wait}${unit}</p>
  ${bar(t('움직임만','Motion only','人感のみ'),motion,measured,motion+' / '+measured,'mutedBar')}
  ${bar(t('움직임과 좌석','Motion and seat','人感と座席'),seats,measured,seats+' / '+measured)}
  <p>${t('움직임 감지 기록이 전혀 없어 제외한 활동','Excluded without positive motion events','人感の検出記録がなく除外')} ${missing} / ${missing+measured} · ${t('신호 공백은 빈방이나 실제 예약 해제를 뜻하지 않습니다.','These gaps do not establish vacancy or cancellation.','信号の空白は空室や実際の取消を意味しません。')}</p>`,
  note:source(false)+`<p>${t('평가한 예약','Scored bookings','評価した予約')} ${num(d.scored)} · ${t('인원 기록 누락','Reference missing','人数欠測')} ${num(d.unlabelled)} · ${t('불완전한 구간','Partial slots','不完全な区間')} ${num(d.incomplete)}</p>
  <p>H. Kim · <a href="https://doi.org/10.6084/m9.figshare.24558619.v3">DOO-RE v3</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · ${t('활동별 신호 간격 재집계','Derived event gaps','活動別の検出間隔を再集計')}</p>`}
 })
})()
