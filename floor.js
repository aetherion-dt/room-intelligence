function floor(p,closed,speed){
 const colors={B:'#007567',C:'#be5015',E:'#663bae'}
 const line=(points,color,width)=>`<polyline points="${points.join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`
 const label=(x,y,t,c='#253f53')=>`<text x="${x}" y="${y}" fill="${c}" text-anchor="middle">${t}</text>`
 const rect=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx=".25" stroke="#79909a" stroke-width=".11" fill="${c}"/>`
 const aisles=[[[0,9],[60,9]],[[0,39],[60,39]],... (closed?[0,60]:[0,30,60]).map(x=>[[x,9],[x,39]])]
 const svg=`<defs>
 <pattern id="grid" width="2" height="2" patternUnits="userSpaceOnUse"><path d="M2 0H0V2" fill="none" stroke="#e1e9ed" stroke-width=".1"/></pattern>
 <pattern id="hatch" width="1.2" height="1.2" patternUnits="userSpaceOnUse"><rect width="1.2" height="1.2" fill="#edf1f3"/><path d="M0 1.2L1.2 0" stroke="#c3d0d6" stroke-width=".13"/></pattern></defs>
 <rect x="-3" y="-6" width="73" height="54" fill="url(#grid)"/>
 <path d="M0 -1v-4m60 0v4M0 -3H26M34 -3H60M62 9h5M62 39h5M65 9V21M65 27V39" stroke="#526f83" stroke-width=".16"/>
 `+label(30,-2.2,'60 m')+label(65,24.8,'30 m')+aisles.map(a=>line(a,'#e1ecef',3)).join('')+
 [3,33].map(x=>rect(x,13,24,17,'url(#hatch)')+label(x+12,22,'통행 불가','#354e60')).join('')+
 (closed?`<path d="M30 9V39" stroke="#ba251f" stroke-width=".65" stroke-dasharray="1.4 1"/>`+rect(27,19,6,5,'#b62420')+label(30,22.3,'폐쇄','#fff'):'')+
 p.paths.map(a=>`<g data-room="${a.room}">${line(a.points,colors[a.room],.65)}</g>`).join('')+
 p.rows.map(({room},i)=>rect(i*10+1,0,8,6,'#e4edf4')+label(i*10+5,4,room,colors[room])).join('')+
 p.seats.map(s=>rect(s.x-3,s.y-2,6,4,colors[s.room]||(s.available?'#e4edf4':'#fbe0da'))+
 label(s.x,s.y+.75,s.available?s.id:'×',s.room?'#ffffff':'#223951')).join('')
 const summary=p.rows.filter(r=>r.error).map(r=>{
  const routes=p.paths.filter(a=>a.room===r.room)
  const d=routes.reduce((sum,a)=>sum+a.meters,0)
  return `<details name="team" data-team="${r.room}"><summary style="color:${colors[r.room]}">${r.room}실 · ${r.people}명　${d?d+' m · '+(d/speed/60).toFixed(2)+'분':'미배정'}</summary>${routes.map(a=>a.seat.id+'번 좌석　'+a.meters+' m · '+(a.meters/speed).toFixed(1)+'초').join('<br>')||'한 줄에 팀 전체가 앉을 수 없습니다.'}</details>`
 }).join('')
 get('map').innerHTML=`<label><strong>대체 좌석 · ${p.paths.length}명 배정</strong>미배정 ${p.missing}명</label>
 <svg viewBox="-3 -6 73 54" font-size="2.5" font-weight="600" role="img" aria-label="회의실 출입구에서 대체 좌석까지의 이동 경로">${svg}</svg>
 <small>빨간 점선은 폐쇄 통로, 회색은 빈자리, ×는 폐쇄입니다. 색상은 출발 회의실을 나타냅니다.</small>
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
