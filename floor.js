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
 [3,33].map(x=>rect(x,13,24,17,'url(#hatch)')+label(x+12,22,tr('통행 불가','No passage','通行不可'),'#354e60')).join('')+
 (closed?`<path d="M30 9V39" stroke="#ba251f" stroke-width=".65" stroke-dasharray="1.4 1"/>`+rect(27,19,6,5,'#b62420')+label(30,22.3,tr('폐쇄','Closed','閉鎖'),'#fff'):'')+
 p.paths.map(a=>`<g data-room="${a.room}">${line(a.points,colors[a.room],.65)}</g>`).join('')+
 p.rows.map(({room},i)=>rect(i*10+1,0,8,6,'#e4edf4')+label(i*10+5,4,room,colors[room])).join('')+
 p.seats.map(s=>rect(s.x-3,s.y-2,6,4,colors[s.room]||(s.available?'#e4edf4':'#fbe0da'))+
 label(s.x,s.y+.75,s.available?s.id:'×',s.room?'#ffffff':'#223951')).join('')
 el('map').innerHTML=`<svg viewBox="-3 -6 73 54" font-size="2.5" font-weight="600" role="img" aria-label="${tr('회의실 출입구에서 대체 좌석까지의 이동 경로','Walking routes from the room doors to the alternative seats','会議室の出入口から代わりの席までの経路')}">${svg}</svg>
 <p><small>${tr('색은 출발한 방, ×는 닫은 자리, 빨간 점선은 폐쇄 통로입니다.','Colour marks the room people left, × a closed seat, dashed red a closed aisle.','色は出発した部屋、×は閉鎖した席、赤い破線は閉鎖した通路です。')}</small></p>`
}
// Teams that lost their room, with the seats they were given. Opening one keeps only its routes on the plan.
function teamList(p,speed){
 el('seatsTitle').textContent=p.moved?tr(`대체 좌석과 통로 · ${p.paths.length}명 배정${p.missing?`, ${p.missing}명 미배정`:''}`,`Seats and aisles · ${p.paths.length} seated${p.missing?`, ${p.missing} without a seat`:''}`,`代わりの席と通路 · ${p.paths.length}人を割当${p.missing?`、${p.missing}人は未割当`:''}`):tr('대체 좌석과 통로 · 이동할 팀 없음','Seats and aisles · nobody has to move','代わりの席と通路 · 移動するチームなし')
 const teams=p.rows.filter(r=>r.error).map(r=>{
  const routes=p.paths.filter(a=>a.room===r.room)
  const meters=routes.reduce((sum,a)=>sum+a.meters,0)
  return `<details name="team" data-team="${r.room}"><summary><b>${roomLabel(r.room)} · ${peopleText(r.people)}</b><span>${meters?`${meters.toFixed(0)} m · ${(meters/speed/60).toFixed(1)}${tr('분',' min','分')}`:tr('미배정','No seats','未割当')}</span></summary><p>${routes.map(a=>`${tr(a.seat.id+'번 좌석','Seat '+a.seat.id,a.seat.id+'番の席')} · ${a.meters.toFixed(0)} m · ${(a.meters/speed).toFixed(0)}${tr('초',' s','秒')}`).join('<br>')||tr('한 줄에 팀 전체가 앉을 수 없습니다.','No row has enough seats for the whole team.','1列にチーム全員が座れません。')}</p></details>`
 }).join('')
 el('teams').innerHTML=teams?`<p>${tr('배정된 사람이 걷는 거리 합계','Total distance walked by seated people','割り当てられた人の歩行距離の合計')} ${p.distance.toFixed(0)} m · ${p.walk.toFixed(1)}${tr('분',' min','分')}</p>${teams}`:`<p>${tr('이 조건에서는 방을 잃는 팀이 없습니다.','No team loses its room under these conditions.','この条件では部屋を失うチームはありません。')}</p>`
 for(const detail of el('teams').querySelectorAll('details'))detail.ontoggle=()=>{
  const active=el('teams').querySelector('details[open]')?.dataset.team
  for(const route of el('map').querySelectorAll('g'))route.style.opacity=!active||route.dataset.room===active?1:.09
  if(active)window.choosePolicyRoom?.('ABCDEF'.indexOf(active))
 }
}
