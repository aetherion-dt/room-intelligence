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
assert.equal(run(10,14,true)[1].distance,569)
assert.equal(run(10,14,true)[2].distance,406)
assert.equal(run(10,14,true,true)[2].distance,496)
assert.equal(run(10,14,true,false,5)[2].missing,6)
assert.equal(run(10,14,true,false,12,.6)[2].walk,2*run(10,14,true)[2].walk)
for(const closed of [true,false])for(let n=0;n<=12;n++){
 for(const p of run(5,14,true,closed,n)){
  assert.equal(p.paths.length+p.missing,p.moved)
  assert.equal(new Set(p.paths.map(a=>a.seat.id)).size,p.paths.length)
  for(const a of p.paths){
   assert.ok(a.seat.id<=n)
   if(closed)assert.notEqual(a.points[2][0],30)
   let length=0
   a.points.slice(1).forEach(([x,y],i)=>{
    const [u,v]=a.points[i]
    assert.ok(x===u||y===v)
    length+=Math.abs(x-u)+Math.abs(y-v)
   })
   assert.equal(length,a.meters)
  }
 }
}
console.log('Passed route, speed and capacity checks')
