'use strict'

// All dimensions, projected labels and hit tests use the same Z-up world.
function createSpatial(host,options){
 const el=(name,cls,parent)=>{
  const node=document.createElement(name)
  if(cls)node.className=cls
  if(parent)parent.append(node)
  return node
 }
 const root=el('div','spatialView')
 root.translate=false
 root.style.setProperty('--aspect',options.aspect||1.65)
 root.style.setProperty('--portrait',options.mobileAspect||1.22)
 const stage=el('div','spatialStage',root)
 stage.tabIndex=0
 stage.setAttribute('role','group')
 stage.setAttribute('aria-label',options.title)
 const cv=el('canvas','',stage),layer=el('div','spatialLabels',stage)
 cv.setAttribute('aria-hidden','true')
 const zoom=el('span','spatialMagnification',stage)
 const gl=cv.getContext('webgl',{alpha:true,antialias:true,depth:true})
 if(!gl||!window.createOrbit)return null
 const program=gl.createProgram()
 for(const [type,src] of [
  [gl.VERTEX_SHADER,`attribute vec3 vertex,tint;
   uniform vec3 right,up,forward,center;
   uniform vec2 scale;
   uniform float distanceToTarget,ortho,f;
   varying vec3 color;
   void main(){
    vec3 p=vertex-center;
    vec2 xy=vec2(dot(p,right),dot(p,up))*scale;
    float d=distanceToTarget+dot(p,forward);
    float n=distanceToTarget*.01;
    if(ortho>.5)gl_Position=vec4(xy/distanceToTarget,(2.*d-f-n)/(f-n),1.);
    else gl_Position=vec4(xy,((f+n)*d-2.*f*n)/(f-n),d);
    color=tint;
   }`],
  [gl.FRAGMENT_SHADER,`precision mediump float;
   varying vec3 color;
   void main(){gl_FragColor=vec4(color,1.);}`]
 ]){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,src)
  gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))return null
  gl.attachShader(program,shader)
  gl.deleteShader(shader)
 }
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null
 gl.useProgram(program)
 gl.enable(gl.DEPTH_TEST)
 gl.depthFunc(gl.LEQUAL)
 const uniforms={}
 for(const key of ['right','up','forward','center','scale','distanceToTarget','ortho','f'])
  uniforms[key]=gl.getUniformLocation(program,key)
 const buffer=gl.createBuffer()
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 for(const [key,offset] of [['vertex',0],['tint',12]]){
  const a=gl.getAttribLocation(program,key)
  gl.enableVertexAttribArray(a)
  gl.vertexAttribPointer(a,3,gl.FLOAT,false,24,offset)
 }
 let packed=new Float32Array(6144),count=0,click,disposed=false
 function face(a,b,c,d,color,shade=1){
  if(count+36>packed.length){
   const next=new Float32Array(2*packed.length);next.set(packed);packed=next
  }
  if(typeof color==='string')color=parseInt(color.slice(1),16)
  const r=(color>>16)*shade/255,g=(color>>8&255)*shade/255,blue=(color&255)*shade/255
  for(const p of [a,b,c,a,c,d]){
   packed[count++]=p[0];packed[count++]=p[1];packed[count++]=p[2]
   packed[count++]=r;packed[count++]=g;packed[count++]=blue
  }
 }
 function box(x,y,z,w,d,h,color){
  if(!w||!d||!h)return
  const u=x+w,v=y+d,t=z+h
  const A=[x,y,z],B=[u,y,z],C=[u,v,z],D=[x,v,z],E=[x,y,t],F=[u,y,t],G=[u,v,t],H=[x,v,t]
  face(A,B,F,E,color,.84);face(B,C,G,F,color,.68)
  face(C,D,H,G,color,.78);face(D,A,E,H,color,.92)
  face(E,F,G,H,color);face(A,B,C,D,color,.59)
 }
 function cylinder(x,y,z,r,h,color,n=12){
  const center=[x,y,z+h]
  let a=[x+r,y,z],b=[x+r,y,z+h]
  for(let i=1;i<=n;i++){
   const angle=2*Math.PI*i/n,u=x+Math.cos(angle)*r,v=y+Math.sin(angle)*r
   const c=[u,v,z],d=[u,v,z+h]
   face(a,c,d,b,color,.8+.13*Math.cos(angle+1.8))
   face(b,d,center,center,color)
   a=c;b=d
  }
 }
 const labels=new Map()
 function label(id,point,title,text,color=0x16796e,fn,selected=false){
  let item=labels.get(id)
  if(!item){
   const node=el(fn?'button':'span','',layer)
   node.dataset.scene=id
   item={node,top:el('strong','',node),bottom:el('small','',node)}
   if(fn){node.type='button';node.onclick=e=>{e.stopPropagation();item.fn?.()}}
   labels.set(id,item)
  }
  item.fn=fn;item.point=point;item.seen=true;item.selected=selected
  const css=typeof color==='string'?color:'#'+color.toString(16).padStart(6,'0')
  if(css!==item.color){item.node.style.setProperty('--c',css);item.color=css}
  if(item.top.textContent!==String(title))item.top.textContent=title
  if(item.bottom.textContent!==String(text||''))item.bottom.textContent=text||''
  if(fn)item.node.setAttribute('aria-pressed',selected)
 }
 function placeLabels({project,w,h}){
  const occupied=[]
  const fit=(v,min,max)=>Math.min(max,Math.max(min,v))
  const list=[...labels.values()].sort((a,b)=>Number(b.selected)-Number(a.selected))
  for(const item of list){
   const {node,point}=item
   const [x,y,z]=project(point)
   if(z<=0||x<0||x>w||y<0||y>h){node.style.visibility='hidden';continue}
   const a=node.offsetWidth/2,b=node.offsetHeight/2
   const xs=[fit(x,a+3,w-a-3)],ys=[fit(y,b+3,h-b-3)]
   for(const r of occupied){
    xs.push(r.x-r.a-a-5,r.x+r.a+a+5)
    ys.push(r.y-r.b-b-5,r.y+r.b+b+5)
   }
   let best,cost=Infinity
   for(const u of xs)for(const v of ys){
    if(u<a+2||v<b+2||u>w-a-2||v>h-b-2)continue
    const dist=(u-x)**2+(v-y)**2
    if(dist>=cost||occupied.some(r=>Math.abs(u-r.x)<a+r.a+4&&Math.abs(v-r.y)<b+r.b+4))continue
    best={x:u,y:v,a,b};cost=dist
   }
   node.style.visibility=best?'visible':'hidden'
   if(best){
    occupied.push(best)
    node.style.left=best.x+'px';node.style.top=best.y+'px'
   }
  }
 }
 function render(){
  if(disposed||gl.isContextLost())return
  const v=orbit.view(),{w,h}=v
  if(!w||!h)return
  const dpr=Math.min(2.5,devicePixelRatio||1)
  const pw=Math.round(w*dpr),ph=Math.round(h*dpr)
  if(cv.width!==pw||cv.height!==ph){cv.width=pw;cv.height=ph;gl.viewport(0,0,pw,ph)}
  const u=uniforms
  gl.uniform3fv(u.right,v.right);gl.uniform3fv(u.up,v.up)
  gl.uniform3fv(u.forward,v.forward);gl.uniform3fv(u.center,v.target)
  gl.uniform2f(u.scale,2*v.lens/w,2*v.lens/h)
  gl.uniform1f(u.distanceToTarget,v.distance)
  gl.uniform1f(u.ortho,v.perspective?0:1)
  gl.uniform1f(u.f,home.distance*5)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  if(count)gl.drawArrays(gl.TRIANGLES,0,count/6)
  const projection=v.perspective?'perspective':'orthographic'
  if(select.value!==projection)select.value=projection
  zoom.hidden=Math.abs(home.distance/v.distance-1)<.001
  zoom.textContent=Math.round(home.distance/v.distance*100)+'%'
  if(!layer.hidden)placeLabels(v)
 }
 const home={yaw:-12,pitch:42,distance:40,span:[24,18],panLimit:10,target:[0,0,0],perspective:true,...options}
 const orbit=createOrbit(stage,home,render,p=>{if(click&&p)click(p[0],p[1])})
 const bar=orbitBar(stage,options,{...orbit,labels(){layer.hidden=!layer.hidden;render();return !layer.hidden}})
 const select=bar.querySelector('select')
 host.append(root)
 const observer=new ResizeObserver(()=>render())
 observer.observe(stage)
 cv.addEventListener('webglcontextlost',()=>{root.hidden=true})
 const api={box,cylinder,face,label}
 return {
  draw(fn){
   if(disposed||gl.isContextLost())return
   count=0
   for(const item of labels.values())item.seen=false
   fn(api)
   for(const [id,item] of labels)if(!item.seen){item.node.remove();labels.delete(id)}
   gl.bufferData(gl.ARRAY_BUFFER,packed.subarray(0,count),gl.DYNAMIC_DRAW)
   render()
  },
  onPick(fn){click=fn},reset:orbit.reset,
  destroy(){disposed=true;observer.disconnect();orbit.dispose();gl.deleteBuffer(buffer);gl.deleteProgram(program);root.remove()}
 }
}
