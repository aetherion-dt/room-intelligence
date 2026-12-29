'use strict'

// Z-up orbit camera. The lens depends on viewport size only. Rotation never
// refits the scene. Projection, picking and pan use the same camera basis.
function createOrbit(surface,home,update,tap){
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
 const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0)
 const rad=Math.PI/180
 const state={}
 const pointers=new Map()
 let drag,frame,glide,skipClick=false
 let enabled=true
 const ac=new AbortController()
 function on(node,event,listener,options={}){
  node.addEventListener(event,e=>{if(enabled)listener(e)},{...options,signal:ac.signal})
 }
 function refresh(){
  if(!frame)frame=requestAnimationFrame(()=>{frame=null;update()})
 }
 function stopFocus(){
  if(glide)cancelAnimationFrame(glide)
  glide=0
 }
 // Fly to a world-space point while preserving the viewing angles. Interrupt
 // on any manual input. Embedded demos retain the original zoom bounds.
 const near=home.distance*(home.minZoomFactor??.42)
 function focus(x,y,factor){
  if(home.screen)return
  stopFocus()
  const from=state.target.slice(),before=state.distance
  const after=clamp(home.distance*factor,near,home.distance*1.9)
  const start=performance.now(),instant=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  function tick(now){
   const f=instant?1:clamp((now-start)/460,0,1)
   const u=f*f*(3-2*f)
   center(from[0]+u*(x-from[0]),from[1]+u*(y-from[1]))
   state.distance=before+(after-before)*u
   refresh()
   glide=f<1?requestAnimationFrame(tick):0
  }
  tick(start)
 }
 function reset(){
  stopFocus()
  Object.assign(state,home,{target:home.target.slice(),dx:0,dy:0})
  refresh()
 }
 function view(){
  const w=surface.clientWidth,h=surface.clientHeight
  const {yaw,pitch,target,distance,perspective}=state
  const c=Math.cos(rad*yaw),s=Math.sin(rad*yaw)
  const r=Math.sin(rad*pitch),q=Math.cos(rad*pitch)
  const right=[c,s,0],up=[-s*r,c*r,q],forward=[-s*q,c*q,-r]
  const lens=home.distance*Math.min((w-12)/home.span[0],(h-14)/home.span[1])
  const project=p=>{
   const local=p.map((x,i)=>x-target[i])
   const d=distance+dot(local,forward)
   const k=lens/(perspective?Math.max(.1,d):distance)
   return [w/2+k*dot(local,right),h/2-k*dot(local,up),d]
  }
  // Intersect a screen ray with a horizontal plane in world units.
  const hit=(x,y,z=0)=>{
   const v=right.map((a,i)=>(a*(x-w/2)+up[i]*(h/2-y))/lens)
   const origin=target.map((a,i)=>a+distance*((perspective?0:v[i])-forward[i]))
   const dir=forward.map((a,i)=>a+(perspective?v[i]:0))
   if(dir[2]>=-1e-5)return null
   const t=(z-origin[2])/dir[2]
   return t<0?null:origin.map((a,i)=>a+t*dir[i])
  }
  return {w,h,yaw,pitch,project,hit,right,up,forward,lens,distance,perspective,target}
 }
 function center(x,y){
  const [cx,cy]=home.target
  const f=Math.min(1,home.panLimit/(Math.hypot(x-cx,y-cy)||1))
  state.target[0]=cx+(x-cx)*f
  state.target[1]=cy+(y-cy)*f
 }
 function zoom(factor,x,y){
  stopFocus()
  const {distance,target}=state
  const next=clamp(distance*factor,near,home.distance*1.9)
  if(home.screen&&x!=null){
   const ratio=distance/next
   translate((1-ratio)*(x-surface.clientWidth/2-state.dx),(1-ratio)*(y-surface.clientHeight/2-state.dy))
  }else if(x!=null){
   const p=view().hit(x,y,target[2]),k=1-next/distance
   if(p)center(target[0]+(p[0]-target[0])*k,target[1]+(p[1]-target[1])*k)
  }
  state.distance=next
  refresh()
 }
 function translate(dx,dy){
  state.dx=clamp(state.dx+dx,-surface.clientWidth*.75,surface.clientWidth*.75)
  state.dy=clamp(state.dy+dy,-surface.clientHeight*.75,surface.clientHeight*.75)
 }
 function pan(x,y,dx,dy){
  stopFocus()
  if(home.screen){translate(dx,dy);refresh();return}
  const {hit,target}=view(),z=target[2]
  const a=hit(x,y,z),b=hit(x+dx,y+dy,z)
  if(a&&b)center(target[0]+a[0]-b[0],target[1]+a[1]-b[1])
  refresh()
 }
 function turn(dx,dy){
  stopFocus()
  state.yaw=(state.yaw-dx)%360
  state.pitch=clamp(state.pitch+dy,home.minPitch??Math.min(24,home.pitch),home.maxPitch??88)
  refresh()
 }
 function point(e){
  const rect=surface.getBoundingClientRect()
  return [e.clientX-rect.left,e.clientY-rect.top]
 }
 function pair(){
  const [[x,y],[u,v]]=pointers.values()
  return [(x+u)/2,(y+v)/2,Math.hypot(x-u,y-v)]
 }
 on(surface,'contextmenu',e=>e.preventDefault())
 // Embedded views allow vertical page scrolling. A fullTouch surface uses touch-action: none for both axes.
 on(surface,'touchmove',e=>{if(e.touches.length>1&&e.cancelable)e.preventDefault()},{passive:false})
 on(surface,'pointerdown',e=>{
  stopFocus()
  if(e.button>2||pointers.size>=2)return
  skipClick=false
  const p=point(e)
  pointers.set(e.pointerId,p)
  const tag=e.target.closest('button')
  if(!tag||e.button!==0)surface.setPointerCapture(e.pointerId)
  else tag.setPointerCapture(e.pointerId)
  drag={start:p,pan:e.shiftKey||e.button!==0,moved:pointers.size>1,tag,wait:e.pointerType==='touch'}
  surface.dataset.drag=drag.pan?'pan':'orbit'
 })
 on(surface,'pointermove',e=>{
  const old=pointers.get(e.pointerId)
  if(!old||!drag)return
  const p=point(e)
  if(pointers.size===2){
   const [x,y,d]=pair()
   pointers.set(e.pointerId,p)
   const [u,v,k]=pair()
   pan(x,y,u-x,v-y)
   if(d>2&&k>2)zoom(d/k,u,v)
   return
  }
  if(!drag.moved&&Math.hypot(p[0]-drag.start[0],p[1]-drag.start[1])<3)return
  // Until the finger goes sideways it may be scrolling past, so the view stays as it is.
  if(!home.fullTouch&&drag.wait&&Math.abs(p[0]-drag.start[0])<=Math.abs(p[1]-drag.start[1]))return
  drag.wait=false
  drag.moved=true
  const dx=p[0]-old[0],dy=p[1]-old[1]
  pointers.set(e.pointerId,p)
  if(drag.pan)pan(old[0],old[1],dx,dy)
  else{
   const speed=145/Math.max(300,surface.clientWidth)
   turn(dx*speed,dy*speed)
  }
 })
 function end(e){
  if(!pointers.delete(e.pointerId)||!drag)return
  skipClick=drag.moved||drag.pan
  if(pointers.size){drag.moved=true;return}
  if(e.type==='pointerup'&&!skipClick&&!drag.tag&&tap)tap(view().hit(...point(e)),point(e))
  drag=null
  delete surface.dataset.drag
 }
 for(const key of ['pointerup','pointercancel','lostpointercapture'])on(surface,key,end)
 on(surface,'click',e=>{
  if(e.detail&&skipClick){e.preventDefault();e.stopImmediatePropagation()}
  skipClick=false
 },{capture:true})
 on(surface,'wheel',e=>{
  if(!e.deltaY)return
  e.preventDefault()
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?300:1)
  zoom(Math.exp(clamp(delta*(e.ctrlKey ? .008 : .0015),-.35,.35)),...point(e))
 },{passive:false})
 on(surface,'keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,select'))return
  const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}
  if(Object.hasOwn(dirs,e.key)){
   const [x,y]=dirs[e.key]
   if(e.shiftKey)pan(surface.clientWidth/2,surface.clientHeight/2,x*18,y*18)
   else turn(x*5,y*5)
  }else if(e.key==='Home'){reset();home.onReset?.()}
  else if(e.key==='+'||e.key==='=')zoom(.85)
  else if(e.key==='-')zoom(1/.85)
  else return
  e.preventDefault()
 })
 reset()
 return {view,reset,zoom,turn,focus,
  screenView:()=>({azimuth:(home.yaw-state.yaw)*rad,elevation:(state.pitch-home.pitch)*rad,
   scale:home.distance/state.distance,dx:state.dx,dy:state.dy}),
  enable(on){enabled=on;if(!on){pointers.clear();drag=null;delete surface.dataset.drag;skipClick=false}},
  projection(value){state.perspective=value;refresh()},
  dispose(){stopFocus();ac.abort();cancelAnimationFrame(frame);pointers.clear()}}
}

// Common controls for projected canvases and depth-tested scenes.
function orbitBar(canvas,options,controls){
 const lang=(options.lang||document.documentElement.lang||navigator.language).slice(0,2)
 const tr=(en,ko,ja)=>lang==='ko'?ko:lang==='ja'?ja:en
 const bar=document.createElement('div')
 bar.className='orbitBar'
 bar.translate=false
 bar.setAttribute('role','group')
 bar.setAttribute('aria-label',tr('Camera controls','시점 조작','視点操作'))
 const hint=document.createElement('span'),keys=document.createElement('div')
 hint.className='orbitHint';keys.className='orbitKeys'
 for(const [type,title] of [
  ['pointerText',tr('Drag to orbit · Right-drag to pan · Scroll to zoom','드래그로 회전 · 오른쪽 드래그로 이동 · 휠로 확대·축소','ドラッグで回転・右ドラッグで移動・ホイールで拡大縮小')],
  ['touchText',tr('Swipe sideways to orbit · Two fingers to pan or pinch','옆으로 밀어 회전 · 두 손가락으로 이동·확대','横にスワイプで回転・2本指で移動と拡大縮小')]
 ]){
  const text=document.createElement('span')
  text.className=type;text.textContent=title;hint.append(text)
 }
 bar.append(hint,keys)
 function button(key,title,caption,run){
  const b=document.createElement('button')
  b.type='button';b.dataset.orbit=key
  b.title=title;b.setAttribute('aria-label',title)
  b.textContent=caption
  b.addEventListener('click',e=>{e.stopPropagation();run()})
  keys.append(b)
  return b
 }
 if(controls.projection){
  const select=document.createElement('select')
  select.dataset.orbit='projection'
  select.setAttribute('aria-label',tr('Projection','투영 방식','投影方式'))
  select.add(new Option(tr('Perspective','원근 투영','透視投影'),'perspective'))
  select.add(new Option(tr('Orthographic','직교 투영','平行投影'),'orthographic'))
  select.onchange=()=>controls.projection(select.value==='perspective')
  keys.append(select)
 }
 button('turn',tr('Rotate 30°','30도 회전','30度回転'),'↻',()=>controls.turn(-30,0))
 button('out',tr('Zoom out','축소','縮小'),'−',()=>controls.zoom(1/.83))
 button('in',tr('Zoom in','확대','拡大'),'+',()=>controls.zoom(.83))
 if(controls.labels){
  const b=button('marks',tr('Labels','이름표','ラベル'),'',
   ()=>b.setAttribute('aria-pressed',String(controls.labels())))
  b.setAttribute('aria-pressed','true')
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.4"/></svg>'
 }
 button('home',tr('Reset view','기본 시점으로 돌아가기','初期視点に戻す'),tr('Reset','기본 시점','初期視点'),()=>{controls.reset();options.onReset?.()})
 if(options.container)options.container.append(bar)
 else (options.after||canvas).after(bar)
 return bar
}

function attachOrbit(canvas,options={}){
 if(canvas.tabIndex<0)canvas.tabIndex=0
 const home={distance:1,target:[0,0,0],yaw:0,pitch:options.pitch??50,minPitch:options.minPitch,maxPitch:options.maxPitch,span:[1,1],perspective:false,
  screen:true,onReset:options.onReset}
 const orbit=createOrbit(canvas,home,()=>options.onChange?.(orbit.screenView()),
  (_,point)=>options.onPick?.(...point))
 const bar=orbitBar(canvas,options,{turn:orbit.turn,zoom:orbit.zoom,reset:orbit.reset})
 const original=canvas.style.touchAction
 function enable(on){
  bar.hidden=!on
  orbit.enable(on)
  canvas.style.touchAction=on?'pan-y':original
  canvas.classList.toggle('orbitActive',on)
 }
 enable(true)
 return {read:orbit.screenView,reset:orbit.reset,rotate:rad=>orbit.turn(rad*180/Math.PI,0),
  zoom:orbit.zoom,enable,bar,destroy(){enable(false);orbit.dispose();bar.remove()}}
}
