const assert=require('node:assert/strict')
const run=require('./model')
const scores=(...args)=>run(...args).map(p=>[p.minutes,p.errors,p.moved])
assert.deepEqual(scores(10,14,true),[[0,0,0],[100,2,9],[50,1,6]])
assert.deepEqual(scores(10,10,false),[[0,0,0],[100,0,0],[100,0,0]])
assert.deepEqual(scores(5,6,false)[2],[110,2,8])
for(let g=5;g<=25;g++)for(let l=0;l<=30;l++){
 const [,a,b]=run(g,l,true)
 assert.equal(a.errors,b.errors+1)
 assert.equal(a.minutes-b.minutes,60-g)
 assert.deepEqual(scores(g,l,false)[1],scores(g,l,false)[2])
}
console.log('Passed boundary, outage and delay checks')
