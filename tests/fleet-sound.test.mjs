import test from 'node:test'
import assert from 'node:assert/strict'
import {RailMixer} from '../public/audio/rail.js'

const mixer=code=>new RailMixer(48000,{code,length:16})
test('İstanbul and Paris cars have their own motor sound, apart from Tokyo\'s',()=>{
  const ginza=mixer('G'),m1a=mixer('M1A'),paris=mixer('L6')
  for(const other of [m1a,paris]){
    assert.notDeepEqual(other.stock,ginza.stock)
    assert.equal(other.stock.length,ginza.stock.length)
  }
  assert.notDeepEqual(m1a.stock,paris.stock)
  assert.equal(paris.tyres,true)
  assert.equal(m1a.tyres,false)
})
test('Tokyo sounds its door chime three times, the other cities once',()=>{
  for(const code of 'GMHTCYZNFAISE')assert.equal(mixer(code).triple,true,code)
  assert.equal(mixer('Mb').triple,true)
  assert.equal(mixer('M1A').triple,false)
  assert.equal(mixer('L6').triple,false)
})
