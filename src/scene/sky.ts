import * as T from 'three'
import {istanbul} from '../region.ts'

/** Both HDR skies hold their sun at the same bearing. Turn the panorama until
 * that bearing matches the direction the sunlight comes from in the world. */
const bearing=.597,wanted=istanbul?.532:.965
/** Most open running heads west in Istanbul and east in Tokyo. The sun stands
 * mostly behind the driver there, a little to one side. */
const angle=(wanted-.5)*Math.PI*2
export const sunSide={x:Math.cos(angle),z:Math.sin(angle)}
const {toHalfFloat,fromHalfFloat}=T.DataUtils
export function faceSun(sky:T.DataTexture){
  const {width:w,height:h}=sky.image,data=sky.image.data as Uint16Array|Float32Array
  const shift=((Math.round((wanted-bearing)*w)%w)+w)%w*4,row=data.slice(0,w*4)
  for(let y=0;y<h;y++){
    const at=y*w*4
    row.set(data.subarray(at,at+w*4))
    data.set(row.subarray(0,w*4-shift),at+shift)
    data.set(row.subarray(w*4-shift),at)
  }
  sky.needsUpdate=true
  return sky
}
/** A half-size copy for reflections. The solar disc is already a light of its
 * own, so limit it here to keep it from being counted twice. */
export function skyLight(sky:T.DataTexture,limit=5){
  const {width,height}=sky.image,source=sky.image.data as Uint16Array|Float32Array
  const half=source instanceof Uint16Array,w=width>>1,h=height>>1
  const out=new Uint16Array(w*h*4)
  const rgb=[0,0,0]
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    for(let k=0;k<3;k++){
      let sum=0
      for(const [i,j] of [[0,0],[1,0],[0,1],[1,1]]){
        const v=source[4*((2*y+j)*width+2*x+i)+k]
        sum+=Math.min(limit,half?fromHalfFloat(v):v)
      }
      rgb[k]=sum*.25
    }
    // Our eyes adapt to blue skylight. Take half the tint out, so the line
    // colours of the trains stay true on the shaded side.
    const grey=rgb[0]*.21+rgb[1]*.72+rgb[2]*.07,at=4*(y*w+x)
    for(let k=0;k<3;k++)out[at+k]=toHalfFloat(rgb[k]*.42+grey*.58)
    out[at+3]=15360
  }
  const map=new T.DataTexture(out,w,h,T.RGBAFormat,T.HalfFloatType)
  map.mapping=T.EquirectangularReflectionMapping
  map.minFilter=map.magFilter=T.LinearFilter
  map.colorSpace=T.LinearSRGBColorSpace;map.flipY=sky.flipY;map.needsUpdate=true
  return map
}
