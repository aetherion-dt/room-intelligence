// Coordinates are in original image pixels, independent of viewport size.
function routePlan(rows,plan,limit,speed){
 const {nodes,edges,scale,meters}=plan
 const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
 const span=scale.length===2?length(...scale):0
 const ratio=span && meters>0 && Number.isFinite(meters)?meters/span:0
 const seats=nodes.filter(n=>n.kind==='seat').map((n,i)=>({...n,id:i+1}))
 // Compare identical inputs so restored closures need no saved allocation history.
 const baseline=edges.some(e=>e.closed)
  ?routePlan(rows,{...plan,edges:edges.map(e=>({...e,closed:false}))},limit,speed).paths:[]
 const paths=[],issues=[],closures=[]
 let missing=0
 const adj=nodes.map(()=>[])
 for(const {a,b,closed} of edges){
  if(closed)continue
  const cost=length(nodes[a],nodes[b])*ratio
  adj[a].push([b,cost])
  adj[b].push([a,cost])
 }
 for(const row of rows.filter(r=>r.error).sort((a,b)=>a.arrival-b.arrival)){
  const start=nodes.findIndex(n=>n.kind===row.room)
  const fail=msg=>{missing+=row.people;issues.push(row.room+' · '+msg)}
  if(!ratio){fail('축척 필요');continue}
  if(start<0){fail('출입구 없음');continue}
  const dist=nodes.map(()=>Infinity),prev=[],seen=new Set()
  dist[start]=0
  while(true){
   let u=-1
   for(let i=0;i<nodes.length;i++){
    if(!seen.has(i)&&dist[i]<Infinity&&(u<0||dist[i]<dist[u]))u=i
   }
   if(u<0)break
   seen.add(u)
   if(u!==start&&nodes[u].kind!=='junction')continue
   for(const [v,cost] of adj[u]){
    if(dist[u]+cost<dist[v]){
     dist[v]=dist[u]+cost
     prev[v]=u
    }
   }
  }
  const free=seats.slice(0,limit).filter(s=>!s.room)
  const options=free.filter(s=>isFinite(dist[s.index])).sort((a,b)=>dist[a.index]-dist[b.index])
  const original=baseline.filter(path=>path.room===row.room).map(path=>path.seat.id)
  const blocked=original.filter(id=>!Number.isFinite(dist[seats[id-1].index]))
  if(blocked.length){
   const replacements=options.length<row.people?[]:options.slice(0,row.people)
    .map(s=>s.id).filter(id=>!original.includes(id))
   closures.push({room:row.room,blocked,replacements})
  }
  if(options.length<row.people){
   fail((free.length<row.people?'좌석 부족':'통로 단절')+' · 접근 가능한 빈자리 '+options.length+'석 / 필요 '+row.people+'석 · 팀 전체 미배정')
   continue
  }
  for(const seat of options.slice(0,row.people)){
   seat.room=row.room
   const points=[]
   for(let i=seat.index;i!==undefined;i=prev[i])points.unshift(nodes[i])
   paths.push({seat,points,room:row.room,meters:dist[seat.index]})
  }
 }
 const distance=paths.reduce((sum,p)=>sum+p.meters,0)
 return {paths,seats,issues,closures,distance,missing,walk:distance/speed/60,ratio}
}

function samplePlan(){
 const nodes=[['B',100,100],['junction',100,400],['junction',500,400],
  ['junction',500,100],['C',800,100],['E',800,400],
  ...Array.from({length:6},(_,i)=>['seat',250+i*100,600])]
  .map(([kind,x,y],index)=>({kind,x,y,index}))
 const edges=[[0,1],[1,2],[0,3],[3,2],[4,3],[5,2],
  ...Array.from({length:6},(_,i)=>[2,i+6])].map(([a,b])=>({a,b}))
 return {nodes,edges,scale:[{x:100,y:700},{x:500,y:700}],meters:4}
}
if(typeof module!=='undefined')module.exports={routePlan,samplePlan}
