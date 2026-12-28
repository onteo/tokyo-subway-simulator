import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {networkFrom} from '../src/lines.ts'
import {stationRun} from '../src/services.ts'
import {RecordBook,mergeSaved,recordKey,coverage} from '../src/records.ts'

const net=networkFrom(JSON.parse(readFileSync(new URL('../public/data/rail.json',import.meta.url))))
const ginza=stationRun(net.G,8,1)
function device(){
  const data=new Map()
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)}
  const book=new RecordBook(net,storage)
  const drive=(from,to,score,error=-.08)=>book.arrive(ginza,{from,to,name:'',time:65,maxSpeed:52,
    score,error,corrected:false,automatic:false,assisted:false},640)
  return {book,drive,saved:()=>data.get(recordKey)??null,load:raw=>data.set(recordKey,raw)}
}

test('two empty books join to nothing',()=>assert.equal(mergeSaved(net,null,null),null))
test('a new phone takes the cloud book whole',()=>{
  const old=device();old.drive(8,9,91);old.drive(9,10,84)
  const fresh=device();fresh.load(mergeSaved(net,fresh.saved(),old.saved()))
  const line=fresh.book.read().lines.G
  assert.equal(line.drives,2)
  assert.equal(line.manual.score.score,91)
  assert.equal(coverage(line).drive,2)
  assert.equal(fresh.book.read().recent.length,2)
})
test('rides on two devices are both kept, with the better stop as the record',()=>{
  const phone=device(),tablet=device()
  phone.drive(8,9,80);tablet.drive(8,9,96);tablet.drive(10,11,70)
  const joined=mergeSaved(net,phone.saved(),tablet.saved())
  phone.load(joined)
  const line=phone.book.read().lines.G
  assert.equal(line.legs.length,2)
  assert.equal(line.manual.score.score,96)
  assert.equal(phone.book.read().recent.length,3)
  assert.equal(coverage(line).drive,2)
})
test('joining is the same either way round and settles after one pass',()=>{
  const phone=device(),tablet=device()
  phone.drive(8,9,80);phone.drive(9,10,88);tablet.drive(8,9,96)
  const one=mergeSaved(net,phone.saved(),tablet.saved()),other=mergeSaved(net,tablet.saved(),phone.saved())
  assert.equal(one,other)
  assert.equal(mergeSaved(net,one,phone.saved()),one)
  assert.equal(mergeSaved(net,one,null),one)
})
test('a damaged cloud copy never harms the book on the phone',()=>{
  const phone=device();phone.drive(8,9,80)
  assert.equal(mergeSaved(net,phone.saved(),'{not json'),mergeSaved(net,phone.saved(),null))
})
test('equal stopping errors a millisecond apart still join the same way round',()=>{
  // The clock ticks between the two devices: the case that used to depend on luck.
  const real=Date.now
  let now=1798495237817
  Date.now=()=>now
  try{
    const phone=device(),tablet=device()
    phone.drive(8,9,80);now++;phone.drive(9,10,88);tablet.drive(8,9,96)
    const one=mergeSaved(net,phone.saved(),tablet.saved()),other=mergeSaved(net,tablet.saved(),phone.saved())
    assert.equal(one,other)
    assert.equal(mergeSaved(net,one,phone.saved()),one)
    assert.equal(mergeSaved(net,one,null),one)
  }finally{Date.now=real}
})
