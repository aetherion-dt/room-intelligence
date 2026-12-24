'use strict'
// The public schedule can only be queried when reference.py serves this page.
;(()=>{
 const host=el('reference')
 if(!host||location.origin!=='http://127.0.0.1:18749')return
 const ask=document.createElement('button'),state=document.createElement('p'),list=document.createElement('ul')
 ask.type='button'
 ask.textContent=tr('공개 일정 조회','Load public events','公開予定を取得')
 state.setAttribute('role','status')
 host.append(ask,state,list)
 ask.onclick=async()=>{
  ask.disabled=true
  state.textContent=tr('조회 중','Loading','取得中')
  list.replaceChildren()
  try{
   const row=await (await fetch('/reference')).json()
   if(!row.ok)throw Error('unavailable')
   state.textContent=tr('받은 시각 ','Received ','取得時刻 ')+new Date(row.received*1000).toISOString().slice(0,16).replace('T',' ')+' UTC · '+row.values.length+tr('건',' events','件')
   for(const [start,,room] of row.values){
    const item=document.createElement('li')
    item.textContent=start.replace('T',' ')+' · '+(room||tr('회의실 미확정','Room not listed','会議室未定'))
    list.append(item)
   }
  }catch{
   state.textContent=tr('자료를 받지 못했습니다. 원본 링크를 이용하세요.','The feed did not answer. Use the source link.','取得できませんでした。原典のリンクをご利用ください。')
  }finally{ask.disabled=false}
 }
})()
