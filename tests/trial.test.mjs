import test from 'node:test'
import assert from 'node:assert/strict'
import {line} from '../src/m1a.ts'
import {shortened,trialStops} from '../src/premium.ts'

const train=(destinationIndex,dir)=>({id:'t',number:'1',line:'M1A',from:0,to:1,dir,destination:'',type:'',delay:null,updatedAt:0,
  progress:0,segmentSeconds:60,destinationIndex,basis:'pattern',stopIndices:line.stops.map((_,i)=>i)})

test('a free M1A ride ends three stops on, from a platform or aboard a train',()=>{
  const end=line.stops.length-1
  assert.equal(shortened({line,start:2,dir:1}).last,2+trialStops)
  assert.equal(shortened({line,start:2,dir:1,train:train(end,1)}).last,2+trialStops)
  assert.equal(shortened({line,start:12,dir:-1,train:train(0,-1)}).last,12-trialStops)
})
test('a ride that already ends within three stops is left whole',()=>{
  const end=line.stops.length-1
  assert.equal(shortened({line,start:end-2,dir:1}).last,undefined)
  // A short working: the train itself turns back two stops on.
  assert.equal(shortened({line,start:4,dir:1,train:train(6,1)}).last,undefined)
  assert.equal(shortened({line,start:4,dir:1,train:train(7,1)}).last,undefined)
  assert.equal(shortened({line,start:4,dir:1,train:train(8,1)}).last,7)
})
test('other lines are not shortened',()=>{
  assert.equal(shortened({line:{...line,code:'G'},start:2,dir:1}).last,undefined)
})
