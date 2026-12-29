import test from 'node:test'
import assert from 'node:assert/strict'
import {homeCity} from '../src/region.ts'

test('the first launch opens in the player\'s own city',()=>{
  assert.equal(homeCity('Europe/Istanbul',['en-US']),'istanbul')
  assert.equal(homeCity('Europe/Paris',['en-GB']),'paris')
  assert.equal(homeCity('Asia/Tokyo',['fr-FR']),'tokyo')
  assert.equal(homeCity('America/New_York',['tr-TR','en']),'istanbul')
  assert.equal(homeCity('Europe/Brussels',['fr-FR']),'paris')
  assert.equal(homeCity('Europe/Berlin',['de-DE']),'tokyo')
  assert.equal(homeCity('',[]),'tokyo')
})
