import * as T from 'three'
import {canvasMap} from './materials.ts'

type Ctx=CanvasRenderingContext2D
const random=(seed:number)=>()=>(seed=seed*16807%2147483647)/2147483647
/** Draw something at (x,y) again on the far sides, so that the sheet tiles. */
const wrap=(p:Ctx,w:number,h:number,x:number,y:number,rx:number,ry:number,draw:()=>void)=>{
  for(const dx of [0,-w,w])for(const dy of [0,-h,h]){
    if(x+dx+rx<0||x+dx-rx>w||y+dy+ry<0||y+dy-ry>h)continue
    p.save();p.translate(x+dx,y+dy);draw();p.restore()
  }
}
function blots(p:Ctx,w:number,h:number,rng:()=>number,n:number,r:[number,number],colours:string[],alpha:number,stretch=1){
  for(let i=0;i<n;i++){
    const size=r[0]+rng()*(r[1]-r[0]),colour=colours[rng()*colours.length|0],a=alpha*(.4+rng()*.6)
    wrap(p,w,h,rng()*w,rng()*h,size,size*stretch,()=>{
      p.scale(1,stretch)
      const g=p.createRadialGradient(0,0,0,0,0,size)
      g.addColorStop(0,`rgba(${colour},${a})`);g.addColorStop(1,`rgba(${colour},0)`)
      p.fillStyle=g;p.fillRect(-size,-size,size*2,size*2)
    })
  }
}
const tiled=(map:T.CanvasTexture)=>{map.wrapS=map.wrapT=T.RepeatWrapping;return map}
/** Cut limestone of the quay walls: 12 by 6 metres, blocks in uneven courses. */
export const ashlar=()=>tiled(canvasMap(1024,512,(p,w,h)=>{
  const rng=random(5113)
  p.fillStyle='#b9b09b';p.fillRect(0,0,w,h)
  const courses=[40,34,46,38,44,36,48,40,34,44,38,70]
  let y=0
  for(const [k,tall] of courses.entries()){
    let x=-rng()*90
    const first=x
    while(x<w+first){
      const long=Math.min(62+rng()*84,w+first-x),last=w+first-x-long<50?w+first-x:long
      const tone=(rng()-.5)*34,warm=(rng()-.5)*12
      p.fillStyle=`rgb(${190+tone+warm|0},${181+tone|0},${160+tone-warm|0})`
      for(const o of [0,w]){
        p.fillRect(x+o+1.6,y+1.6,last-3.2,tall-3.2)
        // A lit upper edge and a shaded lower one: the faces stand a little proud.
        p.fillStyle='rgba(255,250,232,.28)';p.fillRect(x+o+2,y+2,last-4,2)
        p.fillStyle='rgba(60,50,36,.3)';p.fillRect(x+o+2,y+tall-4.4,last-4,2.4)
        p.fillStyle=`rgb(${190+tone+warm|0},${181+tone|0},${160+tone-warm|0})`
      }
      x+=last
    }
    y+=tall
    void k
  }
  for(let i=0;i<9000;i++){
    p.fillStyle=rng()<.5?'rgba(255,250,235,.09)':'rgba(56,46,32,.1)'
    p.fillRect(rng()*w,rng()*h,1+rng()*4,1+rng()*2)
  }
  blots(p,w,h,rng,46,[18,90],['70,62,48','92,84,62','226,216,192'],.2)
  // Damp and soot running down from the joints.
  for(let i=0;i<54;i++){
    const wide=3+rng()*15,long=50+rng()*190,x=rng()*w,top=rng()*h,a=.07+rng()*.15
    wrap(p,w,h,x,top+long/2,wide,long/2,()=>{
      const g=p.createLinearGradient(0,-long/2,0,long/2)
      g.addColorStop(0,`rgba(52,46,36,${a})`);g.addColorStop(1,'rgba(52,46,36,0)')
      p.fillStyle=g;p.fillRect(-wide/2,-long/2,wide,long)
    })
  }
}))
/** Granite setts and flags of the quays: four metres square. */
export const setts=()=>tiled(canvasMap(512,512,(p,w,h)=>{
  const rng=random(911)
  p.fillStyle='#7d786c';p.fillRect(0,0,w,h)
  const rows=22,cell=w/20
  for(let j=0;j<rows;j++)for(let i=0;i<20;i++){
    const tone=(rng()-.5)*44,x=(i+(j%2)*.5)*cell,y=j*h/rows
    p.fillStyle=`rgb(${168+tone|0},${162+tone|0},${148+tone|0})`
    for(const o of [0,-w])p.fillRect(x+o+1.3,y+1.3,cell-2.6,h/rows-2.6)
  }
  for(let i=0;i<5200;i++){
    p.fillStyle=rng()<.5?'rgba(255,252,240,.09)':'rgba(40,36,28,.12)'
    p.fillRect(rng()*w,rng()*h,1+rng()*3,1+rng()*2)
  }
  blots(p,w,h,rng,34,[16,80],['50,46,38','206,198,178'],.17)
}))
/** Grain without a visible pattern, for tarmac, gravel and grass: tinted by vertex colour. */
export const grain=(seed:number,contrast:number,blades=false)=>tiled(canvasMap(512,512,(p,w,h)=>{
  const rng=random(seed)
  p.fillStyle='#c4c4c4';p.fillRect(0,0,w,h)
  blots(p,w,h,rng,70,[14,110],['120,116,104','240,240,226'],contrast)
  for(let i=0;i<16000;i++){
    const light=rng()<.5
    p.fillStyle=light?`rgba(255,255,240,${contrast*.75})`:`rgba(34,36,26,${contrast*.75})`
    p.fillRect(rng()*w,rng()*h,1+rng()*1.6,blades?2+rng()*6:1+rng()*2)
  }
}))
/** Vertex coloured, textured surfaces of the riverside. A slow variation across tens of metres,
 *  in place, keeps the sheets from being seen to repeat. */
export function weathered(map:T.Texture|null,strength:number){
  const mat=new T.MeshLambertMaterial({map,vertexColors:true})
  mat.customProgramCacheKey=()=>'riverside-weather'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.weather={value:strength}
    shader.vertexShader='varying vec3 vPlace;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vPlace=(instanceMatrix*vec4(position,1.)).xyz;
      #else
        vPlace=position;
      #endif`)
    shader.fragmentShader=`varying vec3 vPlace;uniform float weather;
      float spot(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float drift(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(spot(i),spot(i+vec2(1,0)),f.x),mix(spot(i+vec2(0,1)),spot(i+vec2(1,1)),f.x),f.y);}
      `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 ground=vPlace.xz+vPlace.y*vec2(.4,.9);
      float slow=drift(ground*.071)*.6+drift(ground*.43)*.4;
      diffuseColor.rgb*=1.+weather*(slow-.5)*2.;`)
  }
  return mat
}
/** A soft round spot of light. */
export const spotlight=()=>canvasMap(64,64,p=>{
  p.fillStyle='#000';p.fillRect(0,0,64,64)
  const g=p.createRadialGradient(32,32,0,32,32,32)
  g.addColorStop(0,'#ffffff');g.addColorStop(.25,'rgba(255,255,255,.55)');g.addColorStop(.6,'rgba(255,255,255,.13)');g.addColorStop(1,'rgba(255,255,255,0)')
  p.fillStyle=g;p.fillRect(0,0,64,64)
})
