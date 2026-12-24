'use strict'
// One recorded hour with an assumed delay: when each reading arrives, what the hour's decision used, what it missed.
;(()=>{
 const seek=el('seek'),box=el('arrivals')
 if(!window.taltechWeek||typeof archivedCO2==='undefined'||el('reader').hidden)return
 const week=window.taltechWeek,values=h=>archivedCO2.slice(h*4,h*4+4).map(p=>p[1])
 const clock=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
 const plain=v=>v.toFixed(0)
 let late=0,need=2
 const names=new Map(DELAYS.map(d=>[d,d===0?tr('제때','On time','定刻'):d===null?tr('안 옴','Never','未着'):tr(d+'분 늦게',d+' min late',d+'分 遅れ')]))
 function options(host,list,label,pick){
  host.setAttribute('aria-label',label)
  for(const [value,name] of list){
   const b=document.createElement('button')
   b.type='button';b.textContent=name;b.dataset.value=String(value)
   b.onclick=()=>pick(value)
   host.append(b)
  }
 }
 options(el('delays'),names,tr('값이 늦는 정도','How late the readings are','値の遅れ'),v=>{late=v;show()})
 options(el('needs'),[[2,tr('2건이면 판단','Decide on 2','2件で判断')],[3,tr('3건은 있어야 판단','Wait for 3','3件そろえば判断')]],tr('판단에 필요한 값의 수','Readings needed','判断に必要な件数'),v=>{need=v;show()})
 const press=(host,value)=>{for(const b of host.children)b.setAttribute('aria-pressed',String(b.dataset.value===String(value)))}

 const bars=document.querySelector('#day24 .bars')
 const peak=Math.max(...archivedCO2.map(p=>p[1]))
 for(let h=0;h<24;h++){
  const bar=document.createElement('span'),mean=values(h).reduce((a,b)=>a+b,0)/4
  bar.innerHTML='<i></i>'
  bar.firstChild.style.setProperty('--full',mean/peak)
  bars.append(bar)
 }
 bars.style.setProperty('--limit',LIMIT/peak)
 document.querySelector('.hourTicks').innerHTML=Array.from({length:24},(_,h)=>`<span>${h%6===0||h===23?String(h).padStart(2,'0'):''}</span>`).join('')
 el('barKey').textContent=tr(`점선 ${LIMIT} ppm`,`Dashed line ${LIMIT} ppm`,`点線 ${LIMIT} ppm`)
 seek.setAttribute('aria-label',tr('시간 고르기','Choose an hour','時間を選ぶ'))

 // Top row: when each value was measured. Bottom row: when it reaches the controller. The line is the decision.
 function picture(h,one){
  const W=box.clientWidth,H=160
  if(!W)return
  const pad=W<430?tr(34,54,34):64,x=m=>pad+14+m*(W-pad-34)/100,top=62,low=116,start=h*60
  // Four digits need about 34 pixels. On narrow screens every other value moves up.
  const tight=x(15)-x(0)<36
  const dot=(cx,cy,kind)=>`<circle class="${kind}" cx="${cx}" cy="${cy}" r="8"/>`
  const scale=[0,30,60,90].map(m=>`<path class="grid" d="M${x(m)} 30V${low+18}"/><text class="hourMark" x="${x(m)}" y="${low+36}">${clock(start+m)}</text>`).join('')
  const rows=values(h).map((v,i)=>{
   const m=i*15,arrives=late===null?null:m+late,used=arrives!==null&&arrives<60,a=x(m)
   return `<text x="${a}" y="${top-17-(tight&&i%2===0?14:0)}">${plain(v)}</text>`+
    (arrives===null?`<path class="lost" d="M${a} ${top+9}V${low-14}"/><path class="cross" d="M${a-6} ${low-6}l12 12m0-12l-12 12"/>`:
     `<path class="${used?'link':'lost'}" d="M${a} ${top+9}L${x(arrives)} ${low-9}"/>`+dot(x(arrives),low,used?'used':'unused'))+dot(a,top,'measured')
  }).join('')
  box.innerHTML=`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><rect class="tooLate" x="${x(60)}" y="22" width="${W-x(60)}" height="${low-4}"/>${scale}`+
   `<path class="deadline" d="M${x(60)} 22V${low+18}"/><text class="cut" x="${x(60)}" y="14">${tr('판단','Decision','判断')} ${clock(start+60)}</text>`+
   `<text class="name" x="0" y="${top+5}">${tr('측정','Taken','測定')}</text><text class="name" x="0" y="${low+5}">${tr('도착','Arrived','到着')}</text>${rows}</svg>`
  box.setAttribute('aria-label',tr(`${clock(start+60)} 판단까지 4건 중 ${one.used.length}건 도착`,`${one.used.length} of 4 readings arrive before the ${clock(start+60)} decision`,`${clock(start+60)}の判断までに4件中${one.used.length}件が到着`))
 }
 function words(h,one){
  const at=clock(h*60+60),n=one.used.length,all=plain(one.whole),seen=one.seen===null?'':plain(one.seen)
  if(one.outcome==='held')return [tr('판단하지 않습니다','No decision','判断しません'),
   n?tr(`${at}까지 ${n}건만 와서 ${need}건 기준에 못 미칩니다. 모르는 시간으로 남기고 환기는 직전 상태를 유지합니다.`,`Only ${n} of the ${need} readings needed arrived by ${at}. The hour stays unknown and the ventilation keeps its last state.`,`${at}までに${n}件しか届かず、必要な${need}件に足りません。不明な時間として残し、換気は直前の状態を保ちます。`):
    tr(`${at}까지 한 건도 오지 않았습니다. 공기가 깨끗하다는 뜻이 아니라 모른다는 뜻입니다.`,`Nothing arrived by ${at}. That does not mean clean air. It means the air is unknown.`,`${at}までに1件も届いていません。空気がきれいという意味ではなく、分からないという意味です。`)]
  if(one.outcome==='changed'){
   // The first late value that would have corrected the decision.
   const list=values(h),fix=list.findIndex((v,i)=>i>=n&&(list.slice(0,i+1).reduce((a,b)=>a+b,0)/(i+1)>=LIMIT)===one.planned)
   const seconds=archivedCO2[h*4+Math.max(0,fix)][0].slice(17),time=fix<0?'':clock(h*60+fix*15+late)+':'+seconds,after=fix<0?'':plain(list.slice(0,fix+1).reduce((a,b)=>a+b,0)/(fix+1))
   return [tr('판단이 바뀝니다','The decision changes','判断が変わります'),
    (one.planned?tr(`${at}까지 온 ${n}건만 보면 평균 ${seen} ppm이라 환기를 그대로 둡니다. 4건이 모두 왔다면 ${all} ppm이라 환기를 강화할 시간이었습니다.`,`The ${n} readings that made it by ${at} average ${seen} ppm, so ventilation stays as it is. All 4 average ${all} ppm and would have called for more.`,`${at}までに届いた${n}件の平均は${seen} ppmなので、換気はそのままです。4件そろえば${all} ppmで、換気を強める時間でした。`):
     tr(`${at}까지 온 ${n}건만 보면 평균 ${seen} ppm이라 환기를 강화합니다. 4건이 모두 왔다면 ${all} ppm이라 그대로 둘 시간이었습니다.`,`The ${n} readings that made it by ${at} average ${seen} ppm, so ventilation goes up. All 4 average ${all} ppm and would have left it alone.`,`${at}までに届いた${n}件の平均は${seen} ppmなので、換気を強めます。4件そろえば${all} ppmで、そのままでよい時間でした。`))+
     (fix<0?'':tr(' ',' ','')+tr(`바로 뒤 ${time}에 온 값까지 보면 ${after} ppm입니다.`,`With the value that came right after, at ${time}, it is ${after} ppm.`,`直後の${time}に届いた値まで見れば${after} ppmです。`))]
  }
  return [late?tr('늦어도 판단은 같습니다','Late, but the same decision','遅れても判断は同じです'):one.boost?tr('환기를 강화합니다','More ventilation','換気を強めます'):tr('환기는 평소대로 둡니다','Ventilation stays as it is','換気は通常どおりです'),
   late?tr(`${at}까지 온 ${n}건의 평균은 ${seen} ppm, 4건 전체는 ${all} ppm입니다. 둘 다 기준 ${LIMIT} ppm${one.boost?' 이상':' 미만'}입니다.`,`The ${n} readings by ${at} average ${seen} ppm, all 4 average ${all} ppm. Both are ${one.boost?'at or above':'below'} the ${LIMIT} ppm limit.`,`${at}までの${n}件の平均は${seen} ppm、4件全体では${all} ppmです。どちらも基準の${LIMIT} ppm${one.boost?'以上':'未満'}です。`):
    tr(`${at}까지 4건이 모두 왔습니다. 평균 ${all} ppm으로 기준 ${LIMIT} ppm${one.boost?' 이상':' 미만'}입니다.`,`All 4 readings are in by ${at}. They average ${all} ppm, ${one.boost?'at or above':'below'} the ${LIMIT} ppm limit.`,`${at}までに4件すべて届きました。平均は${all} ppmで、基準の${LIMIT} ppm${one.boost?'以上':'未満'}です。`)]
 }
 const set=(node,text)=>{if(node.textContent!==text)node.textContent=text}
 function show(){
  const h=+seek.value,one=lateCase(values(h),late,need),[title,text]=words(h,one)
  press(el('delays'),late);press(el('needs'),need)
  el('late').dataset.outcome=one.outcome
  set(el('lateTitle'),title);set(el('lateText'),text)
  picture(h,one)
  const span=`${clock(h*60)}–${String(h).padStart(2,'0')}:59`
  set(el('hourTitle'),span)
  set(el('hourMean'),tr('평균 ','Mean ','平均 ')+plain(one.whole)+' ppm')
  seek.setAttribute('aria-valuetext',`${span} · ${plain(one.whole)} ppm`)
  ;[...bars.children].forEach((bar,i)=>{
   bar.toggleAttribute('data-now',i===h)
   bar.dataset.outcome=lateCase(values(i),late,need).outcome
  })
  const total=lateWeek(week,late,need),other=lateWeek(week,late,5-need)
  set(el('weekTitle'),late===0?tr(`기록된 7일 ${total.hours}시간이 모두 제때 왔다면`,`If all ${total.hours} hours of the 7 recorded days were on time`,`記録のある7日間${total.hours}時間がすべて定刻なら`):
   late===null?tr(`기록된 7일 ${total.hours}시간이 모두 안 왔다면`,`If all ${total.hours} hours of the 7 recorded days were missing`,`記録のある7日間${total.hours}時間がすべて届かないなら`):
   tr(`기록된 7일 ${total.hours}시간이 모두 ${late}분씩 늦었다면`,`If all ${total.hours} hours of the 7 recorded days were ${late} min late`,`記録のある7日間${total.hours}時間がすべて${late}分遅れたら`))
  const cells=[['same',tr('판단 그대로','Same decision','判断は同じ')],['changed',tr('판단 바뀜','Changed','判断が変わる')],['held',tr('판단 못 함','No decision','判断できない')]]
  const host=el('weekCount')
  if(!host.children.length)host.innerHTML=cells.map(([k,name])=>`<div data-kind="${k}"><dt>${name}</dt><dd></dd></div>`).join('')
  cells.forEach(([k],i)=>set(host.children[i].lastChild,tr(total[k]+'시간',total[k]+' h',total[k]+'時間')))
  const where=total.list.map(x=>tr(`${+x.day.slice(5,7)}월 ${+x.day.slice(8)}일 ${String(x.hour).padStart(2,'0')}시`,`${+x.day.slice(8)} March, ${clock(x.hour*60)}`,`${+x.day.slice(5,7)}月${+x.day.slice(8)}日${x.hour}時`)).join(', ')
  const alike=other.changed===total.changed&&other.held===total.held
  const alternative=alike?tr(`${5-need}건을 기준으로 해도 결과가 같습니다.`,`Needing ${5-need} readings gives the same result.`,`${5-need}件を条件にしても結果は同じです。`):
   tr(`${5-need}건을 기준으로 하면 바뀌는 시간은 ${other.changed}시간, 판단하지 못하는 시간은 ${other.held}시간입니다.`,`Needing ${5-need} readings: ${other.changed} h changed, ${other.held} h without a decision.`,`${5-need}件を条件にすると、変わるのは${other.changed}時間、判断できないのは${other.held}時間です。`)
  set(el('weekText'),(where?tr(`바뀐 시간은 ${where}뿐입니다. `,`The only change is ${where}. `,`変わるのは${where}だけです。`):'')+alternative)
 }
 window.showHour=show
 new ResizeObserver(()=>{const h=+seek.value;picture(h,lateCase(values(h),late,need))}).observe(box)
 show()
})()
