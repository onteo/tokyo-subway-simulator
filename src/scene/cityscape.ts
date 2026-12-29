import {airShader} from './daylight.ts'
import * as T from 'three'
import {unzip} from '../city.ts'
import {Clearance} from './clearance.ts'
import {gapAt} from './way.ts'
import {embankments} from './rivers.ts'
import {riverData,riverBuildings} from './riverside.ts'
import {Batch,random,PI,tint} from './geometry.ts'
import {streetReach} from './highway.ts'
import {canvasMap,type LightMode, type Surfaces} from './materials.ts'
import type {Course} from '../course.ts'
import {beside,crossings,gardens,kept,seine,towerAlong,type Crossing} from './seine-layout.ts'
import {clamp} from '../lines.ts'
import {paris} from '../region.ts'

type Block=[x:number,z:number,w:number,l:number,angle:number,height:number]
const tile=176
const key=(i:number,j:number)=>i+','+j
let cached:Promise<Map<string,Block[]>>|undefined
async function parse(){
  const arr:Block[]=JSON.parse(new TextDecoder().decode(await unzip('./data/buildings.bin')))
  const all=new Map<string,Block[]>()
  for(const b of arr){
    const k=key(Math.floor(b[0]/tile),Math.floor(b[1]/tile))
    if(!all.has(k))all.set(k,[])
    all.get(k)!.push(b)
  }
  return all
}
// Pane limits in pixels within each 627 px source module. The window
// openings, balcony parapets and office spandrels are different on every
// sheet. Keep four-by-four alternatives for occupancy and curtain colour.
const panes=[
  {x:[[58,112],[118,170],[316,369],[374,438],[445,500]],y:[[90,131],[269,313],[450,497]]},
  {x:[[67,124],[130,183],[358,385],[393,425],[431,481],[488,524]],y:[[81,129],[266,311],[450,497]]},
  {x:[[46,107],[113,171],[188,242],[249,305],[324,377],[383,440],[458,512],[520,579]],y:[[42,128],[219,305],[399,485],[581,623]]},
  {x:[[7,59],[66,118],[125,177],[185,242],[249,311],[318,372],[379,431],[439,496],[505,557],[565,620]],y:[[23,116],[152,244],[278,369],[403,498],[533,621]]}
]
// The drawn fronts of Paris: three storeys by three bays, and ribbon windows on the last sheet.
const parisPanes=[0,1,2,3].map(n=>n<3?{x:[[70,139],[279,348],[488,557]],y:[[36,174],[245,383],[454,592]]}
  :{x:Array.from({length:9},(_,k)=>[k*69.7+4,k*69.7+66]),y:[[45,133],[254,342],[463,551]]})
function windowLight(n:number,paris:boolean){
  const rng=random(n+8191),layout=(paris?parisPanes:panes)[n]
  // These sheets are uploaded once. Back them with a CPU canvas to keep
  // four deferred gradient draws off the first visible skyline frame.
  const map=canvasMap(1024,1024,p=>{
    p.fillStyle='#000';p.fillRect(0,0,1024,1024)
    for(let y=0;y<4;y++)for(let x=0;x<4;x++){
      p.save();p.translate(x*256,y*256);p.scale(256/(.494*1254),256/(.494*1254));p.translate(-3.762,-3.762)
      for(const [a,b] of layout.y){
        let occupied=false,tone=''
        for(const [i,[l,r]] of layout.x.entries()){
          if(i===0||i%2===0||rng()<.31){
            occupied=rng()<(n>1?.39:.57)
            tone=n>1?(rng()<.31?'#ffda94':'#c5dfef'):(rng()<.28?'#e4eff8':'#ffd28a')
          }
          if(paris){
            // Homes: about a third are lit, nearly all by warm lamps, some behind curtains.
            occupied=rng()<(n===3?.24:.36)
            tone=['#ffc67a','#ffb968','#ffd9a0','#ffcf8c','#f4e6cf'][rng()*5|0]
          }
          if(!occupied)continue
          const height=b-a
          const shade=rng()>.78?rng()*.57*height:0
          const glow=p.createLinearGradient(0,a,0,b)
          glow.addColorStop(0,tone);glow.addColorStop(.5,tone+'df');glow.addColorStop(1,tone+'79')
          p.globalAlpha=.47+rng()*.5
          p.fillStyle=glow;p.fillRect(l,a+shade,r-l,height-shade)
          p.fillStyle=tone+'63';p.fillRect(l,a,r-l,shade)
          if(!paris&&n<2&&rng()>.32){
            for(let j=0;j<6;j++){p.fillStyle='#44271044';p.fillRect(l+j*(r-l)/6,a,3,height)}
          }
          if(!paris&&n>=2&&shade<4){p.fillStyle='#fcfffc';p.fillRect(l+7,a+14,r-l-14,3)}
          if(paris&&n<3){
            // Sash bars and the iron balconet stand dark against the light.
            p.globalAlpha=.8;p.fillStyle='#0d0b08'
            p.fillRect((l+r)/2-2,a,4,height)
            for(const v of [.3,.64])p.fillRect(l,a+height*v,r-l,3)
            p.globalAlpha=.6;p.fillRect(l,b-36,r-l,36)
            continue
          }
          if(!paris&&i%3===1&&rng()>.58){p.fillStyle='#151921b3';p.fillRect(l+3,b-height*.27,(r-l)*.53,height*.27)}
        }
      }
      p.restore()
    }
  },true)
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}
function facade(kit:Surfaces,n:number,mode:LightMode){
  const id='facade'+n+mode
  if(kit.has(id))return id
  const night=mode==='night',day=mode==='day'
  const tex=kit.facades
  // The window pattern depends on the facade, not the sun. Only its
  // emissive intensity changes between dusk and night.
  const other='facade'+n+(night?'dusk':'night')
  const shared=kit.has(other)?(kit.material(other) as T.MeshStandardMaterial).emissiveMap:null
  const lit=day?undefined:shared??kit.keep(windowLight(n,paris))
  const mat=new T.MeshStandardMaterial({map:tex,roughness:n===3?.27:.78,metalness:n===3?.26:.03})
  if(lit){mat.emissiveMap=lit;mat.emissive.set(0xfff8ec);mat.emissiveIntensity=night?1.62:.42}
  // The four regions differ only by uniforms. Share the GL program.
  mat.customProgramCacheKey=()=> 'city-uv4'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.keyDirection=kit.daylight.uniforms.keyDirection
    shader.uniforms.airScatter=kit.daylight.uniforms.airScatter
    shader.uniforms.region={value:new T.Vector2((n%2)*.5,n<2?.5:0)}
    shader.uniforms.floorLevel=floorLevel
    shader.uniforms.moduleSize={value:new T.Vector2(n===3?18:11,n===3?18.5:10)}
    shader.vertexShader='uniform vec2 moduleSize;\nuniform float floorLevel;\nvarying float vFoot;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec2 scale=vec2(abs(normal.x)>.4 ? length(instanceMatrix[2].xyz) : length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
        vMapUv=uv*max(vec2(1.),floor(scale/moduleSize+.45));
        float storey=length(instanceMatrix[1].xyz),foot=instanceMatrix[3].y-.5*storey+${sunk};
        vFoot=instanceMatrix[3].y+position.y*storey-max(foot,floorLevel);
        vec2 buildingSeed=fract(instanceMatrix[3].xz*vec2(.17317,.0912));
        if(buildingSeed.y>.5)vMapUv.x=-vMapUv.x;
        #ifdef USE_EMISSIVEMAP
          vEmissiveMapUv=(vMapUv+floor(buildingSeed*4.))*.25;
        #endif
      #endif
    `)
    shader.fragmentShader=airShader+'\nuniform vec2 region;\nvarying float vFoot;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 uvRect=region+.003+fract(vMapUv)*.494;
      vec4 building=textureGrad(map,uvRect,dFdx(vMapUv)*.494,dFdy(vMapUv)*.494);
      diffuseColor*=building;
      diffuseColor.rgb*=1.-${cornerShade}*exp(-.62*max(vFoot,0.));
    `).replace('#include <fog_fragment>',`
      #ifdef USE_FOG
        vec3 ray=normalize((vec4(-vViewPosition,0.)*viewMatrix).xyz);
        float veil=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,airColour(fogColor,ray),veil);
      #endif
    `)
  }
  return kit.set(id,mat)
}
/** Zinc mansard of a Paris roof: standing seams, and a dormer over every second bay. */
function mansard(kit:Surfaces){
  if(kit.has('mansard'))return 'mansard'
  const map=kit.keep(canvasMap(512,256,(p,w,h)=>{
    const rng=random(77)
    p.fillStyle='#aeb4b8';p.fillRect(0,0,w,h)
    for(let x=0;x<w;x+=18){
      const v=rng()
      p.fillStyle=`rgba(${v<.5?'50,58,66':'232,236,238'},${.05+rng()*.13})`;p.fillRect(x,0,18,h)
      p.fillStyle='rgba(40,46,52,.42)';p.fillRect(x,0,2,h);p.fillStyle='rgba(255,255,255,.3)';p.fillRect(x+2,0,2,h)
    }
    for(let k=0;k<30;k++){
      const x=rng()*w,g=p.createLinearGradient(0,0,0,h)
      g.addColorStop(0,'rgba(60,62,60,.22)');g.addColorStop(1,'rgba(60,62,60,0)');p.fillStyle=g;p.fillRect(x,0,3+rng()*12,h)
    }
    for(const x of [64,234,404]){
      p.fillStyle='rgba(30,34,38,.35)';p.fillRect(x+50,54,12,h-54)
      p.fillStyle='#d9d1bd';p.fillRect(x-4,44,58,h-44)
      p.fillStyle='#7d858b';p.beginPath();p.moveTo(x-12,48);p.lineTo(x+25,20);p.lineTo(x+62,48);p.fill()
      p.fillStyle='#2b363f';p.fillRect(x+6,72,38,h-92)
      p.fillStyle='#ece7da';p.fillRect(x+23,72,4,h-92);p.fillRect(x+6,140,38,4)
    }
    p.fillStyle='rgba(30,34,38,.4)';p.fillRect(0,h-10,w,10)
  }))
  map.wrapS=T.RepeatWrapping
  const mat=new T.MeshStandardMaterial({map,roughness:.62,metalness:.12})
  mat.customProgramCacheKey=()=>'mansard'
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        // One sheet spans three bays, eleven metres. The top is bare zinc.
        float broad=abs(normal.x)>.4?length(instanceMatrix[2].xyz):length(instanceMatrix[0].xyz);
        vMapUv=abs(normal.y)>.5?vec2(uv.x*.02+.02,.97):vec2(uv.x*max(1.,floor(broad/11.+.45)),uv.y);
      #endif`)
  }
  return kit.set('mansard',mat)
}
// How strongly the corner between a wall and the ground is shaded, and the
// depth of a building's foot below the street strip beside the line.
const cornerShade=.62,sunk=.34
const plinth=tint(0x696665,1-cornerShade)
const plan=new T.Matrix4(),mark=new T.Color()
// The wide floor travels with the train. Where it is higher than the street,
// or where no street strip reaches a building, it is the visible ground.
const floorLevel={value:-1e4}
const footprint=new T.PlaneGeometry().rotateX(-PI/2)
/** Soft contact shade on the ground around a building's plan rectangle.
 * It depends on neither shadow maps nor ambient occlusion, which both end
 * short of the first row of houses. The unit rectangle carries the plan size
 * in its matrix. Red marks a street strip, green is the reach in metres. */
function contact(kit:Surfaces){
  if(kit.has('footing'))return 'footing'
  const {keyDirection,airScatter}=kit.daylight.uniforms
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,fog:true,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),keyDirection,airScatter,floorLevel},
    vertexShader:`
      uniform float floorLevel;
      varying vec2 vSpot;varying vec3 vRay;
      flat varying vec3 vPlan;
      void main(){
        vec2 size=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
        float reach=instanceColor.g;
        vSpot=position.xz*(size+2.*reach);
        vPlan=vec3(size*.5,reach);
        vec4 at=instanceMatrix*vec4(vSpot.x/size.x,0.,vSpot.y/size.y,1.);
        at.y=max(at.y-(1.-instanceColor.r)*1e4,floorLevel+.035);
        vRay=at.xyz-cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*at;
      }`,
    fragmentShader:airShader+`
      uniform vec3 fogColor;uniform float fogDensity;
      varying vec2 vSpot;varying vec3 vRay;
      flat varying vec3 vPlan;
      void main(){
        float edge=max(0.,1.-length(max(abs(vSpot)-vPlan.xy,0.))/vPlan.z);
        float veil=1.-exp(-fogDensity*fogDensity*dot(vRay,vRay));
        gl_FragColor=vec4(airColour(fogColor,normalize(vRay))*veil,${cornerShade}*edge*edge);
      }`})
  return kit.set('footing',mat)
}
export class Skyline{
  private all=new Map<string,Block[]>()
  private rivers:Crossing[]=[]
  private land?:ReturnType<typeof embankments>
  private distant:[...Block,number][]=[]
  private horizon?:Batch
  private farKey=''
  private built=new Map<string,Batch>()
  private last=''
  private scene:T.Scene
  private kit:Surfaces
  private c:Course
  private floor?:T.Mesh
  private envelope!:Clearance
  private gravelUploads=0
  private facadeUploaded=false
  private nextUpload=-Infinity
  constructor(scene:T.Scene,kit:Surfaces,c:Course){this.scene=scene;this.kit=kit;this.c=c}
  async load(){
    if(!this.c.track.zones.some(z=>!z[1]))return
    this.envelope=new Clearance(this.c)
    if(this.c.line.code==='M1A'||this.c.line.code==='L6'){
      // Paris: even ranks of six and seven storey blocks, and none standing in the Seine.
      const rng=random(3401)
      this.rivers=crossings(this.c)
      const put=(block:Block,near:boolean)=>{
        if(!near){this.distant.push([...block,0]);return}
        const id=key(Math.floor(block[0]/tile),Math.floor(block[1]/tile))
        if(!this.all.has(id))this.all.set(id,[])
        this.all.get(id)!.push(block)
      }
      for(let d=0;d<this.c.length;d+=27){
        if(this.c.tunnel(d)&&this.c.tunnel(d+350)&&this.c.tunnel(d-350))continue
        const i=this.c.nearest(d).i
        for(const side of [-1,1])for(const row of paris?[34,58,84,112,148,194,242,315,419,534]:[48,79,111,148,194,242,315,419,534,720]){
          if(rng()<(paris?.1:i>=16?.56:.16))continue
          const p=this.c.place(d+6*rng(),side*(row+rng()*6))
          const h=paris?19+Math.floor(3*rng())*3:i>=16?6+10*rng():9+Math.floor(7*rng())*3+(rng()<.05?38:0)
          const block:Block=[Math.round(p.x),Math.round(p.z),paris?20+rng()*8:15+rng()*10,13+rng()*10,Math.round(-p.yaw*1000),h]
          if(this.rivers.some(q=>kept(q,block[0],block[1],30)))continue
          put(block,row<300)
        }
      }
      for(const q of this.rivers)this.riverFronts(q,rng,put)
      return
    }
    const [all,sky]=await Promise.all([cached??=parse().catch(e=>{cached=undefined;throw e}),unzip('./data/sky.bin')])
    this.all=all;this.distant=JSON.parse(new TextDecoder().decode(sky))
    if(this.c.line.code==='T'){
      for(const building of riverBuildings(await riverData()))this.distant.push([...building,1])
    }
  }
  /** The houses that face the Seine from behind its quays, those around the gardens of the tower,
   *  and the far ranks where the river turns out of sight. */
  private riverFronts(q:Crossing,rng:()=>number,put:(block:Block,near:boolean)=>void){
    const cs=Math.cos(q.yaw),sn=Math.sin(q.yaw)
    const add=(along:number,across:number,w:number,l:number)=>{
      const x=q.x+along*cs-across*sn,z=q.z-along*sn-across*cs
      const block:Block=[Math.round(x),Math.round(z),w,l,Math.round(-q.yaw*1000),19+Math.floor(3*rng())*3]
      // Leave the line's own corridor open wherever it runs above the ground.
      const d=this.alongside(x,z),p=this.c.frame(d)
      if(!this.c.tunnel(d)&&Math.hypot(p.x-x,p.z-z)<27)return
      put(block,Math.abs(along)<340&&Math.abs(across)<q.half+260)
    }
    for(const bank of [-1,1])for(let a=-seine.length+12;a<seine.length;a+=24.4){
      const green=q.tower?.bank===bank&&Math.abs(a*q.tower.side-towerAlong)<gardens.half+14
      if(Math.abs(a)<27||green||rng()<.05)continue
      add(a,bank*(q.half+seine.back+11.5+rng()*.8),23.6,19+rng()*3)
    }
    for(const end of [-1,1])for(let o=-q.half-30;o<=q.half+30;o+=24.4)add(end*(seine.length+60),o,20,24)
    if(q.tower)for(const u of [-1,1])for(let o=seine.back+38;o<gardens.deep;o+=24.4)
      add(q.tower.side*towerAlong+u*(gardens.half+16),q.tower.bank*(q.half+o),19+rng()*2,23.6)
  }
  prepare(mode:LightMode){
    if(!this.all.size)return
    if(!this.floor){
      this.floor=new T.Mesh(new T.PlaneGeometry(3800,3800),new T.MeshStandardMaterial({color:0x434a47,roughness:.9}))
      this.floor.rotation.x=-PI/2;this.floor.visible=false;this.scene.add(this.floor)
    }
    const sample=new Batch(this.c,this.kit,'Facade materials')
    for(let n=0;n<4;n++)sample.block(facade(this.kit,n,mode),0,0,0,1,1,1)
    if(paris)sample.block(mansard(this.kit),0,0,0,1,1,1)
    // The approach to a cutting can be the first instanced concrete wall.
    // Its shader differs from the swept tunnel lining. Include it in the
    // existing hidden compilation sample, before the first visible section.
    if(this.kit.has('cement'))sample.block('cement',0,0,0,1,1,1)
    sample.add(footprint,contact(this.kit),plan.identity(),mark.setRGB(1,1,0))
    sample.group.visible=false
    this.scene.add(sample.finish().group)
    return sample
  }
  /** Spread the first outdoor texture uploads over separate frames. The
   * ballast enters the track buffer first, then the buildings at 335 m.
   * Keep at most two extra sheets ready ahead of each group. Jumping past
   * this preparation never delays the normal draw or changes its range. */
  primeApproach(d:number,mode:LightMode,renderer:Pick<T.WebGLRenderer,'initTexture'>){
    if(d<this.nextUpload)return
    if(!this.c.tunnel(d)){this.nextUpload=Infinity;return}
    this.nextUpload=d+5
    if(this.gravelUploads<2&&!this.c.tunnel(d+580)){
      const stone=this.kit.has('stone')&&this.kit.material('stone')
      if(stone instanceof T.MeshStandardMaterial){
        const map=this.gravelUploads===0?stone.map:stone.normalMap
        this.gravelUploads++
        if(map)renderer.initTexture(map)
        return
      }
      this.gravelUploads=2
    }
    if(this.c.tunnel(d+450))return
    if(!this.facadeUploaded){
      renderer.initTexture(this.kit.facades)
      this.facadeUploaded=true
    }else if(mode!=='day'){
      const mat=this.kit.material(facade(this.kit,0,mode))
      if('emissiveMap' in mat&&mat.emissiveMap)renderer.initTexture(mat.emissiveMap)
      this.nextUpload=Infinity
    }
  }
  private distanceBlocks(cx:number,cz:number,mode:LightMode){
    const k=key(Math.floor(cx/580),Math.floor(cz/580))+mode
    if(k===this.farKey)return
    this.farKey=k
    this.horizon?.dispose()
    const b=this.horizon=new Batch(this.c,this.kit,'Tokyo skyline')
    const colors=[0xedeef1,0xcac1b5,0xe2d6c9,0xbcb8aa,0xbac2c5].map(v=>new T.Color(v))
    const paint=new T.Color(),types:string[]=[]
    for(const block of this.distant){
      const x=block[0],y=block[1]
      if((x-cx)**2+(y-cz)**2>2480**2)continue
      const [,,w,l,azimuth,h,ground]=block
      const type=h>34?3:h>17?2:h>10?1:0
      const id=types[type]??=facade(this.kit,type,mode)
      const ink=(Math.imul(x,43271)^Math.imul(y,41293))>>>0
      paint.copy(colors[ink%colors.length]).multiplyScalar(.68+(ink%300)*.001)
      const extension=x>6630&&x<10940&&y>-340&&y<3630?4:24
      const bottom=Math.max(ground-extension,this.envelope.floor(x,y,w,l,azimuth*.001))
      const high=ground+h
      if(high>bottom+.18)b.block(id,x,(high+bottom)*.5,y,w,high-bottom,l,paint,-azimuth*.001)
      if(paris)b.block(mansard(this.kit),x,high+1.4,y,w-1.2,2.8,l-1.2,0xb4bbc0,-azimuth*.001)
    }
    this.scene.add(b.finish().group)
    this.horizon.group.traverse(o=>{o.castShadow=false;o.receiveShadow=false})
  }
  update(d:number,mode:LightMode){
    if(!this.all.size)return
    const p=this.c.frame(d)
    const i=Math.floor(p.x/tile),j=Math.floor(p.z/tile)
    const active=!this.c.tunnel(d)||!this.c.tunnel(d+335)||!this.c.tunnel(d-335)
    if(active)this.distanceBlocks(p.x,p.z,mode)
    if(this.horizon)this.horizon.group.visible=active
    if(this.floor){
      this.floor.position.set(p.x,this.ground(d,p.y),p.z)
      floorLevel.value=this.floor.position.y
    }
    const k=key(i,j)+mode+active
    if(k===this.last)return
    if(!this.last.includes(mode)){
      for(const b of this.built.values())b.dispose()
      this.built.clear()
    }
    this.last=k
    const need=new Set<string>()
    if(active){
      this.floor!.position.set(p.x,this.ground(d,p.y),p.z)
      for(let a=i-3;a<=i+3;a++)for(let z=j-3;z<=j+3;z++){
        const id=key(a,z)
        need.add(id)
        if(this.built.has(id))continue
        const buildings=this.all.get(id)
        const b=new Batch(this.c,this.kit,'City '+id)
        const rng=random(a*27217+z*19183)
        if(buildings)for(const [x,y,w,l,yaw,height] of buildings){
          const area=w*l
          const h=height||Math.min(72,Math.round((area>160?2+rng()*Math.sqrt(area)/4:1+rng()*2)*3.1))
          const type=paris?(rng()<.025?3:rng()*3|0):h<=8?0:h<16?1:h<34?2:3
          const at=this.alongside(x,y),datum=this.c.surfaceLevel(at)-.4
          const low=this.envelope.floor(x,y,w+.2,l+.23,yaw*.001)
          const depth=Math.min(54,datum-low)
          const paint=this.c.line.code==='L6'?tint([0xffffff,0xf6efe2,0xfff6e6,0xefe6d6][rng()*4|0],.84+rng()*.16):tint([0xd2d6d3,0xffeddf,0xcec8b9,0xe9ded4][rng()*4|0],.57+rng()*.47)
          const bottom=Math.max(datum,low),top=h+datum
          if(top<bottom+.2)continue
          if(depth>0)b.block('base',x,datum+.015-depth*.5,y,w-.03,depth+.03,l-.03,plinth,-yaw*.001)
          b.block(facade(this.kit,type,mode),x,(top+bottom)*.5,y,w,top-bottom,l,paint,-yaw*.001)
          this.settle(b,x,y,w,l,-yaw*.001,clamp(2.4+h*.13,3,6),at)
          b.block('base',x,h+datum,y,w+.2,.27,l+.23,0x808381,-yaw*.001)
          if(paris&&type<3){
            // Zinc mansard set back behind the cornice, and the brick chimney stacks of the party walls.
            b.block(mansard(this.kit),x,h+datum+1.5,y,w-1.2,2.9,l-1.2,[0xb9c0c5,0xcdd2d4,0xa6aeb4][rng()*3|0],-yaw*.001)
            b.block('base',x,h+datum+3,y,w-4.4,.3,l-4.4,0x5d656b,-yaw*.001)
            const turn=-yaw*.001,cos=Math.cos(turn),sin=Math.sin(turn)
            for(const u of [-1,1]){const off=u*(w*.5-.7);b.block('base',x+cos*off,h+datum+3.3,y-sin*off,.7,1.5,2.2,[0x8b7464,0xa89a84,0x7d6a5e][rng()*3|0],turn)}
            continue
          }
          if(w>4&&l>5)b.block('base',x,h+datum+.8,y,Math.min(4,w*.33),1.6,Math.min(4,l*.52),0x9b9e9e,-yaw*.001)
        }
        this.built.set(id,b.finish());this.scene.add(b.group)
      }
    }
    if(this.floor)this.floor.visible=active
    for(const [key,b] of this.built)if(!need.has(key)){b.dispose();this.built.delete(key)}
  }
  /** The wide floor: under the river bed and the tunnels near water, elsewhere below the rails. In Paris the
   * streets are level, so it never rises above them. */
  private ground(d:number,y:number){
    if(this.c.line.code==='L6'){
      const river=beside(this.rivers,d)
      if(river)return river.bed
      return Math.min(y-8.4,this.c.surfaceLevel(d)-.35)
    }
    return this.c.track.water?.some(([a,b])=>a-225<d&&d<b+220)?Math.min(-5,y-10):y-8.4
  }
  /** Distance along the line of the mapped track vertex nearest a building. */
  private alongside(x:number,y:number){
    let best=Infinity,nearest=0
    for(const p of this.c.track.path){
      const r=(p[0]-x)**2+(p[1]-y)**2
      if(r<best){best=r;nearest=p[2]}
    }
    return nearest
  }
  /** Lay the contact shade on the ground a building stands on: the street
   * strip beside the line with its gradient, or else the travelling floor. */
  private settle(b:Batch,x:number,y:number,w:number,l:number,yaw:number,reach:number,d:number){
    const c=this.c,cs=Math.cos(yaw),sn=Math.sin(yaw)
    let p=c.frame(d)
    for(let n=0;n<2;n++){d+=(x-p.x)*p.dx+(y-p.z)*p.dz;p=c.frame(d)}
    const across=(p.dx*(y-p.z)-p.dz*(x-p.x))*c.opposingSide
    const half=(Math.abs(cs*p.dz+sn*p.dx)*w+Math.abs(sn*p.dz-cs*p.dx)*l)*.5
    const strip=c.line.code==='M1A'?streetReach:27.8+(across>0?gapAt(c,d):0)
    const paved=!c.tunnel(d)&&Math.abs(across)-half<strip&&!c.track.water?.some(([q,r])=>d>q-10&&d<r+10)
    const slope=(c.surfaceLevel(d+15)-c.surfaceLevel(d-15))/30
    plan.set(
      w*cs,0,l*sn,x,
      w*slope*(cs*p.dx-sn*p.dz),1,l*slope*(sn*p.dx+cs*p.dz),c.surfaceLevel(d)-.015,
      -w*sn,0,l*cs,y,
      0,0,0,1)
    b.add(footprint,contact(this.kit),plan,mark.setRGB(Number(paved),reach,0))
    // An embankment covers the street strip. Shade the part of the building
    // on it, fading out before the land drops back to the street.
    for(const {middle:m,top,near,far} of this.land??=embankments(c)){
      if(Math.abs((y-m.z)*m.dx-(x-m.x)*m.dz)>1000)continue
      const offset=(x-m.x)*m.dx+(y-m.z)*m.dz,bank=Math.sign(offset)
      const wide=Math.abs(cs*m.dx-sn*m.dz)>.7071,size=wide?w:l
      const from=Math.max(Math.abs(offset)-size*.5,near),to=Math.min(Math.abs(offset)+size*.5,far-reach)
      if(to<from+.5)continue
      const ax=wide?cs:sn,ay=wide?-sn:cs
      const shift=((from+to)*.5-Math.abs(offset))*bank*Math.sign(ax*m.dx+ay*m.dz)
      const ww=wide?to-from:w,ll=wide?l:to-from
      plan.set(ww*cs,0,ll*sn,x+ax*shift,0,1,0,top+.04,-ww*sn,0,ll*cs,y+ay*shift,0,0,0,1)
      b.add(footprint,contact(this.kit),plan,mark.setRGB(1,reach,0))
    }
  }
  dispose(){
    this.horizon?.dispose()
    for(const b of this.built.values())b.dispose()
    if(this.floor){this.floor.removeFromParent();this.floor.geometry.dispose();(this.floor.material as T.Material).dispose()}
  }
}
