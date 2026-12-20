const assert=require('node:assert/strict'),{snapshot,simulate}=require('./ble')
const ids=['L1','L2'],row={zone:'R',receiver:'L1',at:70,devices:0,dbm:null},other={...row,receiver:'L2'}
const read=(rows,p=0)=>snapshot('R',ids,100,rows,p)
assert(read([row,other,row]).allowVacancy)
for(const bad of [{at:69},{zone:'X'},{at:101},{devices:-1},{receiver:'L3'},{devices:1},{dbm:-33}]){
 assert(read([{...row,...bad},other]).hold)
}
const on={...row,devices:6,dbm:-55}
assert.equal(read([on,other]).status,'review')
assert.equal(read([on,other],2).people,2)
assert.equal(read([row,on,other]).nodes[0].state,'conflict')
assert.equal(read([on,row,other,{...row,at:71}]).status,'clear')
assert(read([row,other],null).hold)
assert(read([]).hold)
assert.equal(simulate('R',ids,0,0,'stale').online,1)
assert.throws(()=>snapshot('R',['a','a'],0,[],0))
console.log('Receiver freshness, duplicates, conflicts, scope and vacancy guards OK')
