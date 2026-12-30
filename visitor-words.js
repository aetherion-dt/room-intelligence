'use strict'
// Texts of the booking pages. The booking engine keeps Korean state names and say() turns them into words.
const el=id=>document.getElementById(id)
const params=new URLSearchParams(location.search)
const embedded=window!==window.parent
const lang=(asked=>['en','ja'].includes(asked)?asked:'ko')((params.get('lang')||document.documentElement.lang).slice(0,2))
document.documentElement.lang=lang
document.documentElement.classList.toggle('embeddedBooking',embedded)
const tr=(ko,en,ja)=>lang==='en'?en:lang==='ja'?ja:ko
const words={
 '예약':['예약됨','Booked','予約済み'],'체크인':['체크인됨','Checked in','チェックイン済み'],'취소':['취소됨','Cancelled','キャンセル済み'],
 '퇴실':['퇴실함','Ended','退室済み'],'노쇼 해제':['노쇼로 해제됨','Released as no-show','未利用で解除'],'시간 종료':['시간 종료','Time over','時間終了'],
 '시간·인원 확인':['시간과 인원을 확인하세요.','Check the time and party size.','時間と人数を確認してください。'],
 '조건 불일치':['인원이나 설비가 맞지 않습니다.','The size or equipment does not fit.','人数または設備が合いません。'],
 '예약 중복':['이 시간에는 예약이 있습니다.','Already booked at this time.','この時間は予約があります。'],
 '내 예약과 겹침':['이 시간에 내 다른 예약이 있습니다.','You already have a booking at this time.','この時間には自分の別の予約があります。'],
 '입구 차단':['입구가 막혀 있습니다.','The entrance is blocked.','入口が閉鎖されています。'],
 '종료된 예약입니다':['이미 끝난 예약입니다.','This booking is already over.','すでに終了した予約です。'],
 '해제 조건 미충족':['아직 해제할 수 없습니다.','This booking cannot be released yet.','まだ解除できません。'],
 '내 예약만 변경 가능합니다':['내 예약만 바꿀 수 있습니다.','You can only change your own booking.','自分の予約だけ変更できます。'],
 '예약 시간에 이용하세요':['예약 시간이 되면 이용할 수 있습니다.','Available once the booking starts.','予約時間になると利用できます。'],
 '연장 불가 · 다음 예약 충돌 또는 운영 종료':['바로 뒤에 예약이 있거나 운영이 끝나 연장할 수 없습니다.','No extension. Another booking follows or the day ends.','次の予約または営業終了のため延長できません。'],
 '현재 상태에서 변경할 수 없습니다':['지금 상태에서는 바꿀 수 없습니다.','This cannot be changed now.','現在の状態では変更できません。'],
 '취소한 시각에만 복원할 수 있습니다.':['취소한 직후에만 되돌릴 수 있습니다.','Only a booking you just cancelled can be restored.','キャンセル直後だけ元に戻せます。'],
 '센서 미상 · 현장 확인':['신호가 없어 현장 확인 필요','Sensor unknown · check on site','センサー不明 · 現地確認'],
 '예약 없이 재실':['예약 없이 사용 중','In use without a booking','予約なしで使用中'],'예약 없음':['비어 있음','Free','空室'],
 '정상 이용':['정상 이용 중','In use as booked','予約どおり利用中'],'체크인 · 재실 불일치':['체크인 후 감지된 사람 없음','Checked in but empty','チェックイン済みだが無人'],
 '재실 · 체크인 누락':['사람이 있지만 체크인 전','Occupied · no check-in','在室 · 未チェックイン'],
 '노쇼 확인 필요':['빈방인지 확인 필요','Possible no-show','未利用の確認が必要'],'유예 중':['도착을 기다리는 중','Waiting for arrival','到着待ち'],
 '비어 있음':['비어 있음','Empty','無人'],'재실':['사람 있음','Occupied','在室'],'미상':['알 수 없음','Unknown','不明'],
 '화면':['화면','Screen','画面'],'화상':['화상','Video','ビデオ会議'],'보드':['보드','Whiteboard','ボード'],
 '전체 개방':['모두 열림','All open','すべて開通'],'로비 북쪽 통로 폐쇄':['로비 북쪽 통로 폐쇄','North lobby passage closed','ロビー北側通路を閉鎖'],
 '북쪽 통로와 A실 입구 폐쇄':['북쪽 통로와 A실 입구 폐쇄','North passage and Room A closed','北側通路とA室入口を閉鎖'],
 '환기가 필요해요':['환기가 필요해요','Needs fresh air','換気が必要'],'너무 더워요':['너무 더워요','Too warm','暑すぎる'],
 '너무 추워요':['너무 추워요','Too cold','寒すぎる'],'먼지가 느껴져요':['먼지가 느껴져요','Dusty','ほこりを感じる'],
 '접수':['접수됨','Received','受付済み'],'처리 중':['처리 중','In progress','対応中'],'처리 완료':['처리 완료','Done','完了'],
 '여울':['여울','Brook','せせらぎ'],'숲':['숲','Forest','森'],'마루':['마루','Summit','頂'],'뜰':['뜰','Garden','庭'],'달':['달','Moon','月'],'별':['별','Star','星']
}
const roomLabel=id=>tr(id+'실','Room '+id,id+'室')
const seatsText=n=>tr(n+'인실','seats\u00a0'+n,n+'人室')
const peopleText=n=>tr(n+'명',n+(n===1?' person':' people'),n+'人')
const minutesText=n=>tr(n+'분',n+' min',n+'分')
const gearText=gear=>gear.split(' · ').map(say).join(' · ')
const actions={
 '취소':['예약을 취소했습니다','booking cancelled','予約をキャンセルしました'],'체크인':['체크인했습니다','checked in','チェックインしました'],
 '퇴실':['퇴실했습니다','ended','退室しました'],'15분 연장':['15분 연장했습니다','extended by 15 min','15分延長しました'],
 '확인 해제':['빈 방을 확인하고 해제했습니다','found empty and released','無人を確認して解除しました'],
 '현장 체크인':['현장에서 이용을 확인했습니다','confirmed in use on site','現地で利用を確認しました']
}
function say(text){
 const known=words[text]
 if(known)return tr(...known)
 const wait=/^도착 대기 (\d+)분 적용$/.exec(text)
 if(wait)return tr(`도착 대기 시간을 ${wait[1]}분으로 바꿈`,`Arrival wait set to ${wait[1]} min`,`到着の待ち時間を${wait[1]}分に変更`)
 const refused=/^복원 불가 · (.+)$/.exec(text)
 if(refused)return tr('되돌릴 수 없습니다. ','Cannot be restored. ','元に戻せません。')+say(refused[1])
 const event=/^([A-F])실 (.+)$/.exec(text)
 if(!event)return text
 const room=roomLabel(event[1]),rest=event[2]
 let m
 if(m=/^(\d\d:\d\d) (예약|변경) 완료$/.exec(rest))return m[2]==='예약'?tr(`${room} ${m[1]} 예약 완료`,`${room} booked for ${m[1]}`,`${room} ${m[1]} 予約完了`):tr(`${room} ${m[1]} · 예약을 변경했습니다`,`Booking moved to ${room} at ${m[1]}`,`${room} ${m[1]} · 予約を変更しました`)
 if(rest==='예약 시간 종료')return tr(`${room} 예약 시간이 끝났습니다`,`${room} booking time is over`,`${room} 予約時間が終了しました`)
 if(m=/^관리실에 알림 · (.+)$/.exec(rest))return tr(`${room} 관리실에 알림 · ${say(m[1])}`,`${room} reported to the desk · ${say(m[1])}`,`${room} 管理室に連絡 · ${say(m[1])}`)
 if(rest==='현장 확인 요청')return tr(`${room} 현장 확인 요청`,`On-site check requested for ${room}`,`${room} 現地確認を依頼`)
 if(rest==='예약 복원')return tr(`${room} 예약을 되돌렸습니다`,`${room} booking restored`,`${room} 予約を元に戻しました`)
 if(m=/^현장 확인 · (.+)$/.exec(rest))return tr(`${room} 현장 확인 · ${say(m[1])}`,`${room} checked on site · ${say(m[1])}`,`${room} 現地確認 · ${say(m[1])}`)
 if(m=/^신호 · (.+)$/.exec(rest))return tr(`${room} 신호 변경 · ${say(m[1])}`,`${room} signal set to ${say(m[1])}`,`${room} 信号変更 · ${say(m[1])}`)
 if(m=/^(.+) · (\d\d:\d\d–\d\d:\d\d)$/.exec(rest))if(actions[m[1]])return `${room} ${m[2]} · ${tr(...actions[m[1]])}`
 if(m=/^(.+) · (접수|처리 중|처리 완료)$/.exec(rest))return `${room} · ${say(m[1])} · ${say(m[2])}`
 return text
}
for(const node of document.querySelectorAll('[data-en]:not([data-ko])')){
 node.translate=false
 if(lang!=='ko')node.textContent=node.dataset[lang]
}
