import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {networkFrom} from '../src/lines.ts'
import {Course} from '../src/course.ts'
import {Simulation} from '../src/simulation.ts'
import {line as m1a,tracks as m1aTracks} from '../src/m1a.ts'
import {defaults} from '../src/ui.ts'
const json=file=>JSON.parse(readFileSync(new URL('../public/data/'+file+'.json',import.meta.url),'utf8'))
const network=networkFrom(json('rail')),tracks=json('courses')
const course=(code,dir)=>code==='M1A'?new Course(m1a,dir,m1aTracks):new Course(network[code],dir,tracks)
/** Drive from a stop, coast, then brake with this step from `gap` metres before the marker. */
function braking(c,start,notch,gap,power=5){
  const s=new Simulation(c,{line:c.line,dir:c.dir,start},'drive')
  s.useDoor();s.step(4);s.setNotch(power)
  while(s.velocity<Math.min(48,c.line.max-12)&&s.remaining>gap+20)s.step(1/60)
  s.setNotch(0)
  while(s.remaining>gap&&s.speed>.5){
    if(s.speed<8&&s.notch===0)s.setNotch(2);else if(s.speed>11)s.setNotch(0)
    s.step(1/60)
  }
  s.setNotch(notch)
  return s
}
/** Keep the handle still and report where the train really came to rest. */
function rest(s){
  const marker=s.target.d
  for(let i=0;i<60*240;i++){
    s.step(1/60)
    if(s.phase==='stopped')return marker+s.lastError
    if(s.phase==='missed'||s.speed===0)return s.position
  }
}
test('the forecast stop matches the real stop on every line, for every brake step',t=>{
  let worst=0,runs=0,kinds={short:0,right:0,past:0}
  for(const code of [...Object.keys(network),'M1A'])for(const dir of [1,-1]){
    const c=course(code,dir)
    for(const [i,station] of c.stations.slice(0,-1).entries())for(const notch of [-1-i%8,-1-(i*3+4)%8,-9]){
      const s=braking(c,station.i,notch,[60,110,170][i%3])
      const marker=s.target.d,at=s.forecast()
      const real=rest(s),error=Math.abs(at-real)
      assert.ok(error<.5,code+' '+dir+' '+station.stop.name+' step '+notch+': '+at+' '+real)
      kinds[real>marker+1.25?'past':real<marker-1.25?'short':'right']++
      worst=Math.max(worst,error);runs++
    }
  }
  t.diagnostic(JSON.stringify({runs,worst,...kinds}))
  assert.ok(kinds.short>50&&kinds.past>50)
})
test('the forecast holds still while the brake does, and changes with the step',()=>{
  const c=course('G',1),s=braking(c,8,-3,120)
  const first=s.forecast()
  while(s.speed>1){
    s.step(1/60)
    assert.ok(Math.abs(s.forecast()-first)<.35)
  }
  const again=braking(c,8,-3,120)
  const stops=[-1,-2,-3,-4,-5,-6,-7,-8,-9].map(n=>again.forecast(n))
  for(let i=1;i<stops.length;i++)assert.ok(stops[i]<stops[i-1],stops.join(' '))
})
test('looking ahead leaves the trip untouched',()=>{
  const s=braking(course('M1A',1),0,-2,150),heard=[]
  s.events=name=>heard.push(name)
  const copy=()=>JSON.stringify({...s,course:0,plan:0,calls:0,current:s.current.index,target:s.target.index,final:0})
  const before=copy()
  s.forecast();s.forecast(-8);s.forecast(0)
  assert.equal(copy(),before);assert.deepEqual(heard,[])
})
test('no forecast in Ride mode or at a stand',()=>{
  const c=course('G',1)
  assert.equal(new Simulation(c,{line:c.line,dir:1,start:8},'drive').forecast(),null)
  const ride=new Simulation(c,{line:c.line,dir:1,start:8},'ride')
  ride.step(30)
  assert.equal(ride.phase,'driving');assert.equal(ride.forecast(),null)
})
test('with brake assist on, the forecast is the marker',()=>{
  const s=braking(course('G',1),8,-1,200)
  s.driverAssist=true
  assert.ok(Math.abs(s.forecast()-s.target.d)<.3)
})
test('the stopping line stays off until it is switched on in Settings',()=>assert.equal(defaults.stopLine,false))
