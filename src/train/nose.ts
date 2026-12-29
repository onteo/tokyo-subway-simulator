import {paris} from '../region.ts'
import type { TrainSpec } from './fleet'
import {
  CoachMesh, decal, alloy, chrome, clamp, gel, glassNote, glyph, ink, led, light, mix, opal, unlitOpal, paint, pane, rubber, sides,
  trim, type Finish, type Surface, type V
} from './geometry'
import { painted, type CarSpace } from './shell'
import {placard} from './printing'

interface FaceStyle {
  width:number
  curve:number
  rake:number
  /** Outer limits of the center escape door, measured on the mask. */
  seams:[number,number]
}
const oval:FaceStyle={width:.926,curve:.207,rake:.058,seams:[-.114,.446]}
const styles:Record<string,FaceStyle>={
  M1A:{width:.983,curve:.223,rake:.025,seams:[-.66,.66]},
  // Paris: one raked windscreen across the whole front, as on the MP 89.
  G:paris?{width:.997,curve:.2,rake:.5,seams:[.99,.99]}:{width:.997,curve:.256,rake:.013,seams:[-.067,.514]},
  M:{width:.966,curve:.202,rake:.09,seams:[-.085,.509]},
  H:{width:.988,curve:.20,rake:.055,seams:[-.059,.474]},
  T:{width:.93,curve:.14,rake:.058,seams:[-.107,.449]},
  C:{width:.929,curve:.178,rake:.096,seams:[-.085,.436]},
  Y:oval,F:oval,Z:oval,
  N:{width:.976,curve:.188,rake:.048,seams:[-.086,.462]},
  A:{width:.912,curve:.131,rake:.174,seams:[.24,.995]},
  I:{width:.922,curve:.023,rake:.013,seams:[-.034,.535]},
  S:{width:.941,curve:.067,rake:.04,seams:[.431,.996]},
  E:{width:.996,curve:.263,rake:.019,seams:[.305,.993]}
}
type Profile=(x:number)=>number
export const drivingSide=(f:TrainSpec)=>f.code==='E'?-1:1
const maskBlack=0x151c25
const undercoat=0x080d13
const brightMetal=0xc9d1d1
const darkMetal=0x444b50

/** A 12-600 series light pocket. The sheet metal stops at a capsule-shaped
 * opening. Its folded lip, rubber seal, reflectors and lenses sit behind it. */
function oedoPocket(m:CoachMesh,S:(depth?:number)=>Surface,side:number,
                   b:number,low:Profile,band:number,rear:boolean){
  const cx=side*.927,cy=b-.022,base=b-.225
  const size=m.detailed?36:16
  const section=(extent:number,r:number,rise:number,depth:number,u:number,q:number):V=>{
    const dx=extent*Math.sin((u-.5)*Math.PI)
    const round=Math.max(0,Math.abs(dx)-extent+r)
    const edge=Math.sqrt(Math.max(0,r*r-round*round))
    return S(depth)(cx+dx,cy+rise+q*edge)
  }
  const pocket:Finish=[.267,.12,.477,1]
  const shadow:Finish=[.31,.08,.24,1]
  for(const q of sides){
    const edge=(u:number)=>section(.239,.132,0,0,u,q)
    m.patch(paint,band,(u,v)=>{
      const pt=edge(u)
      const x=-pt[0]
      return S()(x,mix(pt[1],q<0?base:low(x),v))
    },size,2)
    const arc=(extent:number,r:number,rise:number,depth:number)=>{
      const path:V[]=[]
      for(let j=0;j<=size;j++)path.push(section(extent,r,rise,depth,j/size,q))
      return path
    }
    const mouth=arc(.239,.132,0,0)
    const bevel=arc(.232,.125,.001,.003)
    const inner=arc(.205,.101,.008,-.041)
    const seal=arc(.193,.089,.011,-.052)
    const back=arc(.185,.082,.011,-.059)
    m.loft(pocket,0xe8588f,mouth,bevel)
    m.loft(q<0?pocket:shadow,q<0?0xe34383:0x831b4e,bevel,inner)
    m.loft(paint,0x68253e,inner,seal)
    m.loft(rubber,0x13171d,seal,back)
    const mid=back.map(([x]):V=>S(-.062)(-x,cy+.011))
    m.loft(trim,0x272c34,back,mid)
  }
  for(const q of sides){
    const x=cx+q*side*.078,y=cy+.011
    const lit=rear?q>0:q<0
    const axis=(depth:number)=>S(depth)(x,y)
    const n=m.detailed?24:12
    m.rod(rubber,0x0d1216,axis(-.076),axis(-.047),.077,n)
    m.rod(chrome,0xd4d6dc,axis(-.048),axis(-.037),.069,n,.064)
    m.rod(trim,0x4b525b,axis(-.036),axis(-.029),.06,n)
    m.rod(lit?led:gel,lit?(rear?0xfc1527:0xfffaf2):0x69717a,axis(-.028),axis(-.02),.055,n,.051)
    if(m.detailed){
      for(let i=-3;i<=3;i++){
        const a=Math.sqrt(.048**2-(i*.012)**2)*.707,h=i*.0085
        m.rod(lit?light:trim,lit?(rear?0xff2630:0xfff7ec):0x2a323b,
          [axis(-.019)[0]-a+h,y-a-h,axis(-.019)[2]],
          [axis(-.019)[0]+a+h,y+a-h,axis(-.019)[2]],.003,5)
      }
    }
  }
}

/** Actual apertures are cut between the sill, pillars and header. Every
 * layer conforms to the bodyshell, including the lights, LED masks and wipers. */
export function nose(m:CoachMesh,f:TrainSpec,g:CarSpace,rear:boolean) {
  const {code:c,body,band,accent,floor:b}=f
  const style=styles[c],h=g.half,w=h*style.width,front=-f.length/2+.135
  const sign=drivingSide(f),base=b-.225,skin=painted(f)
  const face = (x:number,y:number) => {
    const n=Math.abs(x)/h
    const corner=clamp((n-.70)/.30)
    const curve=style.curve*(.29*n*n+.23*n**6+.48*(1-Math.sqrt(1-.999*corner*corner)))
    const rake=style.rake*((y-b)/2)**2
    return front+curve+rake
  }
  const S=(depth=0):Surface=>(x,y)=>[sign*x,y,face(x,y)-depth]
  const cap=(x:number)=>g.eave+(f.height-g.eave)*Math.pow(Math.max(0,1-(x/h)**2),.29)
  const top=(x:number)=>{
    const q=Math.abs(x/w)
    switch(c) {
      case 'G':return paris?cap(x)-.05:g.eave-.007
      case 'M':return f.height-.075-.073*q*q-.273*q**9
      case 'N':return cap(x)-.118-.072*q**8
      case 'S':return cap(x)-.097-.057*q**8
      case 'I':return f.height-.119-.13*clamp((q-.913)/.087)
      case 'E':return cap(x)-.144
      default:return cap(x)-.014-.074*q**7
    }
  }
  const low=(x:number)=>{
    const q=Math.abs(x/w)
    switch(c) {
      case 'M1A':return b+.885
      case 'G':return b+(paris?.74:.586)
      case 'M':return b+.329+.19*q*q+.52*q**5
      case 'H':return b+.695+.03*q*q
      case 'T':return b+.146
      case 'C':return b+.61+.322*q*q+.113*q**6
      case 'F':case 'Y':case 'Z':return b+.677+.064*q*q+.39*q**8
      case 'N':return b+.66+.021*q*q
      case 'E':return b+.663+.011*q*q
      case 'S':return b+.73
      case 'I':return b+.023
      case 'A':return b-.153
      default:return b+.664
    }
  }
  const head=(x:number)=>c==='M1A'?b+1.986:paris?top(x)-.11:Math.min(top(x)-.057,g.eave-(c==='G'?.258:c==='M'?.174:c==='E'?.213:.217))
  const sill=(x:number)=>{
    const q=Math.abs(x/w)
    switch(c){
      case 'M1A':return b+.942
      case 'G':return b+(paris?.95:.717)
      case 'M':return b+.768+.115*q*q+.214*q**6
      case 'H':return b+.856+.034*q*q
      case 'T':return b+.747+.293*clamp((q-.61)/.399)
      case 'C':return low(x)+.072
      case 'Y':case 'Z':case 'F':return b+.909+.041*q*q+.044*q**6
      case 'A':return b+.727+.15*q*q
      case 'S':return b+.762
      case 'E':return b+.726
      default:return b+.773
    }
  }
  type Bound=Profile|number
  function strip(mat:Finish,color:number,x0:number,x1:number,y0:Bound,y1:Bound,depth=0,n=24,k=1) {
    const surface=S(depth)
    m.patch(mat,color,(u,v)=>{
      const x=mix(x0,x1,u),a=typeof y0==='number'?y0:y0(x),b=typeof y1==='number'?y1:y1(x)
      return surface(x,mix(a,b,v))
    },m.detailed?n:Math.max(2,Math.ceil(n/2)),k)
  }
  /** One window with rounded corners: painted corners flush with the mask, a
   * rolled aluminium lip, the rubber seal and the glass. They all follow one
   * outline, so every layer keeps its width and depth round the corner. */
  function roundedWindow(x0:number,x1:number,y0:number,y1:number,r:number){
    // An even number of steps puts a vertex on the diagonal of every corner.
    const turn=m.detailed?10:6,long=m.detailed?14:7,tall=4
    // Counterclockwise from the lower end of the right-hand edge.
    const edges=[[x1-r,y0+r,x1-r,y1-r,tall],[x1-r,y1-r,x0+r,y1-r,long],[x0+r,y1-r,x0+r,y0+r,tall],[x0+r,y0+r,x1-r,y0+r,long]]
    const count=2*(tall+long)+4*turn
    const rim=(u:number,inset:number):[number,number]=>{
      let at=u*count
      for(let k=0;k<4;k++){
        const [ax,ay,bx,by,n]=edges[k],last=k===3
        const straight=at<=n,arc=clamp((at-n)/turn)
        if(straight||at<=n+turn||last){
          const t=straight?at/n:1,angle=(k+(straight?0:arc))*Math.PI/2
          return [mix(ax,bx,t)+(r-inset)*Math.cos(angle),mix(ay,by,t)+(r-inset)*Math.sin(angle)]
        }
        at-=n+turn
      }
      return [x1,y0+r]
    }
    const ring=(mat:Finish,color:number,i0:number,d0:number,i1:number,d1:number)=>
      m.patch(mat,color,(u,v)=>S(mix(d0,d1,v))(...rim(u,mix(i0,i1,v))),count,1)
    for(const dx of sides)for(const dy of sides){
      const cx=dx>0?x1-r:x0+r,cy=dy>0?y1-r:y0+r
      m.patch(paint,body,(u,v)=>{
        const angle=(dx*dy>0?1-u:u)*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle)
        const reach=mix(r,(r+.002)/Math.max(c,s),v)
        return S()(cx+dx*reach*c,cy+dy*reach*s)
      },turn,1)
    }
    ring(trim,0x707577,-.006,.002,.009,.006)
    ring(rubber,undercoat,.007,.006,.015,.009)
    ring(rubber,undercoat,.015,.009,.026,-.001)
    // The glass ends under the seal. Its columns crowd towards the round corners.
    const q=.021,w=r-q,columns=2*turn+long
    m.patch(pane,0x142537,(u,v)=>{
      const n=u*columns,left=n<turn,right=n>columns-turn
      const angle=clamp((left?n:right?columns-n:turn)/turn)*Math.PI/2
      const run=w*(1-Math.cos(angle)),drop=w*(1-Math.sin(angle))
      const x=left?x0+q+run:right?x1-q-run:mix(x0+r,x1-r,(n-turn)/long)
      return S()(x,mix(y0+q+drop,y1-q-drop,v))
    },columns,4)
  }
  const lowerColor=c==='E'?band:c==='I'?band:paris?0x0b0d0f:body
  const topColor=c==='G'?paris?0x45433f:band:c==='I'?band:c==='E'?band:body
  const rimColor=c==='I'||c==='T'||c==='Y'||c==='F'||c==='Z'?band:paris?0x2b3034:body
  const mask=c==='M1A'?body:c==='G'?paris?0x45433f:0x241d22:c==='H'?0x14212d:maskBlack
  if(c==='E'){
    // Clear the coupling head and two optical wells before closing the fascia.
    const cut=.394
    strip(paint,band,-cut,cut,base+.15,low,0,16,3)
    strip(rubber,0x10131a,-cut,cut,base-.01,base+.151,-.119,12)
    m.quad(trim,0x484550,S()(-cut,base+.15),S()(cut,base+.15),S(-.12)(cut,base+.15),S(-.12)(-cut,base+.15))
    for(const d of sides){
      strip(paint,band,d*cut,d*.688,base,low,0,8,3)
      strip(paint,band,d*1.166,d*w,base,low,0,10,3)
      m.quad(trim,0x462534,S()(cut*d,base),S()(cut*d,base+.15),S(-.12)(cut*d,base+.15),S(-.12)(cut*d,base))
      oedoPocket(m,S,d,b,low,band,rear)
    }
    strip(alloy,0xdadbd6,-w,w,x=>low(x)-.029,low,.01,54)
  }else strip(c==='I'?paint:skin,lowerColor,-w,w,paris?b+.13:base,low,0,42,3)
  strip(c==='I'||c==='E'?paint:skin,topColor,-w,w,top,cap,0,44,2)
  for(const d of sides){
    strip(c==='I'?paint:skin,rimColor,d*w,d*h,base,cap,0,10,8)
    const x=h*d
    m.patch(skin,paris?0x2b3034:body,(u,v)=>{
      const y=mix(base,g.eave,v)
      return [sign*x,y,mix(face(x,y),g.front,u)]
    },1,6)
    if(c==='G') {
      for(const [lo,hi,col] of paris?[[.5,.72,band]]:[[.467,.52,band],[.52,.555,0xfff2d5]]) {
        m.patch(paint,col,(u,v)=>{
          const y=b+mix(lo,hi,v)
          return [sign*(x+d*.003),y,mix(face(x,y)-.001,g.front,u)]
        },1,1)
      }
    }
  }
  m.patch(c==='G'||c==='E'||c==='I'?paint:skin,topColor,(u,v)=>{
    const x=Math.sin((u-.5)*Math.PI)*h,y=cap(x)
    return [x*sign,y,mix(face(x,y),g.front,v)]
  },42,2)
  m.patch(trim,darkMetal,(u,v)=>{
    const x=mix(-h,h,u)
    return [x,base,mix(face(x,base),g.front,v)]
  },30,1)
  // Paris: black lining under the roof where it runs out over the cab.
  if(paris)m.patch(paint,0x0d0e0f,(u,v)=>{
    const x=Math.sin((u-.5)*Math.PI)*h*.985,y=cap(x)-.025
    return [x*sign,y,mix(face(x,y)+.03,g.front+.05,v)]
  },24,2)
  // Header, anti-glare pillars and metal/rubber window flange.
  const [l,r]=style.seams.map(x=>x*w)
  const centerHeader=c==='M1A'||c==='I'||c==='A'||c==='E'||c==='M'
  const bounds=paris?[-w,w]:[-w,l,...(r<.97*w?[r]:[]),w]
  for(let i=1;i<bounds.length;i++){
    const left=bounds[i-1],right=bounds[i]
    const a=left+(i===1?.048:.032),v=right-(i===bounds.length-1?.048:.032)
    const edge=i===1||i===bounds.length-1
    const raisedHead=(x:number)=>i===2&&!centerHeader&&c!=='S'?Math.min(top(x)-.043,head(x)+.234):head(x)
    const y0=(x:number)=>Math.min(raisedHead(x)-.24,Math.max(sill(x),low(x)+.028))
    strip(paint,mask,left,right,low,y0,0,16,2)
    strip(paint,mask,left,right,raisedHead,top,0,16,2)
    strip(paint,mask,left,a,y0,raisedHead,0,3,3)
    strip(paint,mask,v,right,y0,raisedHead,0,3,3)
    if(c==='M1A'){
      roundedWindow(a,v,y0(a),raisedHead(a),edge?.081:.121)
      // Short anti-glare sun visor behind the front window.
      if(i===1)strip(rubber,0x122027,a+.023,v-.023,raisedHead(a)-.074,raisedHead(a)-.024,-.035,12)
      continue
    }
    const seal=.023
    for(const [margin,fg] of [[0,0x707577],[.009,undercoat]] as const){
      const dx=seal-margin
      strip(trim,fg,a+margin,v-margin,x=>y0(x)+margin,x=>y0(x)+seal,.002+margin,15)
      strip(trim,fg,a+margin,v-margin,x=>raisedHead(x)-margin,x=>raisedHead(x)-seal,.002+margin,15)
      for(const x of [a+margin,v-seal])strip(trim,fg,x,x+dx,y0,raisedHead,.002+margin,1,3)
    }
    strip(pane,0x142537,a+seal,v-seal,x=>y0(x)+seal,x=>raisedHead(x)-seal,0,edge?16:8,4)
    // Short anti-glare sun visor behind the front window.
    if(i===1)strip(rubber,0x122027,a+seal,v-seal,x=>raisedHead(x)-.074,x=>raisedHead(x)-.024,-.035,12)
  }
  const doorBase=c==='E'?b+.151:base+.032
  for(const x of [l,r]) {
    if(c==='M1A'||x>h*.96)continue
    strip(rubber,0x242426,x-.006,x+.006,doorBase,x=>top(x)-.012,.014,1,6)
    strip(chrome,0x858986,x+.006,x+.009,doorBase+.006,x=>top(x)-.037,.0145,1,6)
  }
  if(c==='E'){
    strip(trim,0x332730,l,w-.054,doorBase-.004,doorBase+.007,.012,24)
    strip(trim,0x342b2c,w-.058,w-.05,doorBase,x=>low(x)-.021,.014,2)
  }else strip(trim,0x393637,l,Math.min(r,w-.012),base+.029,base+.041,.012,10)
  if(c==='G'&&paris){
    // The jade waistband under the glass, with its pale pinstripe.
    strip(paint,band,-w,w,b+.5,b+.72,.011,42)
    // The lamp panel interrupts the band: red and white lamps either side of the set number.
    const px=.66*w
    strip(paint,0x161617,-px,px,b+.5,b+.735,.016,24)
    // A raised charcoal frame round the recess.
    for(const [y0,y1] of [[b+.735,b+.757],[b+.478,b+.5]])strip(paint,0x4a4744,-px-.022,px+.022,y0,y1,.03,24)
    for(const d of sides)strip(paint,0x4a4744,Math.min(d*px,d*(px+.022)),Math.max(d*px,d*(px+.022)),b+.5,b+.735,.03,2)
    // Between the lamps and the bumper, a black sill that steps out part of the way.
    strip(paint,0x101113,-w,w,b+.415,b+.478,.07,24)
    m.patch(paint,0x1a1b1d,(u,v)=>{const x=mix(-w,w,u);return S(mix(.07,0,v))(x,b+.478)},24,1)
    // Each side has a red lamp outermost, a touch of cherry at its inner edge, and a pale lamp
    // of the same height beside it. Red glows at the rear of the train, white at the front.
    for(const d of sides){
      const red=d*.66,white=d*.42,y0=b+.562,y1=b+.676
      strip(rubber,0x050607,red-.092,red+.092,y0-.012,y1+.012,.019,2)
      strip(rear?led:gel,rear?0xff2a3c:0xc21d2c,red-.08,red+.08,y0,y1,.022,2)
      strip(rear?led:gel,rear?0xd0172e:0x8a1326,Math.min(red-d*.08,red-d*.045),Math.max(red-d*.08,red-d*.045),y0,y1,.023,2)
      if(rear)strip(led,0xffd0d6,red-.03,red+.04,y0+.03,y1-.03,.024,2)
      strip(rubber,0x050607,white-.082,white+.082,y0-.012,y1+.012,.019,2)
      strip(rear?gel:led,rear?0xa7abad:0xfff3dc,white-.07,white+.07,y0,y1,.022,2)
    }
    // The bumper stands well proud under the lamps: a flat top, a face that leans in, a dark underside.
    const out=.2,foot=.1
    const matt:Finish=[.9,0,.045,0]
    m.patch(matt,0x625f5a,(u,v)=>{const x=mix(-w,w,u);return S(mix(out,0,v))(x,b+.415)},24,1)
    m.patch(matt,0x56534e,(u,v)=>{
      const x=mix(-w,w,u)
      return S(mix(out,foot,v))(x,mix(b+.415,b+.13,v))
    },24,3)
    m.patch(matt,0x18191b,(u,v)=>{const x=mix(-w,w,u);return S(mix(foot,-.3,v))(x,b+.13)},24,1)
    for(const d of sides)m.patch(matt,0x403e3b,(u,v)=>{
      const y=mix(b+.415,b+.13,v)
      return S(mix(mix(out,foot,v),0,u))(d*w,y)
    },1,3)
    // The lower third of the windscreen is blacked out; the destination glows there.
    strip(paint,0x242527,-w+.07,w-.07,b+.97,b+1.27,.004,24)
    // One long wiper parked across the blacked-out band, its blade lying over to the right.
    const P=S(.05),pivot=P(-.62,b+.985),elbow=P(-.05,b+1.17)
    m.rod(trim,0x1b1d1f,S(.01)(-.62,b+.985),pivot,.035,10)
    m.tube(trim,0x15171a,[pivot,P(-.4,b+1.08),elbow],.016,6)
    m.tube(rubber,0x0a0b0c,[P(-.52,b+1.06),P(-.05,b+1.18),P(.5,b+1.32)],.02,6)
    m.tube(trim,0x2a2c2f,[S(.07)(-.5,b+1.066),S(.07)(-.05,b+1.186),S(.07)(.48,b+1.32)],.008,5)
  }else if(c==='G'){
    strip(paint,0xfff2d5,-w,w,b+.519,b+.555,.011,42)
    strip(paint,band,-w,w,b+.467,b+.519,.011,42)
  }
  if(c==='M1A'){
    strip(paint,band,-h,h,b-.157,b+.096,.012,60)
    strip(trim,0x384046,-h,h,b+.486,b+.819,.013,60)
    strip(alloy,0x99a8ac,-h,h,b+.507,b+.798,.019,60)
    // Recessed reflector, gasket, opal cover and bolted retaining rails.
    strip(rubber,0x15191b,-.86,.86,b+.499,b+.808,.021,36)
    strip(alloy,0x84968e,-.835,.835,b+.518,b+.787,.024,36)
    strip(rear?unlitOpal:opal,0xc8d8ce,-.836,.836,b+.518,b+.787,.048,42)
    for(const y of [.508,.798]){
      strip(trim,0xced0c9,-.862,.862,b+y-.01,b+y+.01,.053,42)
      for(const x of [-.798,-.446,-.11,.11,.446,.798])
        m.rod(trim,0x514f47,S(.054)(x,b+y),S(.058)(x,b+y),.006,7)
    }
    for(const d of sides){
      const x=d*.863
      strip(rubber,0x171919,x-.039,x+.039,b+.483,b+.823,.05,4)
      strip(alloy,0xc1c3c1,x-.031,x+.031,b+.49,b+.816,.061,4)
      for(const y of [.546,.758])
        m.rod(chrome,0x50514d,S(.062)(x,b+y),S(.072)(x,b+y),.011,8)
    }
    for(const d of sides){
      const x=h*d
      m.patch(paint,band,(u,v)=>[x+d*.002,b+mix(-.157,.096,v),mix(face(x,b)-.013,g.front,u)],1,1)
      m.box(trim,0x242730,[d*(h+.086),b+1.54,g.front+.07],[.107,.381,.193])
      m.rod(chrome,0x888b8a,[x,b+1.83,g.front+.21],[x+d*.098,b+1.69,g.front+.071],.019,8)
    }
  }
  if(c==='T'||c==='M'||c==='N'||c==='G'&&!paris||c==='S'){
    const anti=c==='N'?b-.12:b-.115
    for(let j=0;j<(c==='N'?2:3);j++){
      const y=anti+j*.034
      strip(c==='M'?paint:chrome,c==='M'?0x9b1824:0x9a9d99,-h+.03,h-.03,y-.014,y+.014,.012,36)
      strip(trim,0x393b3e,-h+.03,h-.03,y-.019,y-.013,.016,36)
    }
  }
  if(c==='T') {
    strip(paint,band,-w,w,b-.019,b+.079,.007)
    strip(paint,accent,-w,w,b+.079,b+.12,.007)
    strip(paint,0xffffff,-w,w,b+.12,b+.144,.007)
  }
  if(c==='H'){
    strip(alloy,0x859199,-w,w,b+.152,b+.675,.008)
    strip(paint,accent,-w*.91,w*.91,b+.20,b+.219,.022)
    strip(paint,0xbfc9d2,-w*.918,w*.918,b+.328,b+.427,.026)
  }
  if(c==='C'){
    const j=w*.844
    strip(paint,band,-j,j,b+.031,low,.008)
    strip(paint,accent,-j,j,x=>low(x)-.169,x=>low(x)-.054,.013)
    strip(paint,0x068679,-j,j,b+.026,b+.225,.013)
  }
  if('FYZ'.includes(c)){
    const baseTint=c==='Z'?b+.28:b+.359
    strip(paint,band,-w*.704,w*.704,baseTint,low,.009)
    strip(paint,accent,-w*.704,w*.704,c==='Z'?b+.027:b+.291,baseTint,.009)
    for(const d of sides){
      strip(paint,band,d*w*.704,d*w,baseTint,low,.005)
    }
  }
  if(c==='N'){
    strip(paint,band,-h,h,b-.072,b+.056,.012)
    strip(paint,0xf2f1ec,-h,h,b+.056,b+.119,.012)
    strip(paint,accent,-h,h,b+.119,b+.194,.012)
    strip(paint,0x46656a,-h,h,b+.077,b+.093,.016)
  }
  if(c==='S'){
    strip(paint,band,-w,w,b+.241,b+.614,.009)
    strip(paint,accent,-w,w,b+.614,b+.728,.009)
    strip(paint,0xf8f7ed,-w,w,b+.159,b+.241,.009)
  }
  if(c==='A'){
    for(const d of sides){
      m.patch(paint,band,(u,v)=>{
        const y=mix(base,top(w),v),x=d*w*(.756+.217*v+.043*u)
        return S(.014)(x,y)
      },1,16)
      m.patch(paint,body,(u,v)=>{
        const y=mix(base,top(w),v),x=d*w*mix(.799+.217*v,1.019,u)
        return S(.015)(x,y)
      },6,8)
    }
  }
  // LED signs are mounted on the curved header. Subdivide to avoid a flat
  // panel floating above or slicing through the ends of a bowed front.
  const signCard=(rect:[number,number,number,number],x:number,y:number,width:number,height:number,depth=.031)=>{
    const [tx,ty,tw,th]=rect,edge=S(depth)
    const n=8
    for(let i=0;i<n;i++){
      const x0=x+width/2-sign*width*i/n-(sign<0?width:0),x1=x0-sign*width/n
      const finish=c==='M1A'&&rect!==placard.destination?decal:rect===placard.number&&!paris?glyph:rect===placard.emblem?glassNote:ink
      m.card(finish,[tx+tw*i/n,ty,tw/n,th],edge(x0,y+height/2),edge(x1,y+height/2),edge(x1,y-height/2),edge(x0,y-height/2))
    }
  }
  const displayY=head(0)+(c==='G'?.122:.138)
  const split=['I','M','A','E'].includes(c)
  const dx=split?-.208:-.55*w, dw=split?1.082:.848*w
  if(c==='M1A'){
    const cy=b+2.277
    m.round(chrome,0x686867,S(.024),-.105,cy,1.413,.342,.098)
    m.round(rubber,0x101419,S(.032),-.105,cy,1.371,.31,.086)
    signCard(placard.destination,-.105,cy,1.284,.268,.046)
    // The line badge and the number below it are stickers, almost flush with the paint.
    m.round(paint,0xd91414,S(.006),.84,cy,.292,.292,.145)
    signCard(placard.service,.84,cy,.294,.294,.011)
    signCard(placard.number,.84,cy-.218,.34,.141,.011)
    signCard(placard.number,-.846,b-.034,.352,.164,.017)
    signCard(placard.emblem,0,b+.292,.348,.339,.011)
  }else{
  if(paris){
    // The destination shows through the top of the windscreen; the set number sits on the black apron.
    signCard(placard.destination,-.3,b+1.13,.84,.17,.012)
    signCard(placard.number,0,b+.619,.5,.2,.026)
  }else{
  signCard(placard.destination,dx,displayY,dw,c==='G'?.209:.239)
  const sx=split?.517:.704*w
  signCard(placard.service,sx,displayY,split?.317:.354,c==='G'?.173:.196)
  if(c==='G')signCard(placard.number,(l+r)/2,b+.177,.388,.127,.011)
  else if(c==='M')signCard(placard.number,(l+r)/2,b+.858,.391,.127)
  else if(c==='E')signCard(placard.number,-.285,b+.829,.455,.122)
  else if(c==='I'||c==='A')signCard(placard.number,-.83,b+1.769,.434,.103)
  else if(c==='S')signCard(placard.number,.912,b+.677,.382,.101,.014)
  else if(c==='N')signCard(placard.number,(l+r)/2,displayY,.486,.161)
  // Numbers on bare paint sit just above the stripes, or contact shading darkens round them.
  else signCard(placard.number,(l+r)/2,b+(c==='C'?.327:c==='T'?.355:.539),.422,.12,c==='T'?.031:c==='C'?.018:.014)
  if(c==='A'||c==='I')signCard(placard.emblem,-.552,b+1.768,.104,.104)
  if(c==='E')signCard(placard.emblem,.737,b+.414,.14,.14)
  if(c==='S')signCard(placard.emblem,.937,b+.418,.18,.18)
  }
  }
  // Paired linkage and blade, parked along the lower edge of the glass so the
  // driver's view stays clear.
  const wipe=(x:number,y:number,dx:number,len:number)=>{
    const p=S(.044),s=Math.sign(dx)
    const at=(t:number,lift:number):[number,number]=>{const u=x+s*len*t;return [u,sill(u)+lift]}
    const [ex,ey]=at(.52,.05)
    m.rod(trim,darkMetal,S(.016)(x,y),p(x,y),.031,9)
    m.tube(trim,0x191f23,[p(x,y),p(x+s*.05,y+.055),p(ex,ey)],.012,6)
    m.tube(rubber,0x12171a,[p(...at(.1,.036)),p(ex,ey-.012),p(...at(.94,.04))],.013,6)
    if(m.detailed){
      const q=S(.054)
      m.rod(chrome,brightMetal,p(x,y),q(x,y),.017,8)
      m.rod(trim,0x20252a,S(.047)(ex,ey),S(.065)(ex,ey),.014,8)
      m.tube(trim,0x48494c,[q(...at(.1,.036)),q(ex,ey-.012),q(...at(.94,.04))],.0055,5)
    }
  }
  if(c==='M1A'){
    const p=S(.059)
    m.rod(chrome,darkMetal,S(.012)(-.059,b+.876),p(-.059,b+.876),.033,9)
    // Parked along the lower edge of the windscreen, clear of the driver's view.
    m.rod(trim,0x171b1e,p(-.059,b+.876),p(-.37,b+.982),.018,8)
    m.rod(rubber,0x101617,p(-.07,b+.972),p(-.64,b+.998),.015,8)
  }else if(!paris)wipe(-.671,sill(-.671)-.057,.291,.759)
  if(['H','I','A','S'].includes(c))wipe(.574,sill(.574)-.051,-.179,.611)
  // Polished lens cups and individual emitters, modeled separately per series.
  const beam=rear?0xf61b16:c==='S'?0xffe3a9:0xf2faff
  const roundLamp=(x:number,y:number,r:number,on=true,depth=.055)=>{
    const p=(d:number)=>S(d)(x,y)
    const n=m.detailed?20:12
    m.rod(rubber,0x121a20,p(depth-.045),p(depth-.02),r*1.24,n)
    m.rod(chrome,0xd8d7cf,p(depth-.023),p(depth-.005),r*1.06,n,r)
    m.rod(trim,0x444c4f,p(depth-.006),p(depth+.001),r*.89,n)
    m.rod(on?led:gel,on?beam:0x7e191a,p(depth+.002),p(depth+.011),r*.761,n,r*.683)
    if(on&&m.detailed) {
      for(let i=-1;i<=1;i++)m.rod(light,beam,S(depth+.013)(x-r*.477,y+i*r*.28),S(depth+.013)(x+r*.477,y+i*r*.28),.004,5)
    }
  }
  for(const d of sides) {
    const x=d*h
    if(c==='M1A'){
      roundLamp(d*.681,b+.65,.108,!rear,.085)
      roundLamp(d*1.012,b+.65,.068,rear,.072)
    }else if(c==='G'&&paris){
      // The lamps are set in the band panel above.
    }else if(c==='G'){
      m.round(rubber,0x24252a,S(.026),.083*d,g.eave+.138,.202,.208,.084)
      if(!rear)roundLamp(.084*d,g.eave+.138,.071,true,.085)
      roundLamp(.789*x,b+.175,.051,rear,.073)
    }else if(c==='M'){
      m.round(chrome,0xe0e1dc,S(.034),x*.713,b+.417,.313,.24,.116)
      m.round(rubber,0x1a171c,S(.043),x*.713,b+.417,.285,.217,.093)
      roundLamp(.69*x,b+.398,.071)
      roundLamp(.757*x,b+.449,.038)
    }else if(c==='H'){
      m.round(rubber,0x21282a,S(.037),x*.754,b+.445,.404,.242,.028)
      for(let j=0;j<5;j++)roundLamp(x*.754+d*(j-2)*.048,b+.504,.022,true,.061)
      m.sheet(alloy,0xb9c3cc,S(.052),x*.898,b+.31,x*.602,b+.422)
    }else if(c==='T'||c==='C'){
      const y=b+(c==='T'?.372:.428)
      m.round(chrome,0xbcbeb8,S(.028),x*.748,y,.376,.193,.086)
      m.round(rubber,0x19232a,S(.038),x*.748,y,.352,.17,.078)
      roundLamp(x*.687,y,c==='T'?.076:.055)
    }else if('YF'.includes(c)){
      const y=b+.485
      m.round(rubber,0x141f23,S(.037),x*.759,y,.354,.296,.142)
      roundLamp(x*.709,y-.039,.057)
      roundLamp(x*.808,y+.038,.073)
    }else if(c==='Z'){
      m.fill(rubber,0x13181c,S(.032),[[x*.599,b+.277],[x*.838,b+.332],[x*.881,b+.488],[x*.644,b+.425]])
      for(let j=0;j<4;j++)roundLamp(x*(.707+.037*j),b+.372+.009*j,.023,true,.064)
    }else if(c==='N'){
      m.round(rubber,0x171e24,S(.028),x*.745,b+.326,.458,.191,.029)
      roundLamp(x*.677,b+.322,.064)
    }else if(c==='A'){
      const trapezoid=(k:number):[number,number][]=>[[x*(.763+k),b+.041+k],[x*(.855-k),b+.075+k],[x*(.92-k),b+.463-k],[x*(.843+k),b+.437-k]]
      m.fill(rubber,0x171d20,S(.032),trapezoid(0))
      m.fill(led,beam,S(.041),trapezoid(.019))
    }else if(c==='I'){
      m.round(rubber,0x060b10,S(.021),x*.77,displayY,.279,.255,.026)
      for(const u of sides)for(const v of sides)roundLamp(x*.77+u*.051,displayY+v*.05,.038,true,.046)
    }else if(c==='S'){
      roundLamp(.105*d,displayY,.077)
      m.fill(rubber,0x1b2729,S(.031),[[x*.487,b+.131],[x*.939,b+.131],[x*.939,b+.226],[x*.591,b+.226]])
    }
  }
}
