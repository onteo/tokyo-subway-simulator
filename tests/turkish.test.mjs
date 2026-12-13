import test from 'node:test'
import assert from 'node:assert/strict'
import {tr,local,setLanguage,resolveLanguage,isEnglish,serviceType} from '../src/i18n.ts'
import {turkish} from '../src/turkish.ts'

test('Turkish is a supported language',()=>{
  assert.equal(resolveLanguage('?lang=tr','ja',['ja-JP']),'tr')
  assert.equal(resolveLanguage('',null,['tr-TR','en']),'tr')
})

test('Turkish text comes from the dictionary, a pattern or an explicit argument',()=>{
  setLanguage('tr')
  try{
    assert.ok(isEnglish(),'Turkish uses the Latin-script layout')
    assert.equal(tr('路線','Lines'),'Hatlar')
    assert.equal(tr('青山線','Aoyama Line'),'Aoyama Hattı')
    assert.equal(tr('銀座','Ginza'),'Ginza')
    assert.equal(tr('浅草行','To Asakusa','Asakusa yönü'),'Asakusa yönü')
    assert.equal(local('Underground · M2 · Marmaray'),'Yer altı · M2 · Marmaray')
    assert.equal(serviceType('各駅停車'),'Tüm duraklar')
  }finally{setLanguage('ja')}
  assert.equal(tr('路線','Lines'),'路線')
})

test('No Turkish entry is left empty',()=>{
  for(const text of ['Ride','Drive','Settings','Network map','Train list'])assert.notEqual(turkish(text),text)
})
