import * as T from 'three'
import {packed} from './models.data.ts'

type Name=keyof typeof packed
const ready=new Map<Name,T.BufferGeometry>()
const bytes=(text:string)=>Uint8Array.from(atob(text),c=>c.charCodeAt(0)).buffer
/** Parts modelled in Bob (see tools/track-models). Shared by every section and
 * kept for the whole session, like the unit shapes of Batch. */
export function model(name:Name){
  let shape=ready.get(name)
  if(!shape){
    const data:{reach:number;p:string;n:string;i:string;uv?:string;c?:string}=packed[name]
    shape=new T.BufferGeometry()
    const p=new T.BufferAttribute(Float32Array.from(new Int16Array(bytes(data.p)),v=>v*data.reach/32767),3)
    shape.setAttribute('position',p)
    // Four bytes per normal and colour: some phone GPUs dislike odd strides.
    const wide=(source:ArrayLike<number>,parts:number)=>{
      const out=source instanceof Int8Array?new Int8Array(p.count*4):new Uint8Array(p.count*4)
      for(let i=0;i<p.count;i++)for(let k=0;k<3;k++)out[4*i+k]=source[parts*i+(parts>1?k:0)]
      return out
    }
    shape.setAttribute('normal',new T.BufferAttribute(wide(new Int8Array(bytes(data.n)),3),4,true))
    if(data.uv)shape.setAttribute('uv',new T.BufferAttribute(new Uint8Array(bytes(data.uv)),2,true))
    if(data.c){
      const c=wide(new Uint8Array(bytes(data.c)),1)
      for(let i=3;i<c.length;i+=4)c[i]=255
      shape.setAttribute('color',new T.BufferAttribute(c,4,true))
    }
    shape.setIndex(new T.BufferAttribute(new Uint16Array(bytes(data.i)),1))
    shape.computeBoundingSphere()
    // Track parts lie flush in the bed. Contact shade is enough for them and
    // hundreds of clips stay out of the shadow pass.
    shape.userData.flush=name==='sleeper'||name==='seat'
    shape.userData.fine=name==='seat'
    ready.set(name,shape)
  }
  return shape
}
