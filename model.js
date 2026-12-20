const policies=['예약 유지','시간 기준','장애 시 보류']
function simulate(grace,late,fault){
 const inputs=[
 ['A','노쇼',null,false,4],['B','지연',late,false,6],
 ['C','정시',0,fault,3],['D','노쇼',null,fault,5],
 ['E','지연',7,false,2],['F','정시',0,false,1]]
 return policies.map((name,i)=>{
  const rows=inputs.map(([room,type,arrival,offline,people])=>{
   const empty=arrival===null||arrival>grace
   const release=i===1?(offline||empty):i===2&&!offline&&empty
   const error=release&&arrival!==null
   return {room,type,arrival,offline,people,error,release,
    minutes:release&&!error?60-grace:0,moved:error?people:0}
  })
  const sum=k=>rows.reduce((s,r)=>s+Number(r[k]),0)
  return {name,rows,minutes:sum('minutes'),errors:sum('error'),moved:sum('moved')}
 })
}
if(typeof module!=='undefined')module.exports=simulate
