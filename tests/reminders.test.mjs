import {test} from 'node:test'
import assert from 'node:assert/strict'
import {planReminders,texts,gaps} from '../src/reminder-plan.ts'
import {defaults} from '../src/ui.ts'

const now=new Date(2026,11,25,10,15)
test('reminders are off until the player agrees',()=>assert.equal(defaults.reminders,false))
test('four reminders, three days after the last visit and then four days apart',()=>{
  const plan=planReminders(now,'tr',true)
  assert.deepEqual(plan.map(r=>r.id),[1,2,3,4])
  const days=plan.map(r=>Math.round((new Date(r.at.getFullYear(),r.at.getMonth(),r.at.getDate())-new Date(2026,11,25))/86400000))
  assert.deepEqual(days,[...gaps])
  assert.deepEqual(days,[3,7,11,15])
})
test('they arrive in the evening, never at night',()=>{
  for(const r of planReminders(new Date(2026,11,25,23,50),'en',false)){
    const hour=r.at.getHours()+r.at.getMinutes()/60
    assert.ok(hour>=18&&hour<=20,r.at.toString())
  }
})
test('every language has the same number of texts and none is left with a placeholder',()=>{
  assert.equal(texts.tr.length,texts.en.length);assert.equal(texts.ja.length,texts.en.length)
  for(const language of ['tr','en','ja'])for(const city of [true,false])for(let turn=0;turn<texts.en.length;turn++){
    const plan=planReminders(now,language,city,turn)
    assert.equal(new Set(plan.map(r=>r.body)).size,4)
    for(const r of plan)assert.ok(r.body.length>10&&!r.body.includes('{'),r.body)
  }
})
test('the station matches the city and the language',()=>{
  const all=(language,city)=>Array.from({length:8},(_,turn)=>planReminders(now,language,city,turn).map(r=>r.body)).flat().join(' ')
  assert.match(all('tr',true),/Yenikapı/);assert.doesNotMatch(all('tr',true),/Shibuya/)
  assert.match(all('en',false),/Shibuya/);assert.match(all('ja',false),/渋谷/)
})
test('the texts carry no dashes',()=>{
  for(const list of Object.values(texts))for(const text of list)assert.doesNotMatch(text,/—|–|--/)
})
