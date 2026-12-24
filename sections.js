'use strict'
// Group the marked blocks of a long page into tabs. Without this script every block stays on the page.
;(()=>{
 const lang=(new URLSearchParams(location.search).get('lang')||document.documentElement.lang).slice(0,2)
 const label=node=>node.dataset[lang==='en'||lang==='ja'?lang:'ko']
 const sets=[]
 const recall=key=>{try{return sessionStorage.getItem(key)}catch{return null}}
 const store=(key,id)=>{try{sessionStorage.setItem(key,id)}catch{}}
 for(const root of document.querySelectorAll('[data-tabs]')){
  const panels=Array.from(root.children).filter(n=>n.dataset.ko)
  if(panels.length<2)continue
  const key='tab '+location.pathname+' '+root.dataset.tabs
  const bar=document.createElement('div')
  bar.className='tabBar'
  bar.translate=false
  bar.setAttribute('role','tablist')
  bar.setAttribute('aria-label',label(root))
  const tabs=panels.map((panel,i)=>{
   const b=document.createElement('button')
   b.type='button'
   b.id=panel.id+'Tab'
   b.textContent=label(panel)
   b.setAttribute('role','tab')
   b.setAttribute('aria-controls',panel.id)
   panel.setAttribute('role','tabpanel')
   panel.setAttribute('aria-labelledby',b.id)
   b.onclick=()=>choose(i)
   bar.append(b)
   return b
  })
  root.prepend(bar)
  function show(i){
   const y=scrollY
   root.style.minHeight=''
   panels.forEach((panel,j)=>{
    panel.hidden=j!==i
    tabs[j].setAttribute('aria-selected',String(j===i))
    tabs[j].tabIndex=j===i?0:-1
   })
   // Keep the tab row where it was when the next panel is too short to scroll that far.
   const short=y+innerHeight-document.documentElement.scrollHeight
   if(y&&short>0){
    root.style.minHeight=Math.ceil(root.offsetHeight+short)+'px'
    scrollTo({top:y,behavior:'instant'})
   }
   store(key,panels[i].id)
   panels[i].dispatchEvent(new Event('sectionshow',{bubbles:true}))
  }
  function choose(i){
   show(i)
   try{history.replaceState(history.state,'','#'+panels[i].id)}catch{}
  }
  bar.onkeydown=e=>{
   const at=tabs.indexOf(document.activeElement),last=tabs.length-1
   const next={ArrowRight:at===last?0:at+1,ArrowLeft:at?at-1:last,Home:0,End:last}[e.key]
   if(next===undefined||at<0)return
   e.preventDefault()
   choose(next)
   tabs[next].focus({preventScroll:true})
  }
  sets.push({bar,panels,show})
  show(Math.max(0,panels.findIndex(p=>p.id===recall(key))))
 }

 // Folds stay open or closed the way they were left.
 for(const fold of document.querySelectorAll('details.fold[id]')){
  const key='fold '+location.pathname+' '+fold.id,kept=recall(key)
  if(kept)fold.open=kept==='open'
  fold.addEventListener('toggle',()=>store(key,fold.open?'open':'closed'))
 }

 // Open whatever hides the node: its tab first, then every closed fold around it.
 function reveal(node){
  let anchor=null
  for(const {bar,panels,show} of sets){
   const i=panels.findIndex(p=>p.contains(node))
   if(i<0)continue
   if(panels[i].hidden)show(i)
   if(panels[i]===node)anchor=bar
  }
  for(let fold=node.closest('details');fold;fold=fold.parentElement.closest('details'))fold.open=true
  return anchor||node
 }
 window.openSection=(id,scroll=true)=>{
  const node=document.getElementById(id)
  if(!node)return false
  const anchor=reveal(node)
  // A tab bar that already shows on the first screen keeps the title above it.
  if(scroll&&anchor!==node&&anchor.getBoundingClientRect().top+scrollY<innerHeight/2)scrollTo({top:0})
  else if(scroll)anchor.scrollIntoView({block:'start'})
  return true
 }
 function followHash(){
  let id=''
  try{id=decodeURIComponent(location.hash.slice(1))}catch{}
  if(id)window.openSection(id)
 }
 addEventListener('hashchange',followHash)
 followHash()
 if(document.readyState!=='complete')addEventListener('load',followHash,{once:true})

 // A bar fixed to the bottom stands in for the main controls once those scroll away.
 for(const bar of document.querySelectorAll('[data-follow]')){
  const main=document.querySelector(bar.dataset.follow)
  if(!main)continue
  bar.classList.add('followBar')
  document.body.classList.add('hasFollowBar')
  bar.querySelector('[data-up]')?.addEventListener('click',()=>main.scrollIntoView({block:'center'}))
  new IntersectionObserver(([e])=>bar.classList.toggle('on',!e.isIntersecting&&e.boundingClientRect.top<0)).observe(main)
 }
})()
