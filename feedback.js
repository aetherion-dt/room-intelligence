'use strict'
// Local, opt-in interface sounds. A short filtered noise burst per action.
;(()=>{
 const locale=(new URLSearchParams(location.search).get('lang')||document.documentElement.lang).split('-')[0]
 const t=(ko,en,ja)=>({ko,en,ja})[locale]||en
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const pulses=new WeakMap()
 function flash(node){
  if(!node||reduced.matches||!node.animate)return
  const old=pulses.get(node)
  old?.cancel()
  pulses.set(node,node.animate([{opacity:.72,transform:'translateY(2px)'},{opacity:1,transform:'translateY(0)'}],{duration:190,easing:'ease-out'}))
 }
 document.addEventListener('change',event=>{
  const panel=event.target.closest('#bookingAudit,#fieldStudy,#meteredStudy,#longMeetings,#lightPolicy')
  if(panel&&event.target.matches('select')){
   const result=panel.querySelector('.presenceRead,.wheel,.lightStage,.stats')
   flash(event.target.closest('.delayRow')?panel.querySelector('.vacancy'):result)
  }
 })
 const Context=window.AudioContext||window.webkitAudioContext
 if(!Context)return
 let audio,enabled=false,buffer,last=-1
 const toggles=[]
 function tap(done=false){
  if(!enabled||document.hidden||audio.state!=='running')return
  const now=audio.currentTime
  if(now-last<.055)return
  last=now
  const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
  source.buffer=buffer
  filter.type='bandpass'
  filter.frequency.value=done?1200:880
  filter.Q.value=.9
  gain.gain.setValueAtTime(0,now)
  gain.gain.linearRampToValueAtTime(.092,now+.003)
  gain.gain.exponentialRampToValueAtTime(.0001,now+(done ? .128 : .056))
  source.connect(filter).connect(gain).connect(audio.destination)
  source.start(now)
  source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect()}
 }
 function sync(){
  for(const button of toggles){
   button.setAttribute('aria-pressed',String(enabled))
   button.textContent=enabled?t('효과음 켬','Sound on','効果音オン'):t('효과음 끔','Sound off','効果音オフ')
  }
 }
 async function change(){
  try{
   if(enabled){enabled=false;sync();await audio.suspend();return}
   if(!audio){
    audio=new Context()
    buffer=audio.createBuffer(1,Math.ceil(.14*audio.sampleRate),audio.sampleRate)
    const data=buffer.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   }
   enabled=true
   await audio.resume()
   if(enabled)tap()
   sync()
  }catch{
   enabled=false
   for(const button of toggles){
    button.textContent=t('소리 사용 불가','Audio unavailable','音声利用不可')
    button.disabled=true
    button.setAttribute('aria-pressed','false')
   }
  }
 }
 for(const container of document.querySelectorAll('#fieldStudy>.eyebrow,#bookingAudit>.eyebrow,#meteredStudy>.eyebrow,#lightPolicy>.eyebrow,#longMeetings>.eyebrow,#policyView .pvHead,#roomClock,#desk .timeline')){
  const b=document.createElement('button')
  b.type='button'
  b.translate=false
  b.className='soundCue'
  b.addEventListener('click',change)
  container.append(b)
  toggles.push(b)
 }
 sync()
 document.addEventListener('click',e=>{
  if(e.target.closest('.soundCue'))return
  if(e.target.closest('button,[data-arc]'))tap()
 },true)
 document.addEventListener('change',e=>{if(e.target.matches('select,input[type=radio],input[type=checkbox]'))tap()})
 document.addEventListener('replayend',()=>tap(true))
})()
