'use strict'
;(()=>{
 const panel=document.getElementById('bookingAudit')
 const {t,stat,pct,mount}=fieldPanel(panel.id)
 const detected=t('예약 중 감지','Booked, detected','予約中に検知')
 const silent=t('예약 중 미감지','Booked, no detection','予約中に未検知')
 const walk=t('예약 없이 감지','Unbooked use','予約なしで検知')
 const empty=t('예약·감지 없음','Neither','予約も検知もなし')
 const labels=[detected,silent,walk,empty]
 const sites=[['all',t('8곳 평균','8-room mean','8室平均')],...Object.keys(bookingAudit.rooms).map(k=>[k,k])]
 const baseLabel=t('시간 기준','Time basis','集計範囲')
 const bases=[['all',t('전체 시간','All hours','全時間')],['booked',t('예약 시간만','Booked only','予約のみ')]]
 let focus=1
 const controls=()=>panel.querySelectorAll('.filters select')
 panel.addEventListener('click',e=>{
  const pick=e.target.closest('[data-room],[data-share],[data-arc]')
  if(!pick)return
  const [room]=controls()
  if(pick.dataset.room)room.value=pick.dataset.room
  else focus=Number(pick.dataset.share??pick.dataset.arc)
  const sel=pick.dataset.room?'[data-room="'+room.value+'"]':'[data-share="'+focus+'"]'
  room.dispatchEvent(new Event('change',{bubbles:true}))
  panel.querySelector(sel)?.focus({preventScroll:true})
 })
 function fractions(room,reserved){
  const values=bookingAudit.shares(room).slice(0,reserved?2:4)
  const total=values.reduce((s,n)=>s+n,0)
  return values.map(v=>v/total)
 }
 function wheel(parts){
  const len=2*Math.PI*74
  let cursor=0
  const arcs=parts.map((p,j)=>{
   const start=cursor
   cursor+=p*len
   return `<circle data-arc="${j}" class="part${j}" r="74" cx="100" cy="100" stroke="currentColor" stroke-width="${focus===j?25:17}" stroke-dasharray="${p*len-3} ${len}" stroke-dashoffset="${-start-1.5}"/>`
  }).join('')
  return `<div class="wheel">
   <svg aria-hidden="true" viewBox="0 0 200 200" fill="none">
    <circle r="95" cx="100" cy="100" stroke="var(--edge)" pathLength="120" stroke-dasharray=".22 1.78" stroke-width="4"/>
    <g transform="rotate(-90 100 100)">${arcs}</g>
   </svg>
   <div class="wheelValue part${focus}"><b>${pct(parts[focus])}</b><span>${labels[focus]}</span></div>
  </div>`
 }
 function row(key,values,active){
  let cursor=0
  const bars=values.map((v,j)=>{
   const x=cursor
   cursor+=v*1000
   return `<rect class="part${j}" x="${x+2}" width="${Math.max(0,v*1000-4)}" y="2" height="16" fill="currentColor" opacity="${j===focus?1:.58}"/>`
  }).join('')
  return `<button type="button" data-room="${key}" aria-pressed="${active}" class="hallRow">
   <span>${key}</span><svg aria-hidden="true" viewBox="0 0 1000 20" preserveAspectRatio="none">${bars}</svg>
   <b>${pct(values[focus])}</b></button>`
 }
 mount(t('우메오대 강의실 8곳','Eight lecture halls at Umeå','ウメオ大学の講義室8室'),
 t('항목을 누르면 강의실별 비율을 비교할 수 있습니다.','Pick a category to compare its share across rooms.','項目を選んで部屋ごとの割合を比べます。'),
 [[t('강의실','Lecture hall','講義室'),sites],[baseLabel,bases]],
 (room,base)=>{
  const reserved=base==='booked',parts=fractions(room,reserved)
  if(focus>=parts.length)focus=1
  const caption=sites.find(([k])=>k===room)[1]
  const total=bases[+reserved][1]
  const rows=Object.keys(bookingAudit.rooms).map(key=>row(key,fractions(key,reserved),room===key)).join('')
  const note=t('10분 간격으로 감지한 움직임과 예약 기록을 비교했습니다. 움직임이 없더라도 사람이 있을 수 있습니다.','Motion was sampled every ten minutes. Someone sitting still can go undetected.','10分間隔の動きと予約を照合しました。静止中の人を検知できないことがあります。')
  return {body:`<div class="auditPlot">
   <div class="breakdown">
    <div class="plotHead"><b>${caption}</b><span>${total}</span></div>
    <div class="wheelGrid">
    ${wheel(parts)}
    <div class="shareList" role="group" aria-label="${t('비교 항목','Measure','比較項目')}">
     ${parts.map((v,i)=>`<button type="button" class="part${i}" data-share="${i}" aria-pressed="${i===focus}"><i></i><span>${labels[i]}</span><b>${pct(v)}</b></button>`).join('')}
    </div></div>
   </div>
   <div class="hallCompare">
    <div class="plotHead"><b>${t('강의실별 비교','By lecture hall','講義室別の比較')}</b><span class="part${focus}"><i></i>${labels[focus]}</span></div>
    ${rows}
   </div>
   </div><p>${note}</p>`,
   note:`<p>Azizi et al. (2020) · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7531345/#fig5">Building and Environment · Fig. 5</a></p><p>${t('이 자료에는 회의실을 사용한 시간의 비율만 나옵니다. 예약 후 오지 않은 건수나 예약을 잘못 취소한 비율은 알 수 없습니다. 원본 그래프에서 반올림한 값을 사용하고, 각 방에 같은 가중치를 준 뒤 선택한 기준으로 평균을 냅니다.','Time shares cannot establish missed bookings or incorrect releases. Values are rounded in the figure. The mean weights rooms equally before normalizing by the selected denominator.','時間の比率から未入室の件数や誤解除率は求められません。図の丸められた割合を使用。各室を等しく重み付けしてから選択した基準で計算します。')}</p>`}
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
