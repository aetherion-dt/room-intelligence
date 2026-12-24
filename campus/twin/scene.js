'use strict'
// Floor drawing: the chosen room opened up among its neighbours, one whole floor, or the four floors of the building.
// Outlines are real. Furniture, people and wall heights are drawn for explanation.
function createScene(canvas,{spaces,rooms,lang,container,onPick,look}){
 const g=canvas.getContext('2d')
 const booked=new Set(rooms.map(r=>r.id))
 const day={sky:['#f3f8f9','#dfeaee'],floor:'#fdfefe',wall:'#e3ebef',edge:'#93acb9',ink:'#16364a',pill:'#123f53',pillInk:'#fff',wood:'#c99a6b',woodSide:'#a67a4e',seat:'#8fa3b0',seatSide:'#6f8593',person:'#1f5f9e',
  free:'#8fdcc0',lost:'#f6c3b3',mixed:'#f8dc98',used:'#bcd8f2',waiting:'#d9e7f3',released:'#ccd5db'}
 const night={sky:['#17303f','#0e1f2b'],floor:'#1e3748',wall:'#2c4b5e',edge:'#5d8197',ink:'#eef7ff',pill:'#dcf1f4',pillInk:'#0f2c39',wood:'#b48654',woodSide:'#8a6238',seat:'#8ba2b1',seatSide:'#5f7686',person:'#8cc0fb',
  free:'#2f7f6b',lost:'#80503f',mixed:'#7f6529',used:'#33587c',waiting:'#2a4960',released:'#475a68'}
 const tint=(colour,kind)=>colour[{receivers:'lost',met:'used'}[kind]||kind]
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
 // Fixed pivots and radial bounds keep every bearing at one magnification.
 const frames=new Map()
 for(const f of [-1,0,1,2,3]){
  const list=spaces.filter(r=>f<0||r.f===f),points=list.flatMap(r=>r.p)
  const middle=i=>{const v=points.map(p=>p[i]);return (Math.min(...v)+Math.max(...v))/2}
  const cx=middle(0),cy=middle(1)
  frames.set(f,{list,cx,cy,reach:Math.max(...points.map(([x,y])=>Math.hypot(x-cx,y-cy)))})
 }
 let selected=rooms[0],level=selected.f,near=true,paths=[]
 const camera=attachOrbit(canvas,{lang,container,onChange:draw,
  onPick(x,y){
   const d=canvas.width/canvas.clientWidth
   const hit=paths.slice().reverse().find(([p])=>g.isPointInPath(p,x*d,y*d))
   if(hit)onPick(hit[1])
  }})
 function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,window.devicePixelRatio||1)
  if(!w||!h)return
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);g.setTransform(d,0,0,d,0,0)
  const colour=document.documentElement.dataset.theme==='dark'?night:day
  const all=level<0,v=camera.read(),angle=-.54-v.azimuth,c=Math.cos(angle),s=Math.sin(angle)
  const frame=near?{list:frames.get(selected.f).list,cx:selected.mid[0],cy:selected.mid[1],reach:Math.max(w<560?9.6:10.6,2.05*Math.max(...selected.p.map(([x,y])=>Math.hypot(x-selected.mid[0],y-selected.mid[1]))))}:frames.get(level)
  const pitch=clamp((near?.92:all?.5:.86)+v.elevation,.22,all?.72:1.4)
  const tilt=Math.sin(pitch),rise=Math.cos(pitch),high=all?57:near?2:0
  // Floor buttons stand on the left and camera buttons below of a narrow drawing.
  const left=w<560?46:0,foot=!near&&w<560?46:0
  const scale=v.scale*Math.min((w-left-(near?0:18))/(2*frame.reach),(h-14-foot)/(2*frame.reach*tilt*(near?.92:1)+high*rise))
  const turn=([x,y])=>{x-=frame.cx;y-=frame.cy;return [x*c-y*s,x*s+y*c]}
  const at=(p,z=0)=>{
   const [x,y]=turn(p)
   return [(w+left)/2+v.dx+x*scale,(h-foot)*(near?.57:.5)+v.dy+(y*tilt-(z-high/2)*rise)*scale]
  }
  const path=points=>{const a=new Path2D();points.forEach(([x,y])=>a.lineTo(x,y));a.closePath();return a}
  const fill=(a,color,stroke,width=.8)=>{g.fillStyle=color;g.fill(a);if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(a)}}
  // Walls of a ring with the direction each one faces. Positive means towards the viewer.
  const faces=ring=>{
   const area=ring.reduce((sum,[x,y],i)=>{const [u,t]=ring[(i+1)%ring.length];return sum+x*t-u*y},0)
   return ring.flatMap((a,i)=>{
    const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dy=b[1]-a[1]
    if(Math.hypot(dx,dy)<.02)return []
    const side=Math.sign(area)||1
    return [{a,b,facing:side*(dy*s-dx*c),depth:(turn(a)[1]+turn(b)[1])/2,long:Math.hypot(dx,dy)}]
   }).sort((m,n)=>m.depth-n.depth)
  }
  function prism(ring,z0,z1,top,sideColour,stroke){
   for(const {a,b,facing} of faces(ring))if(facing>0)fill(path([at(a,z0),at(b,z0),at(b,z1),at(a,z1)]),sideColour,stroke,.6)
   fill(path(ring.map(p=>at(p,z1))),top,stroke,.6)
  }
  const sky=g.createLinearGradient(0,0,0,h)
  sky.addColorStop(0,colour.sky[0]);sky.addColorStop(1,colour.sky[1])
  g.fillStyle=sky;g.fillRect(0,0,w,h)
  paths=[]
  const flags=[],names=[]
  const order=frame.list.slice().sort((a,b)=>a.f-b.f||turn(a.mid)[1]-turn(b.mid)[1])
  for(const r of order){
   const z=all?r.f*18:0,seen=booked.has(r.id)?look(r):null
   const thick=all?1.6:near?.25:.7
   const chosen=r.id===selected.id
   if(near&&chosen)continue
   prism(r.p.slice(0,-1),z,z+thick,seen?tint(colour,seen.kind):colour.floor,colour.wall,colour.edge)
   if(!seen)continue
   const face=path(r.p.map(p=>at(p,z+thick)))
   if(chosen){g.strokeStyle=colour.ink;g.lineWidth=2.4;g.stroke(face)}
   paths.push([face,r])
   if(all?seen.check||chosen:true)(chosen||all?flags:names).push([r,at(r.mid,z+thick),seen])
  }
  if(near)openRoom(selected,look(selected))
  function openRoom(r,seen){
   const ring=r.p.slice(0,-1),walls=faces(ring),height=2.4
   const face=path(ring.map(p=>at(p)))
   fill(face,tint(colour,seen.kind),colour.ink,2)
   paths.push([face,r])
   const unknown=['lost','receivers'].includes(seen.kind)
   if(unknown){
    g.save();g.clip(face);g.strokeStyle=colour===night?'#d98d74':'#cf6f51';g.lineWidth=1.6;g.globalAlpha=.55
    for(let x=-h;x<w+h;x+=11){g.beginPath();g.moveTo(x,h);g.lineTo(x+h,0);g.stroke()}
    g.restore()
   }
   // Short returns in the front of the outline would hide the room.
   for(const {a,b,facing,long,depth} of walls)if(facing<=0&&(long>1.2||depth<turn(r.mid)[1]))fill(path([at(a),at(b),at(b,height),at(a,height)]),colour.wall,colour.edge,1)
   // A table along the longest wall, chairs on both sides, one figure per simulated person.
   const long=ring.map((a,i)=>{const b=ring[(i+1)%ring.length];return {n:Math.hypot(b[0]-a[0],b[1]-a[1]),u:[b[0]-a[0],b[1]-a[1]]}}).sort((m,n)=>n.n-m.n)[0]
   const [ux,uy]=long.u.map(v=>v/long.n)
   const place=(u,t)=>[r.mid[0]+ux*u-uy*t,r.mid[1]+uy*u+ux*t]
   const box=(u,t,a,b)=>[place(u-a,t-b),place(u+a,t-b),place(u+a,t+b),place(u-a,t+b)]
   const half=clamp(Math.max(...ring.map(p=>Math.abs((p[0]-r.mid[0])*ux+(p[1]-r.mid[1])*uy)))*.5,1.3,2.5)
   const people=seen.people||0,n=Math.max(half>1.9?4:3,Math.ceil(people/2)),big=Math.max(1,18/scale)
   const things=[{y:turn(r.mid)[1],draw(){
    fill(path(box(0,0,half,.62).map(p=>at(p))),'#0b20301f')
    prism(box(0,0,half,.62),.6,.74,colour.wood,colour.woodSide)
    if(seen.kind==='mixed')phone()
   }}]
   for(let i=0;i<2*n;i++){
    const side=i%2?1:-1,u=(Math.floor(i/2)-(n-1)/2)*2*half/n,t=side*1.12,spot=place(u,t)
    things.push({y:turn(spot)[1],draw(){
     prism(box(u,t,.24,.24),.2,.44,colour.seat,colour.seatSide)
     if(i<people)figure(spot,big)
     else prism(box(u,t+side*.24,.24,.05),.44,.92,colour.seat,colour.seatSide)
    }})
   }
   things.sort((m,n)=>m.y-n.y).forEach(t=>t.draw())
   for(const {a,b,facing} of walls)if(facing>0)fill(path([at(a),at(b),at(b,.3),at(a,.3)]),colour.wall,colour.edge,1)
   g.strokeStyle=colour.ink;g.lineWidth=2;g.stroke(face)
   if(unknown){
    const [x,y]=at(r.mid,1)
    g.beginPath();g.arc(x,y,17,0,7);g.fillStyle='#fff';g.fill();g.strokeStyle='#b5482b';g.lineWidth=3;g.stroke()
    text('?',x,y+1,'#8f3216','800 23px system-ui')
   }
   const top=Math.min(...ring.map(p=>at(p,height)[1]))
   flags.push([r,[at(r.mid)[0],top],seen])
   function phone(){
    prism(box(0,0,.3*big,.17*big),.74,.8,'#1b2f3d','#1b2f3d')
    const [x,y]=at(r.mid,.9)
    g.strokeStyle=colour===night?'#ffd27a':'#a85a00';g.lineWidth=2.4;g.lineCap='round'
    for(const q of [9,16,23]){g.beginPath();g.arc(x,y-3,q,-2.5,-.64);g.stroke()}
   }
   function figure(spot,k){
    const [x,y]=at(spot,.44),wide=.5*k*scale,tall=.72*k*scale,head=.2*k*scale
    g.fillStyle=colour.person;g.strokeStyle=colour===night?'#10283a':'#fff';g.lineWidth=1.2
    g.beginPath();g.roundRect(x-wide/2,y-tall,wide,tall,wide*.42);g.fill();g.stroke()
    g.beginPath();g.arc(x,y-tall-head*.72,head,0,7);g.fill();g.stroke()
   }
  }
  function text(value,x,y,color,font){g.fillStyle=color;g.font=font;g.textAlign='center';g.textBaseline='middle';g.fillText(value,x,y)}
  const menu=(canvas.parentElement.querySelector('select')?.offsetWidth||0)+14
  g.font='700 13px system-ui'
  const pills=flags.sort((a,b)=>(a[0].id===selected.id)-(b[0].id===selected.id)).map(([r,[x,y],seen])=>{
   const label='R'+r.id+(r.id===selected.id?' · '+seen.label:''),wide=g.measureText(label).width+20
   // The room menu covers the upper right corner. A label that does not fit beside it goes below.
   const from=left+wide/2+8,above=clamp(y-(near?20:26),20,h-20),py=above<63&&from>w-menu-wide/2?63:above
   return {label,wide,x,y,py,px:clamp(x,from,(py<63?w-menu:w-8)-wide/2)}
  })
  // No half-covered names: the room menu sits above, the view buttons below, and a label may be in between.
  for(const [r,[x,y]] of names)if(x>left+20&&x<w-20&&y>12&&y<h-66&&(y>66||x<w-menu-20)&&!pills.some(p=>Math.abs(p.px-x)<p.wide/2+18&&Math.abs(p.py-y)<22))text('R'+r.id,x,y,colour.ink,'650 13px system-ui')
  for(const {label,wide,x,y,px,py} of pills){
   g.strokeStyle=colour.pill;g.lineWidth=1.8;g.beginPath();g.moveTo(px,py);g.lineTo(x,y);g.stroke()
   if(!near){g.beginPath();g.arc(x,y,4,0,7);g.fillStyle=colour.pill;g.fill()}
   g.beginPath();g.roundRect(px-wide/2,py-13,wide,26,8);g.fillStyle=colour.pill;g.fill()
   text(label,px,py+.5,colour.pillInk,'700 13px system-ui')
  }
 }
 new ResizeObserver(draw).observe(canvas)
 new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
 return {draw,
  room(r){if(r!==selected||!near)camera.reset();selected=r;level=r.f;near=true;draw()},
  floor(f){camera.reset();level=f;near=false;draw()},
  get level(){return level},get near(){return near}}
}
