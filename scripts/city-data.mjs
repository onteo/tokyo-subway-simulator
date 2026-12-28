import {readFile,writeFile} from 'node:fs/promises'
import {gzipSync,gunzipSync} from 'node:zlib'
import {packCity} from '../src/city-tiles.ts'

export const cities=['city','istanbul','paris']

// The original ODbL files remain available. Build a separate transport copy.
export async function packedCity(zoom,name='city'){
  const source=await readFile('public/data/'+name+zoom+'.bin')
  const raw=gunzipSync(source)
  return gzipSync(packCity(new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2)),{level:9})
}

export async function writeCityFiles(){
  for(const name of cities)for(const zoom of [11,13]){
    const bytes=await packedCity(zoom,name)
    await writeFile('dist/client/data/'+name+zoom+'-delta.bin',bytes)
  }
}
