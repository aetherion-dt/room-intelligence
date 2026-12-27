'use strict'
// Format only trusted, generated aggregates. The original sensor files stay outside the browser.
function fieldPanel(id='fieldStudy'){
 const root=document.getElementById(id)
 const locale=(new URLSearchParams(location.search).get('lang')||document.documentElement.lang).split('-')[0]
 const t=(ko,en,ja)=>({ko,en,ja})[locale]||en
 const num=x=>x.toLocaleString(locale)
 const pct=x=>x==null?'—':(x*100).toFixed(1)+'%'
 const stat=(k,v)=>`<div class="datum">${k}<strong>${v}</strong></div>`
 const bar=(name,n,max,label,cls='')=>`<div class="metricLine ${cls}"><span>${name}</span><progress aria-hidden="true" value="${n??0}" max="${max||1}"></progress><b>${label}</b></div>`
 const place=t('올보르','Aalborg','オールボー')
 const sites=[['Aalborg',place+t(' · 6개 실',' · 6 rooms',' · 6室')],...[...'ABCDEF'].map(k=>[k,place+' · '+k]),['Belgium',t('벨기에 · 1실','Belgium · 1 room','ベルギー · 1室')]]
 const details=t('자료와 평가 범위','Data and scope','データと評価範囲')
 function source(be){
  const data=be?'L. Candanedo · <a href="https://doi.org/10.24432/C5X01N">UCI Occupancy Detection</a>':'S. P. Melgaard et al. · <a href="https://doi.org/10.5281/zenodo.10673763">Aalborg University</a>'
  return `<p>${be?'2015-02-11 – 02-18':'2023-10-01 – 12-31'} · ${t('평일','Weekdays','平日')} 08:00–18:00 · ${be?1:5}${t('분 간격',' min bins','分間隔')}</p><p>${data} · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · ${t('원본에서 재집계','Recomputed aggregates','再集計')}</p>`
 }
 function mount(title,help,controls,render){
  root.translate=false
  root.innerHTML=`<span class="eyebrow">${t('공개 실측 기록','Public measurements','公開実測データ')}</span><h2>${title}</h2><p>${help}</p><div class="filters">${controls.map(([name,list,value])=>`<label>${name}<select>${list.map(([k,v])=>`<option value="${k}" ${k===value?'selected':''}>${v}</option>`).join('')}</select></label>`).join('')}</div><div class="result" aria-live="polite" aria-atomic="true"></div><details><summary>${details}</summary><div class="note"></div></details>`
  const inputs=[...root.querySelectorAll('select')]
  function refresh(){
   const {body,note}=render(...inputs.map(e=>e.value))
   root.querySelector('.result').innerHTML=body
   root.querySelector('.note').innerHTML=note
  }
  inputs.forEach(e=>e.addEventListener('change',refresh))
  refresh()
 }
 return {t,num,pct,stat,bar,sites,source,mount}
}
