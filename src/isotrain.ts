/** A small isometric train on a straight track with three stops, drawn in a
 *  line's own livery. x runs along the track, y across it, z up. */
const iso=(x:number,y:number,z:number)=>[(x-y)*.866,(x+y)*.5-z] as const
const at=(x:number,y:number,z:number)=>iso(x,y,z).map(v=>v.toFixed(1)).join(',')
const face=(points:[number,number,number][],fill:string)=>`<polygon points="${points.map(p=>at(...p)).join(' ')}" fill="${fill}"/>`
const hex=(colour:number)=>'#'+colour.toString(16).padStart(6,'0')
const tint=(colour:number,amount:number)=>hex([16,8,0].reduce((sum,shift)=>{
  const channel=colour>>shift&255
  return sum|Math.round(amount>0?channel+(255-channel)*amount:channel*(1+amount))<<shift
},0))
export type Livery={body:number;band:number;accent:number}
/** Stop x positions along the track, in drawing units. */
export const isoStops=[-190,-30,130]

function car({body,band,accent}:Livery){
  const L=118,W=36,H=40,a=-L/2,b=L/2,s=W/2
  const side=(x0:number,x1:number,z0:number,z1:number,fill:string)=>face([[x0,s,z0],[x1,s,z0],[x1,s,z1],[x0,s,z1]],fill)
  const front=(y0:number,y1:number,z0:number,z1:number,fill:string)=>face([[b,y0,z0],[b,y1,z0],[b,y1,z1],[b,y0,z1]],fill)
  const lamp=(y:number)=>{const [x,z]=iso(b,y,13);return `<circle cx="${x.toFixed(1)}" cy="${z.toFixed(1)}" r="2.6" fill="#fff3c4"/>`}
  const glass='#15223c'
  return `<ellipse cx="6" cy="14" rx="74" ry="30" fill="#000" opacity=".28"/>
    ${side(a,b,0,H,tint(body,-.1))}${side(a,b,10,17,hex(band))}${side(a,b,7,9.5,hex(accent))}
    ${[-50,-22,6,34].map(x=>side(x,x+18,20,33,glass)).join('')}${[-29,27].map(x=>side(x,x+5,5,33,tint(body,-.24))).join('')}${side(a,b,0,4,'#1a2233')}
    ${front(-s,s,0,H,tint(body,.12))}${front(-s,s,10,17,tint(band,-.08))}${front(-s+4,s-4,20,34,glass)}${front(-s,s,0,4,'#1a2233')}${lamp(-s+7)}${lamp(s-7)}
    ${face([[a,-s,H],[b,-s,H],[b,s,H],[a,s,H]],tint(body,.3))}${face([[-30,-9,H+3],[30,-9,H+3],[30,9,H+3],[-30,9,H+3]],tint(body,-.18))}`
}
export function isoScene(livery:Livery,stops:{label:string;note?:string;colour:string}[]){
  const line=(y:number)=>`<line x1="${iso(-560,y,0)[0].toFixed(1)}" y1="${iso(-560,y,0)[1].toFixed(1)}" x2="${iso(560,y,0)[0].toFixed(1)}" y2="${iso(560,y,0)[1].toFixed(1)}" stroke="#4b5a72" stroke-width="3"/>`
  const bed=face([[-560,-24,0],[560,-24,0],[560,24,0],[-560,24,0]],'#1b2433')
  const platforms=stops.map((stop,i)=>{
    const x=isoStops[i],[px,py]=iso(x+34,58,34),[qx,qy]=iso(x+34,58,6)
    // The last stop sits near the right edge, so its name reads leftwards.
    const end=i===stops.length-1?' text-anchor="end"':''
    return face([[x-52,30,6],[x+52,30,6],[x+52,72,6],[x-52,72,6]],'#2a3649')+
      face([[x-52,72,6],[x+52,72,6],[x+52,72,-1],[x-52,72,-1]],'#141b27')+face([[x+52,30,6],[x+52,72,6],[x+52,72,-1],[x+52,30,-1]],'#141b27')+
      face([[x-52,30,6],[x+52,30,6],[x+52,35,6],[x-52,35,6]],'#ffd21f')+
      `<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${qx.toFixed(1)}" y2="${qy.toFixed(1)}" stroke="#8f9db3" stroke-width="2.5"/>
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="8" fill="${stop.colour}" stroke="#0c1017" stroke-width="2.5"/>
      <text x="${(px+(end?14:-14)).toFixed(1)}" y="${(py+34).toFixed(1)}" class="iso-name"${end}>${stop.label}</text>${stop.note?`<text x="${(px+(end?14:-14)).toFixed(1)}" y="${(py+49).toFixed(1)}" class="iso-note"${end}>${stop.note}</text>`:''}`
  }).join('')
  return `<svg class="iso" viewBox="-215 -190 430 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${bed}${line(-11)}${line(11)}<g class="iso-car">${car(livery)}</g>${platforms}</svg>`
}
