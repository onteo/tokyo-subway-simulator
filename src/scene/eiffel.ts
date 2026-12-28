import * as T from 'three'
import {airShader,skyOutput} from './daylight.ts'
import type {LightMode,Surfaces} from './materials.ts'
import {random} from './geometry.ts'
import {seine,towerAcross,towerAlong,type Crossing} from './seine-layout.ts'

/** The Eiffel Tower beside the Pont de Bir-Hakeim (modelled in Bob, see tools/paris-models).
 *  By day it is painted iron. After dark projectors inside the legs light it gold from within, a
 *  pair of beams turns at the top, and for a while thousands of small lamps flash all over it. */
const beamLength=1150,turnTime=48,lantern=289
export const sparkleSeconds=75
/** Do the small lamps flash? They do for the first five minutes of every hour of the night, as in
 *  Paris, and besides once for each train that comes to the river, or few would ever see them. */
export function sparkling(mode:LightMode,minute:number,sinceArrival:number){
  return mode==='night'&&(minute<5||sinceArrival>=2&&sinceArrival<sparkleSeconds)
}
export class Eiffel{
  private group=new T.Group()
  private iron:T.MeshLambertMaterial
  private beam:T.ShaderMaterial
  private lamps:T.ShaderMaterial
  private shared={gold:{value:0},flicker:{value:0},clock:{value:0},yaw:{value:0}}
  private points?:T.Points
  private count=0
  private rays:T.Mesh
  private released=false
  private arrived=-Infinity
  private inView=false
  private flash=0
  private last?:number
  private scene:T.Scene
  private place:Crossing
  constructor(scene:T.Scene,kit:Surfaces,place:Crossing){
    this.scene=scene;this.place=place
    const {keyDirection,airScatter}=kit.daylight.uniforms,defines=kit.daylight.defines
    const {side,bank}=place.tower!
    const cs=Math.cos(place.yaw),sn=Math.sin(place.yaw),a=side*towerAlong,o=bank*towerAcross(place.half)
    this.group.name='Eiffel Tower'
    this.group.position.set(place.x+a*cs-o*sn,seine.street,place.z-a*sn-o*cs)
    this.group.rotation.y=place.yaw+.2
    this.shared.yaw.value=this.group.rotation.y
    this.iron=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
    this.iron.customProgramCacheKey=()=>'eiffel-iron'
    this.iron.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,this.shared,{keyDirection,airScatter})
      shader.vertexShader='varying vec3 vIron;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvIron=position;')
      shader.fragmentShader=airShader+'varying vec3 vIron;uniform float gold;uniform float flicker;uniform float yaw;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',`
          #include <color_fragment>
          // Three coats of bronze brown, the palest at the top, over the shades baked in the model.
          float tone=dot(diffuseColor.rgb,vec3(.33));
          vec3 coat=mix(vec3(.255,.158,.088),vec3(.33,.226,.142),smoothstep(20.,290.,vIron.y));
          diffuseColor.rgb=coat*(.42+1.5*tone);`)
        .replace('#include <emissivemap_fragment>',`
          vec3 world=inverseTransformDirection(normal,viewMatrix);
          vec3 own=vec3(cos(yaw)*world.x-sin(yaw)*world.z,world.y,sin(yaw)*world.x+cos(yaw)*world.z);
          float h=vIron.y;
          // The axis of the leg this member belongs to: the projectors stand inside, aimed up it.
          float centre=(3.2+51.*exp(-max(h,0.)/94.))*(1.-smoothstep(185.,205.,h));
          vec2 inward=sign(vIron.xz)*centre-vIron.xz;
          float within=dot(own.xz,normalize(inward+vec2(1e-4)));
          float rise=fract(h/14.3);
          float shine=.17+.95*max(within,0.)+.42*max(-own.y,0.);
          shine*=.52+.80*exp(-rise*2.7);
          // The galleries are lit from below and by their own lamps.
          shine+=.75*exp(-pow((h-55.)/3.4,2.))+.7*exp(-pow((h-114.)/2.8,2.))+1.1*exp(-pow((h-277.)/3.,2.))+1.6*exp(-pow((h-${lantern}.)/4.5,2.));
          shine*=1.-.72*smoothstep(299.,304.,h);
          totalEmissiveRadiance+=gold*shine*(.80-.14*flicker)*mix(vec3(1.72,.80,.20),vec3(1.9,1.12,.42),clamp(shine*.6-.2,0.,1.));`)
        .replace('#include <fog_fragment>',`
          vec3 sight=normalize((vec4(-vViewPosition,0.)*viewMatrix).xyz);
          float veil=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth*mix(.42,.22,smoothstep(0.,260.,vIron.y)));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,airColour(fogColor,sight),veil);`)
    }
    this.beam=new T.ShaderMaterial({name:'Eiffel beam',transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
      defines,uniforms:this.shared,vertexShader:`
      uniform float clock;
      varying vec2 vRay;varying float vGlance;
      void main(){
        float turn=clock*${(2*Math.PI/turnTime).toFixed(5)}+position.z*3.14159265;
        vec3 way=normalize(vec3(cos(turn),.012,sin(turn)));
        vec3 from=(modelMatrix*vec4(0.,${lantern}.,0.,1.)).xyz;
        vec3 at=from+way*position.x*${beamLength}.;
        vec3 sight=normalize(at-cameraPosition);
        vec3 across=cross(way,sight);
        vGlance=max(0.,-dot(way,normalize(from-cameraPosition)));
        at+=across/max(length(across),.05)*position.y*(1.1+position.x*21.);
        vRay=position.xy;
        gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
      }`,fragmentShader:`
      uniform float gold;
      ${skyOutput}
      varying vec2 vRay;varying float vGlance;
      void main(){
        float core=1.-vRay.y*vRay.y;
        float fade=exp(-vRay.x*4.2)*(1.-vRay.x)*core*core;
        gl_FragColor=vec4(vec3(.80,.90,1.)*fade*gold*(.17+.55*pow(vGlance,6.)),1.);
      }`})
    const ribbon=new T.BufferGeometry(),p:number[]=[],index:number[]=[],parts=14
    for(const k of [0,1])for(let i=0;i<=parts;i++){
      const n=p.length/3
      for(const s of [-1,0,1])p.push((i/parts)**1.6,s,k)
      if(i)index.push(n-3,n-2,n,n,n-2,n+1,n-2,n-1,n+1,n+1,n-1,n+2)
    }
    ribbon.setAttribute('position',new T.Float32BufferAttribute(p,3));ribbon.setIndex(index)
    this.rays=new T.Mesh(ribbon,this.beam)
    this.rays.frustumCulled=false;this.rays.renderOrder=902;this.rays.visible=false
    this.lamps=new T.ShaderMaterial({name:'Eiffel lamps',transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      defines,uniforms:{...this.shared,view:{value:720},calm:{value:0}},vertexShader:`
      attribute float seed;
      uniform float clock;uniform float flicker;uniform float view;uniform float calm;
      varying float vLight;
      void main(){
        vec4 at=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*at;
        float beat=fract(clock*mix(.75+.7*fract(seed*7.31),.10,calm)+seed*31.7);
        float on=mix(exp(-beat*7.),.35*(.5-.5*cos(beat*6.2832)),calm);
        float size=view*projectionMatrix[1][1]*2.6/max(1.,-at.z);
        float drawn=clamp(size,3.2,14.);
        gl_PointSize=drawn;
        vLight=flicker*on*min(1.,size*size/(drawn*drawn)+.4);
        if(vLight<.02)gl_Position=vec4(2.,2.,2.,1.);
      }`,fragmentShader:`
      varying float vLight;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float d=dot(q,q);
        gl_FragColor=vec4(vec3(1.,.96,.88)*vLight*(9.*exp(-d*9.)+1.1*exp(-d*2.4))*step(d,1.),1.);
      }`})
    this.group.add(this.rays);scene.add(this.group)
    void this.load()
  }
  private async load(){
    const data=await (await fetch('./models/eiffel.bin')).arrayBuffer()
    if(this.released)return
    const [vertices,indices]=new Uint32Array(data,0,2),box=new Float32Array(data,8,6)
    const packed=new Uint16Array(data,32,vertices*3),positions=new Float32Array(vertices*3)
    for(let i=0;i<positions.length;i++)positions[i]=box[i%3]+packed[i]/65535*box[3+i%3]
    const colours=new Uint8Array(data,32+vertices*6,vertices*3)
    const start=32+Math.ceil(vertices*9/4)*4
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.BufferAttribute(positions,3))
    geometry.setAttribute('color',new T.BufferAttribute(colours,3,true))
    geometry.setIndex(new T.BufferAttribute(new Uint32Array(data,start,indices),1))
    const mesh=new T.Mesh(geometry,this.iron)
    this.group.add(mesh)
    // The flashing lamps sit on the ironwork itself, evenly up its height.
    const rng=random(1889),spots:number[]=[],seeds:number[]=[],wanted=2200
    for(let tries=0;seeds.length<wanted&&tries<90000;tries++){
      const i=Math.floor(rng()*vertices)*3,h=positions[i+1]
      if(h<3||h>296)continue
      const share=(5+60*Math.exp(-h/70))/65
      if(rng()>.12+share*.9)continue
      spots.push(positions[i]*1.012,h,positions[i+2]*1.012);seeds.push(rng())
    }
    const dots=new T.BufferGeometry()
    dots.setAttribute('position',new T.Float32BufferAttribute(spots,3));dots.setAttribute('seed',new T.Float32BufferAttribute(seeds,1))
    this.points=new T.Points(dots,this.lamps)
    this.points.frustumCulled=false;this.points.renderOrder=903;this.points.visible=false
    this.count=seeds.length
    this.group.add(this.points)
  }
  /** Projectors at dusk and at night, by the light of day none. */
  glow(mode:LightMode){
    this.shared.gold.value=mode==='night'?1:mode==='dusk'?.5:0
    this.rays.visible=mode!=='day'
  }
  /** Returns the gold and the flicker the river should mirror. */
  update(d:number,time:number,mode:LightMode,height:number,calm:boolean,plain:boolean):[number,number]{
    const near=d>this.place.from-420&&d<this.place.to+700
    if(near&&!this.inView)this.arrived=time
    this.inView=near
    const on=near&&sparkling(mode,new Date().getMinutes(),time-this.arrived)
    const step=Math.min(.2,Math.max(0,time-(this.last??time)));this.last=time
    this.flash=Math.min(1,Math.max(0,this.flash+(on?step/1.2:-step/1.6)))
    this.shared.flicker.value=this.flash;this.shared.clock.value=time%(turnTime*200)
    this.lamps.uniforms.view.value=height*.5;this.lamps.uniforms.calm.value=Number(calm)
    if(this.points){
      this.points.visible=this.flash>0
      this.points.geometry.setDrawRange(0,plain?this.count>>1:this.count)
    }
    return [this.shared.gold.value,this.flash]
  }
  dispose(){
    this.released=true
    this.scene.remove(this.group)
    this.group.traverse(m=>{if(m instanceof T.Mesh||m instanceof T.Points)m.geometry.dispose()})
    this.iron.dispose();this.beam.dispose();this.lamps.dispose()
  }
}
