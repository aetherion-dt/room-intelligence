// Validate the whole document before touching the active editor.
function readSettings(text,source,width,height){
 const check=ok=>{if(!ok)throw Error('Invalid settings')}
 const fields=(obj,names)=>check(obj && typeof obj==='object' && !Array.isArray(obj)
  && Object.keys(obj).sort().join(' ')===names.split(' ').sort().join(' ')
  && names.split(' ').every(key=>Object.hasOwn(obj,key)))
 const between=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max
 check(text.length<=2000000)
 const data=JSON.parse(text)
 fields(data,'version source plan controls')
 check(data.version===1&&typeof data.source==='string')
 if(data.source!==source)throw Error('Source mismatch')
 const {plan:p,controls:c}=data
 fields(p,'scale meters nodes edges')
 fields(c,'limit speed grace late fault policy')
 const {nodes,edges,scale,meters}=p
 check(Array.isArray(nodes)&&nodes.length<=1500&&Array.isArray(edges)&&edges.length<=10000)
 check(Array.isArray(scale)&&scale.length===2&&Number.isFinite(meters)&&meters>=0.01&&meters<=1000000)
 function point({x,y}){
  check(Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=width&&y>=0&&y<=height)
 }
 for(const pt of scale){fields(pt,'x y');point(pt)}
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
 check(distance(...scale)>=0.001)
 const rooms=new Set(),links=new Set()
 nodes.forEach((n,i)=>{
  fields(n,'index kind x y')
  point(n)
  check(n.index===i)
  if(n.kind!=='junction'&&n.kind!=='seat'){
   check(['A','B','C','D','E','F'].includes(n.kind)&&!rooms.has(n.kind))
   rooms.add(n.kind)
  }
 })
 for(const edge of edges){
  fields(edge,'a b closed')
  const {a,b,closed}=edge
  check(between(a,0,nodes.length-1)&&between(b,0,nodes.length-1)&&typeof closed==='boolean')
  const key=[Math.min(a,b),Math.max(a,b)].join('/')
  check(distance(nodes[a],nodes[b])>0&&!links.has(key))
  links.add(key)
 }
 check(between(c.limit,0,nodes.filter(n=>n.kind==='seat').length))
 check(typeof c.speed==='number'&&between(c.speed*10,6,18)&&between(c.grace,5,25))
 check(between(c.late,0,30)&&typeof c.fault==='boolean'&&between(c.policy,0,2))
 return data
}
if(typeof module!=='undefined')module.exports=readSettings

function geometryChanges(a,b){
 const coordinates=points=>points.map(n=>[n.x,n.y])
 function parts(p){
  const nodes=kind=>coordinates(p.nodes.filter(n=>n.kind===kind))
  return [
   [p.meters,coordinates(p.scale)],
   p.nodes.filter(n=>n.kind.length===1).map(n=>[n.kind,n.x,n.y]),
   nodes('seat'),nodes('junction'),
   p.edges.map(e=>[Math.min(e.a,e.b),Math.max(e.a,e.b),!!e.closed]).sort()
  ]
 }
 const left=parts(a),right=parts(b)
 return ['축척','회의실 위치','좌석 위치·순서','분기점','통로 연결·폐쇄'].filter((_,i)=>
  JSON.stringify(left[i])!==JSON.stringify(right[i]))
}
if(typeof module!=='undefined')module.exports.geometryChanges=geometryChanges
