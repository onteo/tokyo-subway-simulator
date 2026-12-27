import {test} from 'node:test'
import assert from 'node:assert/strict'
import {shouldAskRating,fresh,ridesBefore,gapDays} from '../src/rating-plan.ts'

const day=86400000,now=Date.UTC(2026,11,27)
test('no rating ask before a few rides',()=>assert.equal(shouldAskRating({...fresh(),rides:ridesBefore-1},now),false))
test('the ask comes once the rides are in',()=>assert.equal(shouldAskRating({...fresh(),rides:ridesBefore},now),true))
test('after an ask the next one is a week away',()=>{
  const state={rides:9,asked:now}
  assert.equal(shouldAskRating(state,now+(gapDays-1)*day),false)
  assert.equal(shouldAskRating(state,now+gapDays*day),true)
})
