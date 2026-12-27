'use strict'
const fs=require('node:fs')
const {periods,monthly}=JSON.parse(fs.readFileSync(process.argv[2],'utf8'))
const summary={}
for(const {name,results} of periods){
 if(name==='validation') continue
 const cases=summary[name]={}
 for(const {model,policy,wait,length,totals:t,examples} of results){
  const {observed,unlabelled,incomplete,sensorGaps,released,wrong,inside,later,minutes}=t
  const key=[model,policy,length,wait].join('/')
  const example=examples.inside||examples.later
  cases[key]=[observed,unlabelled,incomplete,sensorGaps,released,wrong,inside,later,minutes,
   example?[example.at,example.votes.map(v=>v??'?').join(''),example.labels.join('')]:null]
 }
}
console.log('// Simulated bookings on derived intervals from Melgaard et al. (10.5281/zenodo.10673763) and Candanedo (10.24432/C5X01N), CC BY 4.0 https://creativecommons.org/licenses/by/4.0/')
console.log('const fieldBookings='+JSON.stringify(summary))
const {selectWait}=require('./field-bookings')
const dev=periods.find(p=>p.name==='validation')
console.log('const reviewWait='+JSON.stringify(Object.fromEntries([30,60].map(length=>[length,selectWait(dev,length,0.05)]))))
if(!monthly)throw Error('Expected final booking report')
console.log('const priorMonths='+JSON.stringify(monthly))
