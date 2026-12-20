function createCampus(){
 const inventory=[],agenda=[]
 for(const [tower,height] of Object.entries({A:20,B:32,C:48})){
  for(let floor=1;floor<=height;floor++){
   rooms.forEach((template,j)=>{
    const index=inventory.length
    const id=tower+'-'+String(floor).padStart(2,'0')+'0'+(j+1)
    inventory.push({...template,id,index,tower,floor})
    // One deterministic 30-minute booking per 90-minute block.
    agenda.push(Array.from({length:6},(_,k)=>{
     const start=540+90*k+30*((index+floor+k)%3)
     return {room:index,start,end:start+30,status:'예약',mine:false}
    }))
   })
  }
 }
 const mine=[],events=[]
 function context(i){
  return {inventory,now:540,closed:0,events,bookings:agenda[i].concat(mine)}
 }
 function reason(i,q){
  return availability(context(i),i,q.start,q.duration,q.n,q.gear)
 }
 function search(q){
  const term=q.text.trim().toUpperCase().replaceAll('-','')
  return inventory.filter(r=>(!q.tower||r.tower===q.tower)&&(!q.floor||r.floor===q.floor)
   &&(r.id.replace('-','')+r.name).includes(term)&&r.size>=q.n&&r.gear.includes(q.gear))
   .map(room=>({room,error:reason(room.index,q)}))
   .sort((a,b)=>Number(!!a.error)-Number(!!b.error)||a.room.size-b.room.size||a.room.index-b.room.index)
 }
 function next(i,q){
  for(let t=q.start+15;t+q.duration<=1080;t+=15){
   if(!reason(i,{...q,start:t}))return t
  }
 }
 const completed=new Set()
 function submit(i,q,key){
  if(completed.has(key))return '이미 처리한 요청입니다.'
  const s=context(i)
  const count=s.bookings.length
  const message=reserve(s,i,q.start,q.duration,q.n,q.gear)
  if(s.bookings.length>count){
   completed.add(key)
   mine.push(s.bookings.at(-1))
  }
  return message
 }
 return {inventory,agenda,mine,search,reason,next,submit}
}
