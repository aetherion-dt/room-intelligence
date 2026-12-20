function floor(p,closed,speed){
 const colors={B:'#6ce9c4',C:'#ffba79',E:'#bfacff'}
 const line=(points,color,width)=>`<polyline points="${points.join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`
 const label=(x,y,t,c='#d4e4ed')=>`<text x="${x}" y="${y}" fill="${c}" text-anchor="middle">${t}</text>`
 const rect=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="${c}"/>`
 const aisles=[[[0,9],[60,9]],[[0,39],[60,39]],... (closed?[0,60]:[0,30,60]).map(x=>[[x,9],[x,39]])]
 const svg=aisles.map(a=>line(a,'#354856',3)).join('')+
 [3,33].map(x=>rect(x,13,24,17,'#1c2c38')+label(x+12,22,'통행 불가','#90a6b6')).join('')+
 (closed?label(30,22,'×','#ff947a'):'')+
 p.paths.map(a=>`<g data-room="${a.room}">${line(a.points,colors[a.room],.65)}</g>`).join('')+
 p.rows.map(({room},i)=>rect(i*10+1,0,8,6,'#2b404e')+label(i*10+5,4,room,colors[room])).join('')+
 p.seats.map(s=>rect(s.x-3,s.y-2,6,4,colors[s.room]||(s.available?'#415767':'#263440'))+
 label(s.x,s.y+.75,s.available?s.id:'×',s.room?'#10222c':'#dae6ef')).join('')
 const summary=p.rows.filter(r=>r.error).map(r=>{
  const routes=p.paths.filter(a=>a.room===r.room)
  const d=routes.reduce((sum,a)=>sum+a.meters,0)
  return `<details name="team" data-team="${r.room}"><summary style="color:${colors[r.room]}">${r.room}실 · ${r.people}명　${d?d+' m · '+(d/speed/60).toFixed(2)+'분':'미배정'}</summary>${routes.map(a=>a.seat.id+'번 좌석　'+a.meters+' m · '+(a.meters/speed).toFixed(1)+'초').join('<br>')||'한 줄에 팀 전체가 앉을 수 없습니다.'}</details>`
 }).join('')
 get('map').innerHTML=`<label><strong>대체 좌석 · ${p.paths.length}명 배정</strong>미배정 ${p.missing}명</label>
 <svg viewBox="-3 -2 66 50" role="img" aria-label="회의실 출입구에서 대체 좌석까지의 이동 경로">${svg}</svg>
 <small>회색은 빈자리, ×는 폐쇄입니다. 색상은 출발 회의실을 나타냅니다.</small>
 <p>배정자 합계　${p.distance} m · ${p.walk.toFixed(2)}분</p>${summary||'이동 대상이 없습니다.'}`
 const map=get('map')
 for(const detail of map.querySelectorAll('details')){
  detail.ontoggle=()=>{
   const active=map.querySelector('details[open]')?.dataset.team
   for(const route of map.querySelectorAll('g')){
    route.style.opacity=!active||route.dataset.room===active?1:0.09
   }
  }
 }
}
