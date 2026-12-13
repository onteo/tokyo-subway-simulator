import test from 'node:test'
import assert from 'node:assert/strict'
import {Course} from '../src/course.ts'
import {line,tracks,level} from '../src/m1a.ts'
import {Simulation} from '../src/simulation.ts'

for(const dir of [1,-1])test('M1A service direction '+dir,()=>{
 const c=new Course(line,dir,tracks)
 const start=dir===1?0:17
 assert.equal(c.stations.length,18)
 assert.equal(c.stations.filter(s=>c.tunnel(s.d)).length,7)
 assert.equal(c.stations.filter(s=>level(s.i)==='Viaduct').length,3)
 for(const s of c.stations){
  assert.equal(c.tunnel(s.d),level(s.i)==='Underground')
  assert.equal(c.nearest(s.d).i,s.i)
  assert.equal(s.i,start+dir*s.index)
 }
 for(let d=0;d<c.length;d+=10)assert.ok(Object.values(c.frame(d)).every(Number.isFinite))
 const sim=new Simulation(c,{line,dir,start},'ride')
 for(let tick=0;tick<60*3600&&sim.phase!=='end';tick++)sim.step(1/60)
 assert.equal(sim.phase,'end')
 assert.equal(sim.results.length,17)
 assert.equal(sim.current.i,17-start)
})

for(const dir of [1,-1])test('Right-hand running and boarding at Şirinevler '+dir,()=>{
 const c=new Course(line,dir,tracks)
 assert.equal(c.opposingSide,-1)
 const sim=new Simulation(c,{line,dir,start:14},'ride')
 assert.equal(sim.current.platform,dir===1?'2':'1')
 assert.equal(sim.target.stop.name,dir===1?'Yenibosna':'Bahçelievler')
 assert.equal(sim.left,0)
 assert.equal(sim.right,1)
 for(const s of c.stations)assert.equal(s.side,s.layout==='island'?-1:1)
})
