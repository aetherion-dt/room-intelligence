'use strict'
const assert=require('node:assert/strict')
const {judge,lastTen}=require('./judge')
const room={id:78,area:49},base=421
const book=(mode,devices=0,more={})=>({mode,devices,link:'normal',links:[],...more})
const at=(t,p)=>judge(room,t,p,base)

// The three rooms on the first screen at 10:12.
const free=at(12,book('empty'))
assert.deepEqual([free.kind,free.minutes,free.release,free.check],['free',12,true,true])
const lost=at(12,book('loss'))
assert.deepEqual([lost.kind,lost.since,lost.release,lost.check],['lost',5,false,true])
const mixed=at(12,book('ble',1))
assert.deepEqual([mixed.kind,mixed.devices,mixed.release,mixed.check],['mixed',1,false,true])

// Nothing but ten empty minutes in a row opens the release, whatever else is going on.
for(let t=0;t<60;t++)for(const mode of ['empty','meeting','crowd','ble','loss'])for(const link of ['normal','stale','offline']){
 const v=at(t,book(mode,mode==='ble'?2:mode==='empty'?0:3,{link}))
 assert.equal(v.release,mode==='empty'&&link==='normal'&&t>=10,`${mode} ${link} ${t}`)
 assert.equal(v.release&&v.kind!=='free',false)
}
assert.deepEqual([at(4,book('empty')).kind,at(4,book('empty')).until],['waiting',10])

// A visit starts the ten minutes again. Too close to the end, the booking simply stays.
const visited=book('empty',0,{visit:{at:12,mode:'ble',devices:1}})
assert.deepEqual([at(12,visited).kind,at(12,visited).minutes,at(12,visited).until],['waiting',0,22])
assert.equal(at(21,visited).release,false)
assert.deepEqual([at(22,visited).kind,at(22,visited).visited,at(22,visited).release],['free',12,true])
assert.equal(at(55,book('empty',0,{visit:{at:55,mode:'ble',devices:1}})).until,null)
assert.deepEqual([at(12,book('meeting',3,{visit:{at:12,mode:'loss',devices:0}})).kind],['met'])

const done=at(20,book('empty',0,{releasedAt:12}))
assert.deepEqual([done.kind,done.at,done.left,done.release],['released',12,48,false])

// The ten minute strip tells empty, used and unknown minutes apart.
const strip=(t,p)=>lastTen(room,t,p,base).runs.map(r=>`${r.from}-${r.to} ${r.kind}`)
assert.deepEqual(strip(12,book('empty')),['2-12 empty'])
assert.deepEqual(strip(12,book('loss')),['2-5 used','5-12 lost'])
assert.deepEqual(strip(12,book('ble',1)),['2-12 mixed'])
assert.deepEqual(strip(4,book('empty')),['0-4 empty'])
assert.deepEqual(strip(17,visited),['7-12 mixed','12-17 empty'])
assert.deepEqual(strip(15,book('empty',0,{releasedAt:12})),['5-12 empty','12-15 released'])
const relinked=book('empty',0,{onlineAt:12,links:[{at:6,before:'normal'},{at:12,before:'offline'}]})
assert.deepEqual(strip(14,relinked),['4-6 earlier','6-12 receivers','12-14 empty'])
assert.equal(lastTen(room,4,book('empty'),base).cells.filter(c=>c.kind==='before').length,6)
console.log('Release reasons, on-site checks and the ten minute strip OK')
