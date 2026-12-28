import * as T from 'three'
import type {Course} from '../course.ts'
import {Batch,random} from './geometry.ts'
import {model} from './models.ts'
import type {LightMode,Surfaces} from './materials.ts'
import {crossings,gardens,seine,towerAcross,towerAlong,type Crossing} from './seine-layout.ts'
import {ashlar,grain,setts,spotlight,weathered} from './seine-textures.ts'
import {seinePixel,seineVertex} from './seine-water.ts'

const {water,low,street,road,wall,kerb,far,back,length,trees,pitch,lampPitch,lampHeight}=seine
type Sheet='wall'|'paved'|'plain'|'grass'
const size:Record<Sheet,[number,number]>={wall:[12,6],paved:[4,4],plain:[7,7],grass:[9,9]}
/** Collects flat faces in river coordinates (along, height, across) into one mesh for each sheet. */
class Masonry{
  private sheets=new Map<Sheet,{p:number[];uv:number[];c:number[];n:number[]}>()
  private ink=new T.Color()
  face(sheet:Sheet,corners:[number,number,number][],uv:[number,number][],colours:number[]){
    let s=this.sheets.get(sheet)
    if(!s)this.sheets.set(sheet,s={p:[],uv:[],c:[],n:[]})
    const v=corners.map(([a,h,o])=>new T.Vector3(a,h,-o))
    const n=v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize()
    for(const i of [0,1,2,0,2,3]){
      s.p.push(v[i].x,v[i].y,v[i].z);s.n.push(n.x,n.y,n.z)
      s.uv.push(uv[i][0]/size[sheet][0],uv[i][1]/size[sheet][1])
      this.ink.setHex(colours[i<2?0:1]).toArray(s.c,s.c.length)
    }
  }
  /** A band along the river, from (o0,h0) to (o1,h1) across a bank. It faces left of that direction. */
  band(sheet:Sheet,bank:number,a:number,z:number,edge:number,o0:number,h0:number,o1:number,h1:number,first:number,last=first,shift=0){
    const run=Math.hypot(o1-o0,h1-h0),base=sheet==='wall'?h0:o0+shift
    const [l,r]=bank>0?[a,z]:[z,a]
    this.face(sheet,[[l,h0,bank*(edge+o0)],[r,h0,bank*(edge+o0)],[r,h1,bank*(edge+o1)],[l,h1,bank*(edge+o1)]],
      [[l,base],[r,base],[r,base+run],[l,base+run]],[first,last])
  }
  box(sheet:Sheet,a:number,h:number,o:number,w:number,tall:number,deep:number,colour:number,under=colour){
    const x0=a-w/2,x1=a+w/2,y0=h,y1=h+tall,z0=o-deep/2,z1=o+deep/2
    this.face(sheet,[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0]],[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],[under,colour])
    this.face(sheet,[[x1,y0,z1],[x0,y0,z1],[x0,y1,z1],[x1,y1,z1]],[[x1,y0],[x0,y0],[x0,y1],[x1,y1]],[under,colour])
    this.face(sheet,[[x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0]],[[z0,y0],[z1,y0],[z1,y1],[z0,y1]],[under,colour])
    this.face(sheet,[[x0,y0,z1],[x0,y0,z0],[x0,y1,z0],[x0,y1,z1]],[[z1,y0],[z0,y0],[z0,y1],[z1,y1]],[under,colour])
    this.face(sheet,[[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]],[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],[colour,colour])
  }
  finish(group:T.Group,materials:Record<Sheet,T.Material>){
    for(const [sheet,s] of this.sheets){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(s.p,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(s.n,3))
      g.setAttribute('uv',new T.Float32BufferAttribute(s.uv,2))
      g.setAttribute('color',new T.Float32BufferAttribute(s.c,3))
      group.add(new T.Mesh(g,materials[sheet]))
    }
  }
}
/** A low bridge of equal arches from bank to bank, for the views up and down the river. */
function arches(half:number,count:number,deck:number,wide:number,rise:number){
  const end=half+wall+.4,shape=new T.Shape()
  const crest=(x:number)=>deck+.9*(1-(x/end)**2),pier=4.2,bay=(half*2-pier*(count-1))/count
  shape.moveTo(-end,water-1)
  for(let k=0;k<count;k++){
    const a=-half+k*(bay+pier),n=14
    shape.lineTo(a,water-1);shape.lineTo(a,water+.9)
    for(let i=1;i<n;i++){const t=i/n*Math.PI;shape.lineTo(a+bay/2-bay/2*Math.cos(t),water+.9+rise*Math.sin(t))}
    shape.lineTo(a+bay,water+.9);shape.lineTo(a+bay,water-1)
  }
  shape.lineTo(end,water-1)
  for(let i=0;i<=16;i++){const x=end-i/16*2*end;shape.lineTo(x,crest(x))}
  const g=new T.ExtrudeGeometry(shape,{depth:wide,bevelEnabled:false,curveSegments:4})
  g.translate(0,0,-wide/2);g.rotateY(-Math.PI/2)
  const uv=g.attributes.uv,colour=new Float32Array(uv.count*3).fill(1)
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/size.wall[0],uv.getY(i)/size.wall[1])
  g.setAttribute('color',new T.BufferAttribute(colour,3))
  return g
}
/** Hull and saloon of a river boat, bow towards +x: cross sections joined by faces. */
function hull(long:number,beam:number,colour:number,deckColour:number,m:Masonry,a:number,o:number,dir:number,free=1.35){
  const n=12,ring=(i:number)=>{
    const t=i/n,x=(t-.5)*long,taper=t>.72?Math.sqrt(Math.max(0,1-((t-.72)/.28)**2)):t<.08?.82+.18*t/.08:1
    return {x:a+dir*x,w:Math.max(.12,beam/2*taper),h:water+free+(t>.7?(t-.7)*1.5:0)}
  }
  const dark=new T.Color(colour).multiplyScalar(.42).getHex()
  for(let i=0;i<n;i++){
    const p=ring(i),q=ring(i+1)
    for(const s of [-1,1]){
      const side=s*dir
      const f:[number,number,number][]=[[p.x,water-.5,o+s*p.w*.86],[q.x,water-.5,o+s*q.w*.86],[q.x,q.h,o+s*q.w],[p.x,p.h,o+s*p.w]]
      m.face('plain',side<0?f:[f[1],f[0],f[3],f[2]],[[0,0],[2,0],[2,1],[0,1]],[dark,colour])
    }
    const d:[number,number,number][]=[[p.x,p.h-.12,o-p.w],[q.x,q.h-.12,o-q.w],[q.x,q.h-.12,o+q.w],[p.x,p.h-.12,o+p.w]]
    m.face('plain',dir>0?d:[d[1],d[0],d[3],d[2]],[[0,0],[2,0],[2,3],[0,3]],[deckColour,deckColour])
  }
}

export class Seine{
  readonly crossings:Crossing[]
  private parts:{crossing:Crossing;root:T.Group;surface:T.ShaderMaterial;planting?:Batch}[]=[]
  private sheets?:Record<Sheet,T.Material>
  private bulbs=new T.MeshBasicMaterial({color:0xffffff})
  private saloon=new T.MeshLambertMaterial({color:0x2a353c,emissive:0xffb765,emissiveIntensity:0})
  private pools=new T.MeshBasicMaterial({color:0xff9f4a,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,fog:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  private shade=new T.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.6,depthWrite:false,fog:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  private owned:{dispose():void}[]=[]
  private mode?:LightMode
  private previous?:number
  private scene:T.Scene
  private kit:Surfaces
  private c:Course
  private shared:Record<string,T.IUniform>
  constructor(c:Course,kit:Surfaces,scene:T.Scene){
    this.c=c;this.kit=kit;this.scene=scene;this.crossings=crossings(c)
    const {skyRotation,radiance,keyDirection,airScatter,periods}=kit.daylight.uniforms
    this.shared={phase:{value:0},travel:{value:0},gild:{value:new T.Vector2()},skyRotation,radiance,keyDirection,airScatter,periods}
  }
  /** Is a riverside in view, or so near that the wide ground of the city must stay below it? */
  near(d:number){return this.crossings.some(q=>d>q.from-760&&d<q.to+760)}
  /** Light of the tower on the water: its gold, and the flicker of its lamps. */
  gild(gold:number,flicker:number){(this.shared.gild.value as T.Vector2).set(gold,flicker)}
  update(d:number,time:number,mode:LightMode,speed:number,plain:boolean){
    const step=Math.abs(d-(this.previous??d))
    this.previous=d
    const travel=this.shared.travel,moved=Math.max(speed/60,step>3?0:step)
    travel.value=Math.max(speed/60,travel.value+(moved-travel.value)*.14)
    this.shared.phase.value=time%4096
    if(mode!==this.mode){
      this.mode=mode
      const night=mode==='night',dusk=mode==='dusk'
      this.bulbs.color.setHex(night||dusk?0xffc777:0xe9e6da).multiplyScalar(night?2.6:dusk?1.7:.8)
      this.saloon.emissiveIntensity=night?.62:dusk?.3:0
      this.pools.opacity=night?.17:dusk?.075:0
      this.pools.visible=!!this.pools.opacity
      this.shade.opacity=mode==='day'?.55:.4
    }
    for(const [i,q] of this.crossings.entries()){
      const shown=d>q.from-760&&d<q.to+760
      if(shown&&!this.parts[i])this.parts[i]=this.build(q,i,plain)
      const part=this.parts[i]
      if(!part)continue
      part.root.visible=shown
      if(part.planting)part.planting.group.visible=shown
      if(('SEINE_PLAIN' in part.surface.defines)!==plain){
        if(plain)part.surface.defines.SEINE_PLAIN=1
        else delete part.surface.defines.SEINE_PLAIN
        part.surface.needsUpdate=true
      }
    }
  }
  private materials(){
    if(this.sheets)return this.sheets
    const maps={wall:ashlar(),paved:setts(),plain:grain(4177,.16),grass:grain(8089,.3,true)}
    const glow=spotlight()
    this.pools.map=glow;this.shade.alphaMap=glow
    this.sheets={wall:weathered(maps.wall,.3),paved:weathered(maps.paved,.28),plain:weathered(maps.plain,.3),grass:weathered(maps.grass,.42)}
    this.owned.push(...Object.values(maps),glow,...Object.values(this.sheets))
    return this.sheets
  }
  /** Where the street behind a bank must stay open, because the line passes under it there. */
  private openings(q:Crossing,bank:1|-1){
    let from=Infinity,to=-Infinity,left=0,right=0
    for(let t=0;t<900;t+=6){
      const d=bank>0?q.to+t:q.from-t
      if(d<0||d>this.c.length||!this.c.tunnel(d))continue
      const p=this.c.frame(d)
      if(p.y>5||p.y<-7.5)continue
      const dx=p.x-q.x,dz=p.z-q.z,along=dx*Math.cos(q.yaw)-dz*Math.sin(q.yaw)
      from=Math.min(from,t);to=Math.max(to,t);left=Math.min(left,along);right=Math.max(right,along)
    }
    return from>to?undefined:{from:from-8,to:to+8,left:left-9,right:right+9}
  }
  private build(q:Crossing,index:number,plain:boolean){
    const sheets=this.materials(),{half}=q,root=new T.Group(),m=new Masonry(),rng=random(7001+index*97)
    root.name='Seine';root.position.set(q.x,0,q.z);root.rotation.y=q.yaw
    const surface=new T.ShaderMaterial({name:'Seine',vertexShader:seineVertex,fragmentShader:seinePixel,fog:true,
      defines:{...this.kit.daylight.defines,...(plain?{SEINE_PLAIN:1}:{})},uniforms:{
        ...T.UniformsUtils.clone(T.UniformsLib.fog),...this.shared,
        heading:{value:new T.Vector2(Math.cos(q.yaw),Math.sin(q.yaw))},span:{value:half},
        iron:{value:q.tower?new T.Vector4(q.tower.side*towerAlong,q.tower.bank*towerAcross(half),street-water,1):new T.Vector4(0,0,0,0)},
        quay:{value:new T.Vector4(trees,pitch,street-water,lampPitch)}
      }})
    const river=new T.Mesh(new T.PlaneGeometry(length*2+160,half*2+1.2).rotateX(-Math.PI/2),surface)
    river.position.y=water;root.add(river)
    const planting=new Batch(this.c,this.kit,'Riverside trees')
    const spots:T.Matrix4[]=[],bulbs:T.Matrix4[]=[],posts:T.Matrix4[]=[],rooms:T.Matrix4[]=[],contact:T.Matrix4[]=[]
    const o=new T.Object3D(),place=(list:T.Matrix4[],a:number,h:number,across:number,w:number,tall:number,deep:number)=>{
      o.position.set(a,h,-across);o.rotation.set(0,0,0);o.scale.set(w,tall,deep);o.updateMatrix();list.push(o.matrix.clone())
    }
    root.updateMatrixWorld(true)
    const at=new T.Matrix4(),turn=new T.Quaternion(),axis=new T.Vector3(0,1,0),spot=new T.Vector3(),scale=new T.Vector3()
    // Each crown is two or three overlapping masses of leaves, so that no two outlines agree.
    const lean=new T.Euler()
    const foliage=[0xe0d9b4,0xd0cc9e,0xc2c293,0xd9cfa4,0xb7bb8e]
    const tree=(a:number,h:number,across:number,tall:number)=>{
      const away=Math.abs(a),masses=plain?away<180?4:away<360?2:1:away<200?8:away<360?5:away<600?2:1,spin=rng()*6.28,wide=tall*(.7+rng()*.16)
      const colour=foliage[rng()*5|0]
      for(let k=0;k<masses;k++){
        // The first mass is the heart of the crown; the rest are boughs round it, high and low.
        const lone=masses===1,bough=k>0,w=wide*(lone?1.15:bough?.42+rng()*.2:.8),high=tall*(lone?1:bough?.46+rng()*.18:.94)
        const out=bough?wide*(.26+rng()*.15):0,way=spin+k*2.4,up=bough?tall*(.1+(k%3)*.13+rng()*.09):0
        spot.set(a+Math.cos(way)*out,h+up,-across+Math.sin(way)*out)
        turn.setFromEuler(lean.set((rng()-.5)*.35,spin+k*1.7,(rng()-.5)*.35));scale.set(w*(.88+rng()*.24),high,w*(.88+rng()*.24))
        at.compose(spot,turn,scale).premultiply(root.matrixWorld)
        planting.add(model('leaves'),'leaf',at,bough?foliage[rng()*5|0]:colour)
      }
      if(Math.abs(a)<200){
        spot.set(a,h,-across);turn.setFromAxisAngle(axis,spin);scale.set(tall*.8,tall,tall*.8)
        planting.add(model('trunk'),'column',at.compose(spot,turn,scale).premultiply(root.matrixWorld),0x8a8272)
      }else place(posts,a,h+tall*.27,across,.42,tall*.54,.42)
    }
    for(const bank of [-1,1] as const){
      const hole=this.openings(q,bank),cut=hole&&hole.from<back?hole:undefined
      for(const [a,z] of cut?[[-length,cut.left],[cut.right,length]]:[[-length,length]]){
        const band=(sheet:Sheet,o0:number,h0:number,o1:number,h1:number,first:number,last=first)=>m.band(sheet,bank,a,z,half,o0,h0,o1,h1,first,last)
        // Low quay: slimy at the waterline, bleached above, a broad granite edge, then setts.
        band('wall',0,water-1,0,water+.15,0x2f3323)
        band('wall',0,water+.15,0,water+.75,0x3d4430,0x7c7a62)
        band('wall',0,water+.75,0,low-.28,0x8d8a74,0xc9c2ae)
        band('plain',-.12,low-.28,-.12,low,0xb9b2a0);band('plain',-.12,low,.75,low,0xd0c9b7)
        band('paved',.75,low,wall-1.6,low,0xb7b0a0,0xa79f8e);band('paved',wall-1.6,low,wall,low,0xa09888,0x5a554a)
        // High wall: damp foot, coursed face with a string course, coping and parapet.
        band('wall',wall,low,wall,low+1,0x7f7a66,0xb3ab96);band('wall',wall,low+1,wall,street-.35,0xb9b19c,0xddd5c1)
        band('plain',wall-.16,street-.35,wall-.16,street-.05,0xe2dac7);band('plain',wall,street-.35,wall-.16,street-.35,0x6d6655)
        band('plain',wall-.16,street-.05,wall,street-.05,0xd6cebb)
        band('wall',wall,street-.05,wall,street+.82,0xc9c1ad,0xe0d8c5);band('plain',wall-.07,street+.82,wall-.07,street+1.02,0xe7dfcd)
        band('plain',wall-.07,street+1.02,wall+.52,street+1.02,0xe3dbc9);band('wall',wall+.45,street+1.02,wall+.45,street,0xc3bba7,0x9a927f)
        // Pavement under the trees, riverside road, far pavement, and the edge of the street behind.
        band('plain',wall+.45,street,wall+1.6,street,0x6f6b60,0xada593);band('plain',wall+1.6,street,kerb-.3,street,0xb0a893)
        band('plain',kerb-.3,street+.02,kerb,street+.02,0xc6c0b1);band('plain',kerb,street+.02,kerb,road,0x8c877a)
        band('plain',kerb,road,far,road,0x4b4c4d);band('plain',far,road,far,street+.02,0x8c877a)
        band('plain',far,street+.02,far+.3,street+.02,0xc6c0b1);band('plain',far+.3,street,back+.2,street,0xa39e92)
        for(const mark of [(kerb+far)/2])for(let x=a+4;x<z-4;x+=9)if(Math.abs(x)<420)
          m.band('plain',bank,x,x+3,half,mark-.07,road+.015,mark+.07,road+.015,0xe4e0d4)
      }
      // The streets behind, as far as the haze: whole beside the line, open where it dives beneath.
      const land=(a:number,z:number,o0:number,o1:number)=>o1>o0&&m.band('plain',bank,a,z,half,o0,.45,o1,.45,0x77736a)
      const l0=hole?.left??0,l1=hole?.right??0,deep=1100
      land(-length-60,l0,back,deep);land(l1,length+60,back,deep)
      if(hole){land(l0,l1,back,Math.max(back,hole.from));land(l0,l1,Math.max(back,hole.to),deep)}
      const clear=(a:number,reach:number)=>Math.abs(a)>reach&&!(cut&&a>cut.left-4&&a<cut.right+4)
      for(let a=-Math.floor(length/pitch)*pitch;a<length;a+=pitch){
        if(!clear(a,15)||rng()<.05)continue
        tree(a+rng()*1.4-.7,street,bank*(half+trees+rng()*.8-.4),11.6+rng()*3.6)
        if(Math.abs(a)<300)m.box('plain',a,street+.005,bank*(half+trees),1.7,.02,1.7,0x3a332a)
      }
      for(let a=-Math.floor(length/lampPitch)*lampPitch;a<length;a+=lampPitch){
        if(!clear(a,9))continue
        const across=bank*(half+wall+.95)
        place(posts,a,street+lampHeight/2,across,.15,lampHeight,.15);place(posts,a,street+.45,across,.36,.9,.36)
        place(posts,a,street+lampHeight+.72,across,.42,.12,.42)
        place(bulbs,a,street+lampHeight+.32,across,.46,.6,.46)
        place(spots,a,street+.05,bank*(half+wall+3.6),17,1,9);place(spots,a,low+.03,bank*(half+wall-3.2),15,1,8)
      }
      // Stairs from the street down to the low quay, bollards and rings along its edge.
      for(const a of [-466,-212,-74,118,246,402,604]){
        if(!clear(a,20))continue
        const steps=22,run=.34
        for(let k=0;k<steps;k++)
          m.box('plain',a+k*run,low-.02,bank*(half+wall-.85),run,(k+1)*(street-low)/steps,1.7,k%2?0xb9b19e:0xafa794,0x777060)
      }
      for(let a=-392;a<400;a+=24)if(clear(a,5))m.box('plain',a,low,bank*(half+.55),.36,.55,.36,0x34383a)
    }
    // Boats: excursion launches under glass in midstream, working barges and houseboats at the quays.
    const contactAt=(a:number,across:number,w:number,deep:number)=>place(contact,a,water+.03,across,w,1,deep)
    const launch=(a:number,across:number,long:number,dir:number,trim:number)=>{
      hull(long,7,0xf0eee6,0xb6b1a4,m,a,across,dir)
      m.box('plain',a-dir*long*.06,water+1.2,across,long*.7,.5,5.9,0xe9e7df)
      place(rooms,a-dir*long*.06,water+2.45,across,long*.69,1.5,5.7)
      m.box('plain',a-dir*long*.06,water+3.2,across,long*.71,.16,6.1,0xf4f2ea)
      m.box('plain',a+dir*long*.2,water+3.36,across,4.2,1.7,3.4,0xf4f2ea);m.box('plain',a+dir*long*.2,water+5.06,across,4.7,.14,3.8,trim)
      for(let k=0;k<Math.floor(long*.7/2.6);k++)m.box('plain',a-dir*long*.06-long*.34+k*2.6,water+1.7,across,.13,1.52,5.84,0xf4f2ea)
      m.box('plain',a,water+1.02,across,long*.7,.13,7.06,trim)
      contactAt(a,across,long*1.25,13)
    }
    const barge=(a:number,across:number,long:number,dir:number,paint:number,cabin:number)=>{
      hull(long,5.1,paint,0x8a7d66,m,a,across,dir,1.5)
      m.box('plain',a+dir*long*.04,water+1.4,across,long*.5,.75,3.9,cabin);m.box('plain',a+dir*long*.04,water+2.15,across,long*.52,.1,4.2,0xd9d2c0)
      m.box('plain',a-dir*long*.34,water+1.4,across,4.4,2.5,3.5,0xe8e2d2);m.box('plain',a-dir*long*.34,water+3.9,across,5,.12,4,paint)
      place(rooms,a-dir*long*.34,water+3.05,across,4.46,.85,3.56)
      contactAt(a,across,long*1.2,10)
    }
    const s=q.tower?.side??1,b=q.tower?.bank??1
    launch(s*168,-b*half*.12,46,-s,0xa63a2c);launch(-s*196,b*half*.3,40,s,0x2f5f7c);launch(s*392,b*half*.42,44,s,0x37707a)
    const hulls=[0x24343c,0x3b2b27,0x2b3d31,0x1f2a3a,0x4a3027]
    for(const [k,a] of [66,112,214,262,-92,-150,-318,-366,330].entries())
      barge(s*a,(k%2?1:-1)*b*(half-4),28+k*3%11,k%3?1:-1,hulls[k%5],[0x7d8a4a,0x96603c,0xb89a48,0x50707a][k%4])
    if(q.tower){
      const {bank,side}=q.tower,centre=side*towerAlong,g=gardens.half,o0=back,reach=gardens.deep
      const ground=(sheet:Sheet,a:number,z:number,from:number,to:number,h:number,first:number,last=first)=>
        m.band(sheet,bank,centre+a,centre+z,half,from,h,to,h,first,last)
      const mid=towerAcross(half)-half
      ground('plain',-g,g,o0,reach,street+.01,0xbfae8e)
      ground('paved',-74,74,mid-74,mid+74,street+.04,0xa39d90)
      ground('plain',-9,9,o0,mid-74,street+.05,0xc9b998)
      for(const u of [-1,1]){
        const [l,r]=u<0?[-1,0]:[0,1],lane=(x0:number,x1:number)=>u>0?[x0,x1] as const:[-x1,-x0] as const
        void l;void r
        let [x0,x1]=lane(13,58);ground('grass',x0,x1,o0+10,mid-80,street+.06,0x55713a);ground('grass',x0,x1,mid+84,reach-8,street+.06,0x5d7a3d)
        ;[x0,x1]=lane(82,g-4);ground('grass',x0,x1,o0+8,reach-8,street+.06,0x496333)
        for(let o=o0+12;o<reach-10;o+=11.5)for(const row of [84,97,110,122]){
          if(rng()<.24)continue
          tree(centre+u*(row+rng()*5-2.5),street,bank*(half+o+rng()*5),9.5+rng()*5.5)
        }
      }
    }
    m.finish(root,sheets)
    // The next bridges close the river: the Pont d'Iéna before the tower, a plainer one downstream.
    for(const [a,count,wide,rise] of [[s*towerAlong*.86,5,15,4.1],[-s*590,6,19,3.5]] as const){
      const g=arches(half,count,street+.05,wide,rise),bridge=new T.Mesh(g,sheets.wall)
      bridge.position.x=a;root.add(bridge)
    }
    const add=(geometry:T.BufferGeometry,list:T.Matrix4[],material:T.Material,order=0)=>{
      const mesh=new T.InstancedMesh(geometry,material,list.length)
      list.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.renderOrder=order
      root.add(mesh)
    }
    const flat=new T.PlaneGeometry().rotateX(-Math.PI/2),iron=new T.MeshLambertMaterial({color:0x38403c})
    this.owned.push(iron)
    add(new T.BoxGeometry(),posts,iron);add(new T.CylinderGeometry(.5,.32,1,6),bulbs,this.bulbs)
    add(new T.BoxGeometry(),rooms,this.saloon);add(flat,contact,this.shade,2);add(flat.clone(),spots,this.pools,3)
    root.traverse(x=>{x.matrixAutoUpdate=false;x.updateMatrix()})
    this.scene.add(root,planting.finish().group)
    planting.group.traverse(x=>{x.castShadow=false})
    return {crossing:q,root,surface,planting}
  }
  dispose(){
    for(const part of this.parts)if(part){
      part.root.removeFromParent();part.surface.dispose();part.planting?.dispose()
      part.root.traverse(x=>{if(x instanceof T.InstancedMesh)x.dispose();if(x instanceof T.Mesh)x.geometry.dispose()})
    }
    for(const x of this.owned)x.dispose()
    this.bulbs.dispose();this.saloon.dispose();this.pools.dispose();this.shade.dispose()
  }
}
