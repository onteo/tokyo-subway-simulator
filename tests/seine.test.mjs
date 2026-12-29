import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Course} from '../src/course.ts'
import {parisNetwork,parisTracks} from '../src/paris.ts'
import {beside,crossings,gardens,kept,local,opening,roadway,seine,towerAcross,towerAlong} from '../src/scene/seine-layout.ts'
import {sparkleSeconds,sparkling} from '../src/scene/eiffel.ts'

const fetched=globalThis.fetch
globalThis.fetch=async url=>new Response(await readFile(new URL('../public/'+String(url).replace(/^\.\//,''),import.meta.url)))
const network=await parisNetwork()
globalThis.fetch=fetched
const course=dir=>new Course(network.L6,dir,parisTracks())
const world=(q,along,across)=>{
  const cs=Math.cos(q.yaw),sn=Math.sin(q.yaw)
  return [q.x+along*cs-across*sn,q.z-along*sn-across*cs]
}

test('both directions cross the same two rivers and see the tower at the same spot',()=>{
  const [out,back]=[1,-1].map(dir=>{const c=course(dir);return {c,list:crossings(c)}})
  for(const {list} of [out,back]){
    assert.equal(list.length,2)
    assert.equal(list.filter(q=>q.tower).length,1)
  }
  const spot=({list})=>{const q=list.find(q=>q.tower);return world(q,q.tower.side*towerAlong,q.tower.bank*towerAcross(q.half))}
  const [a,b]=[spot(out),spot(back)]
  assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])<25,'tower moves by '+Math.hypot(a[0]-b[0],a[1]-b[1]))
})

test('no houses stand in the water, on the quays or in the tower gardens',()=>{
  for(const q of crossings(course(1))){
    for(const along of [-900,-60,0,400,900])for(const across of [0,q.half,-q.half-seine.kerb]){
      const [x,z]=world(q,along,across),back=local(q,x,z)
      assert.ok(Math.abs(back[0]-along)<1e-6&&Math.abs(back[1]-across)<1e-6)
      assert.equal(kept(q,x,z,0),true)
    }
    assert.equal(kept(q,...world(q,0,q.half+seine.back+60),0),false)
    if(!q.tower)continue
    const tower=[q.tower.side*towerAlong,q.tower.bank*towerAcross(q.half)]
    assert.equal(kept(q,...world(q,...tower),0),true)
    assert.equal(kept(q,...world(q,tower[0]+gardens.half+60,tower[1]),0),false)
  }
})

test('the road under the viaduct meets the quays and leaves headroom under the rails',()=>{
  const c=course(1)
  for(const [a,b] of c.track.water)for(let d=a-39;d<b+39;d+=5){
    const h=roadway(c,d)
    assert.ok(h<=c.frame(d).y-5.2+1e-9)
    assert.ok(h<=seine.street+1.7)
  }
  assert.equal(roadway(c,100),undefined)
})

test('the tower flashes on the hour and once for each night train, never by day',()=>{
  assert.equal(sparkling('day',2,10),false)
  assert.equal(sparkling('dusk',2,10),false)
  assert.equal(sparkling('night',2,999),true)
  assert.equal(sparkling('night',30,10),true)
  assert.equal(sparkling('night',30,sparkleSeconds+1),false)
  assert.equal(sparkling('night',30,Infinity),false)
})

test('no sheet of ground crosses a tunnel beside the Seine',()=>{
  for(const dir of [1,-1]){
    const c=course(dir),list=crossings(c)
    let seen=0
    for(let d=0;d<c.length;d+=5){
      const q=beside(list,d)
      if(!q)continue
      // The wide floor follows the train: it stays below the rails of every tunnel in sight.
      for(let e=Math.max(0,d-300);e<Math.min(c.length,d+300);e+=5)if(c.tunnel(e)){
        seen++
        assert.ok(q.bed<c.frame(e).y-2,`floor ${q.bed} at ${d} against rails ${c.frame(e).y} at ${e}, dir ${dir}`)
      }
      // The street behind the quays is open wherever the tunnel, with its walls, passes through it.
      const p=c.frame(d)
      if(!c.tunnel(d)||p.y>1.5||p.y<-6)continue
      const [along,across]=local(q,p.x,p.z),off=Math.abs(across)-q.half,hole=opening(c,q,Math.sign(across))
      if(off<seine.back)continue
      assert.ok(hole&&off>hole.from&&off<hole.to&&along>hole.left+6&&along<hole.right-6,`street closed at ${d}, dir ${dir}`)
    }
    assert.ok(seen>100)
  }
})
