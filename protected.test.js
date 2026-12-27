'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const {propose,compare}=require('./protected-windows')
const args={length:60,step:5,wait:10,minutes:10}
test('protect unknowns and early use, require confirmation even with complete silence',()=>{
 for(const prefix of [[0],[0,0,0],[0,null],[undefined,0],Array(2)])
  assert.equal(propose({...args,prefix}).status,'unknown')
 assert.equal(propose({...args,prefix:[1,0]}).status,'hold')
 assert.deepEqual(propose({...args,prefix:[0,0]}),{status:'review',from:10,to:20})
 assert.throws(()=>propose({...args,prefix:[0,0],minutes:50}))
})
test('arrivals at the end of a short review remain protected',()=>{
 const rows=Array.from({length:12},(_,k)=>({room:'A',date:'2023-10-02',minute:480+5*k,scores:{active:0},label:Number(k===4)}))
 const a=compare(rows,60,10,10)
 assert.equal(a.late,1)
 assert.equal(a.shortErrors,0)
 assert.equal(a.shortMinutes,10)
 rows[2].scores.active=1
 rows[2].label=1
 const b=compare(rows,60,10,10)
 assert.equal(b.review,1)
 assert.equal(b.shortErrors,1)
 rows[9].label=null
 assert.equal(compare(rows,60,10,10).unlabelled,1)
})
test('for all rooms, the shorter review is nested within the remainder',()=>{
 const d=vm.runInNewContext(fs.readFileSync(__dirname+'/windows-data.js','utf8')+'\nwindowReview')
 assert.equal(d.Aalborg['60/10/10'].review,672)
 assert.equal(d.Aalborg['60/10/10'].shortErrors,14)
 assert.equal(d.Aalborg['90/10/10'].scored,1071)
 for(const room of Object.values(d))for(const v of Object.values(room)){
  assert.equal(v.fullErrors,v.shortErrors+v.late)
  assert.equal(v.scored,v.review+v.held+v.unknown)
  assert.ok(v.fullErrors<=v.review)
 }
})
test('separate traces with no positive motion from observed gaps',()=>{
 const gaps=vm.runInNewContext(fs.readFileSync(__dirname+'/meeting-gaps.js','utf8')+'\nmeetingGaps')
 assert.equal(gaps[10].join(','),'28,33,6,4')
 for(const [n,unknown,s,m] of Object.values(gaps))assert.ok(m<=s&&s<=n&&n+unknown===61)
})
