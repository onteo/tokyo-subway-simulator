import type {Batch} from './geometry.ts'
import {model} from './models.ts'
import {gapAt} from './way.ts'

/** A Paris boulevard under the viaduct of line 6: the iron deck on its columns and stone piers,
 *  a carriageway either side, granite pavements, plane trees and lamps. Patches, repairs and
 *  runs of damp are scattered by position so they never repeat in step with anything. */
const noise=(d:number,k:number)=>{const s=Math.sin(d*12.9898+k*78.233)*43758.5453;return s-Math.floor(s)}
export function boulevard(b:Batch,a:number,end:number){
  const c=b.course
  for(let t=a;t<end;t+=4){
    const len=Math.min(4,end-t),d=t+len*.5
    const h=c.surfaceLevel(d)-c.frame(d).y
    if(h>-3.5||c.track.water?.some(([q,r])=>d>q-44&&d<r+44))continue
    const gap=gapAt(c,d),mid=gap/2,step=Math.floor(d/4)
    // The promenade under the deck.
    b.box('base',d,mid,h-.3,gap+9,.52,len+.4,0x8c887c)
    if(noise(step,1)<.3)b.box('base',d,mid+(noise(step,2)-.5)*6,h-.03,1.2+noise(step,3)*3,.02,.8+noise(step,4)*2.6,0x716e63)
    // Columns in pairs, a stone pier every sixth bay, and the girder they carry.
    if(step%2===0)for(const x of [-1.7,gap+1.7]){
      const pier=step%12===0
      b.box(pier?'cement':'paint',d,x,(h-1.33)/2,pier?1.5:.34,-h-1.33,pier?2.2:.34,pier?0xcfc6ad:0x4d655c)
      if(pier){
        b.box('cement',d,x,h+.4,1.9,.8,2.6,0xbdb49b)
        b.box('cement',d,x,-1.5,1.8,.34,2.5,0xddd5bf)
        // Damp running down the stone.
        for(let k=0;k<3;k++)b.box('cement',d+(noise(step,10+k)-.5)*1.6,x+(x<0?-.76:.76),h/2-1+noise(step,20+k)*2,.02,1.6+noise(step,30+k)*3,.24+noise(step,40+k)*.5,0x8f8873)
      }else{
        b.box('paint',d,x,-1.52,.62,.36,.62,0x435a52);b.box('paint',d,x,h+.2,.56,.4,.56,0x435a52)
      }
    }
    for(const x of [-2.45,gap+2.45])b.box('paint',d,x,-.86,.12,.94,len+.1,0x566e64)
    if(step%2===0)b.box('paint',d,mid,-1.5,gap+4.6,.3,.3,0x4d655c)
    for(const side of [-1,1]){
      const x=(off:number)=>mid+side*(gap/2+off)
      // Rust and soot on the outer face of the girder.
      if(noise(step,50+side)<.45)b.box('paint',d+(noise(step,51)-.5)*3,x(2.52),-.9+noise(step,52+side)*.5,.02,.3+noise(step,53+side)*.5,.5+noise(step,54)*1.8,[0x6b5a45,0x3c4a44,0x7a6a50][step%3])
      // Kerb, carriageway with its centre line, kerb, pavement.
      b.box('cement',d,x(5.1),h+.02,.3,.2,len+.3,0xb3ae9f)
      b.box('base',d,x(9.9),h-.2,9.4,.42,len+.5,0x3d4044)
      if(step%3===0)b.box('paint',d,x(9.9),h+.016,.13,.012,2.3,0xe9e4d2)
      b.box('paint',d,x(5.5),h+.016,.12,.012,len+.3,0xd8d3c1)
      // Asphalt repairs, oil and wet patches.
      for(let k=0;k<2;k++)if(noise(step,60+k+side)<.42)b.box('base',d+(noise(step,62+k)-.5)*3,x(6.2+noise(step,64+k+side)*7.2),h+.013,.7+noise(step,66+k)*2.4,.01,.8+noise(step,68+k)*3,[0x2d3033,0x4a4d50,0x33363a,0x55585a][(step+k)%4])
      b.box('cement',d,x(14.75),h+.02,.3,.2,len+.3,0xb3ae9f)
      b.box('base',d,x(19.2),h-.2,8.6,.46,len+.5,0x9a968a)
      if(noise(step,70+side)<.35)b.box('base',d,x(15.6+noise(step,71+side)*6.4),h+.036,.9+noise(step,72)*1.8,.01,.9+noise(step,73)*2,0x7f7b70)
      // Plane trees in iron grilles, and a lamp between every other pair.
      if(step%3===0){
        const size=1.9+noise(step,80+side)*.7,wide=size*3.3,tall=size*3.4,turn=step*2.4+side
        b.box('paint',d,x(15.9),h+.04,1.5,.03,1.5,0x2c3130)
        b.place(model('trunk'),'column',d,x(15.9),h,wide,tall,wide,0x7a7362,turn)
        b.place(model('leaves'),'leaf',d,x(15.9),h,wide,tall,wide,[0xdfe6c9,0xcfdcae,0xc3d2b2][step/3%3|0],turn)
      }
      if(step%6===3){
        b.pole('paint',d,x(15.5),h+2.5,.07,5,0x27302d)
        b.box('paint',d,x(15.5),h+5.25,.42,.5,.42,0x27302d)
        b.box('light',d,x(15.5),h+5.2,.3,.34,.3,0xffe2a8)
      }
    }
  }
}
