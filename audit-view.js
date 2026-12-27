'use strict'
;(()=>{
 const panel=document.getElementById('bookingAudit')
 const {t,stat,bar,pct,mount}=fieldPanel(panel.id)
 const detected=t('예약 중 감지','Booked, detected','予約中に検知')
 const silent=t('예약 중 미감지','Booked, no detection','予約中に未検知')
 const walk=t('예약 없이 감지','Unbooked use','予約なしで検知')
 const empty=t('예약·감지 없음','Neither','予約も検知もなし')
 const sites=[['all',t('8곳 평균','8-room mean','8室平均')],...Object.keys(bookingAudit.rooms).map(k=>[k,k])]
 mount(t('예약과 실제 사용은 얼마나 다를까요?','Do bookings match room use?','予約と実際の利用にどれほど差がある？'),
 t('우메오대 강의실 8곳에서 예약과 10분 간격의 움직임 감지를 대조했습니다. 방을 바꾸면 같은 기준으로 비교할 수 있습니다.','Compare bookings and motion sensed every ten minutes in eight lecture halls at Umeå University. Choose a room to inspect the difference.','ウメオ大学の講義室8室で予約と10分間隔の人感記録を照合。部屋を選んで差を確認できます。'),
 [[t('강의실','Lecture hall','講義室'),sites],[t('비율의 기준','Denominator','割合の基準'),[['all',t('전체 이용 가능 시간','Available time','利用可能時間')],['booked',t('예약 시간만','Booked time only','予約時間のみ')]]]],
 (room,base)=>{
  const [a,b,c,d]=bookingAudit.shares(room)
  const reserved=base==='booked',den=reserved?a+b:100
  const draw=(name,n,cls='')=>bar(name,n,den,pct(n/den),cls)
  return {body:`<div class="stats">${stat(silent,pct(b/den))}${stat(detected,pct(a/den))}${stat(reserved?t('전체 중 예약','Booked / available','全体の予約率'):walk,pct((reserved?a+b:c)/100))}</div>
   <h3>${reserved?t('예약 시간의 구성','Breakdown of booked time','予約時間の内訳'):t('전체 시간의 구성','Breakdown of available time','利用可能時間の内訳')}</h3>
   ${draw(detected,a)}${draw(silent,b,'mistake')}${reserved?'':draw(walk,c,'mutedBar')+draw(empty,d,'idleHours')}
   <p>${t('움직임이 없을 때도 사람이 있을 수 있습니다. 이 비율은 시간 기준입니다. 미입실 예약 건수나 자동 해제의 오류율을 알 수는 없습니다.','A still person can go undetected. These are time shares. They cannot establish the number of missed bookings or incorrect releases.','静止中の人を検知できない場合があります。時間の割合から未入室件数や誤解除率は求められません。')}</p>`,
   note:`<p>Azizi et al. (2020) · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7531345/#fig5">Building and Environment · Fig. 5</a></p><p>${t('그림의 반올림된 비율을 사용합니다. 평균은 방별 비중을 같게 두고 합산한 뒤 선택한 기준으로 계산합니다.','Uses rounded shares from the figure. The mean weights rooms equally before normalizing by the selected denominator.','図の丸められた割合を使用。各室を等しく重み付けしてから選択した基準で計算します。')}</p>`}
 })
 const block=document.createElement('details')
 block.className='localAudit'
 const csv=t('이 기기에서 익명 CSV 대조','Check anonymous CSVs on this device','この端末で匿名CSVを照合')
 const minute=t('분',' min','分')
 const check=t('대조하기','Compare','照合する')
 block.innerHTML=`<summary>${csv}</summary>
 <p>${t('개인 정보 없이 같은 기간의 두 파일을 선택하세요. 방 코드는 R과 숫자 1~6자리로 지정합니다. 시간대가 있는 날짜와 시각이 필요합니다. 파일은 서버로 보내지 않습니다.','Choose two files from the same period without personal information. Use R and 1–6 digits for each room and include a time zone. Files stay on this device.','個人情報を除いた同じ期間の2ファイルを選択してください。部屋はRと数字1～6桁、日時には時差を指定します。サーバーに送信しません。')}</p>
 <div class="filters"><label>${t('예약','Bookings','予約')} <code>room,start,end</code><input type="file" accept=".csv,text/csv"></label>
 <label>${t('입퇴실','Visits','入退室')} <code>room,entered,exited</code><input type="file" accept=".csv,text/csv"></label>
 <label>${t('예약 시작 후 대기','Wait after start','予約開始後の待機')}<select>${[5,10,15,20,30].map(n=>`<option value="${n}" ${n===15?'selected':''}>${n}${minute}</option>`).join('')}</select></label></div>
 <p><code>R1,2025-01-01T09:00+09:00,2025-01-01T10:00+09:00</code> · ≤ 2 MB</p>
 <button type="button">${check}</button><div class="localResult" role="status"></div>
 <p>${t('시작 시각을 포함하고 종료 시각은 제외합니다. 늦은 입실은 대기 종료 후 처음 사용이 기록된 예약입니다. 기록이 없는 경우는 미확인으로 남깁니다. 실제 예약은 바뀌지 않습니다.','Start inclusive, end exclusive. Late means first recorded use after the wait. Unmatched slots stay unknown. No booking is changed.','開始を含み終了は含みません。待機終了後に初めて利用記録がある場合は遅延、記録がなければ不明です。予約は変更されません。')}</p>`
 panel.append(block)
 const out=block.querySelector('.localResult'),inputs=[...block.querySelectorAll('input')],wait=block.querySelector('select')
 let run=0
 block.onchange=()=>{run++;out.replaceChildren()}
 block.querySelector('button').onclick=async()=>{
  const seq=++run
  out.replaceChildren()
  try{
   const files=inputs.map(e=>e.files[0])
   if(files.some(f=>!f||f.size>2000000))throw Error('file')
   const texts=await Promise.all(files.map(f=>f.text()))
   if(seq!==run)return
   const r=bookingAudit.compare(...texts,+wait.value)
   out.innerHTML=`<div class="stats">${stat(t('예약 수','Bookings','予約数'),r.total)}${stat(t('시작 시 사용 중','In use at start','開始時に利用中'),r.present)}${stat(t('대기 중 입실','Within wait','待機中に入室'),r.within)}${stat(t('늦은 입실','Late use','遅れて入室'),r.late)}${stat(t('미확인','Unknown','不明'),r.unknown)}${stat(t('사용과 겹친 시간','Occupied duration','利用との重複時間'),Math.round(r.overlapMinutes)+minute)}</div>`
  }catch(e){
   if(seq!==run)return
   out.textContent=e.message==='overlap'?t('같은 방에 겹치는 예약이 있습니다.','Bookings overlap for one room.','同じ部屋で予約が重複しています。'):t('파일 크기, 열 이름, 공통 방 코드와 시각 형식을 확인하세요.','Check sizes, headers, shared room codes and timestamps.','容量、列名、共通の部屋コードと日時を確認してください。')
  }
 }
})()
