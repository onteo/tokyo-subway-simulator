// Build public/data/istanbul.json from OpenStreetMap route relations.
//   node scripts/istanbul-network.mjs [overpass.json]
// Without an argument the relations are downloaded from the Overpass API.
// © OpenStreetMap contributors, ODbL 1.0.
import {readFile,writeFile} from 'node:fs/promises'

const query=`[out:json][timeout:120];
relation["route"="subway"](40.80,28.50,41.35,29.50);
out body;>;out body qt;`
// Each line is one or more [from, to] sections in travel order. A spur leaves
// the main line at its first stop.
const plan={
  M1B:{parts:[['Yenikapı','Kirazlı']]},
  M2:{parts:[['Yenikapı','Hacıosman']],spur:['Sanayi','Seyrantepe']},
  M3:{parts:[['Bakırköy Sahil','Kayaşehir Merkez']]},
  M4:{parts:[['Kadıköy','Sabiha Gökçen Havalimanı']]},
  M5:{parts:[['Üsküdar','Sultanbeyli']]},
  M6:{parts:[['Levent','Boğaziçi Üniversitesi/Hisarüstü']]},
  M7:{parts:[['Yıldız','Mecidiyeköy'],['Mecidiyeköy','Mahmutbey']]},
  M8:{parts:[['Bostancı','Parseller']]},
  M9:{parts:[['Ataköy','Olimpiyat']]},
  M11:{parts:[['Gayrettepe','Halkalı']]}
}
// Unrelated stations that share a name are told apart, and names follow
// the spelling used on the M1 line.
const rename={M7:{'Göztepe':'Göztepe Mahallesi'},M8:{'Bostancı':'Bostancı (M8)'}}

const file=process.argv[2]
const data=file?JSON.parse(await readFile(file,'utf8')):await (async()=>{
  const res=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:new URLSearchParams({data:query}),headers:{'User-Agent':'metro-map-builder/1.0'}})
  if(!res.ok)throw Error('Overpass '+res.status)
  return res.json()
})()
const nodes=new Map,ways=new Map,relations=[]
for(const e of data.elements){
  if(e.type==='node')nodes.set(e.id,e)
  else if(e.type==='way')ways.set(e.id,e)
  else relations.push(e)
}
const metres=(a,b)=>Math.hypot((a.lon-b.lon)*84000,(a.lat-b.lat)*111150)

// Relation members are not always listed in travel order. Start at the track
// nearest the first stop and keep adding whichever track continues the line.
function chain(rel){
  const left=rel.members.filter(m=>m.type==='way'&&!m.role.startsWith('platform')).map(m=>ways.get(m.ref).nodes.map(id=>nodes.get(id)))
  const stops=rel.members.filter(m=>m.type==='node'&&m.role.startsWith('stop')).map(m=>nodes.get(m.ref))
  let line=[stops[0]],gap=0
  while(left.length){
    const tail=line.at(-1)
    let best=[Infinity,0,false]
    left.forEach((track,i)=>{
      const a=metres(tail,track[0]),b=metres(tail,track.at(-1))
      if(Math.min(a,b)<best[0])best=[Math.min(a,b),i,b<a]
    })
    const [d,index,flip]=best
    const [track]=left.splice(index,1)
    const next=flip?[...track].reverse():track
    if(line.length===1)line=[]
    else gap+=d
    line.push(...(d<.01?next.slice(1):next))
  }
  return {line,gap,stops}
}
function section(ref,[from,to]){
  const found=relations.filter(r=>r.tags.ref===ref&&(r.tags.from===from&&r.tags.to===to||r.tags.from===to&&r.tags.to===from))
  if(!found.length)throw Error(`No relation for ${ref} ${from} – ${to}`)
  // Prefer the direction whose track members join without gaps.
  const best=found.map(rel=>({rel,...chain(rel)})).sort((a,b)=>a.gap-b.gap)[0]
  if(best.gap>60)throw Error(`${ref} ${from} – ${to} has a ${Math.round(best.gap)} m gap`)
  let {line,stops}=best
  if(best.rel.tags.from!==from)stops=[...stops].reverse()
  if(metres(line[0],stops[0])>metres(line.at(-1),stops[0]))line=[...line].reverse()
  return {line,stops,colour:best.rel.tags.colour}
}
// Douglas–Peucker, tolerance in metres.
function simplify(points,tolerance=3){
  const keep=new Uint8Array(points.length);keep[0]=keep[points.length-1]=1
  const stack=[[0,points.length-1]]
  while(stack.length){
    const [a,b]=stack.pop()
    const ax=points[a].lon*84000,ay=points[a].lat*111150,bx=points[b].lon*84000-ax,by=points[b].lat*111150-ay
    const len=Math.hypot(bx,by)||1
    let worst=0,index=-1
    for(let i=a+1;i<b;i++){
      const px=points[i].lon*84000-ax,py=points[i].lat*111150-ay
      const t=Math.max(0,Math.min(1,(px*bx+py*by)/(len*len)))
      const d=Math.hypot(px-bx*t,py-by*t)
      if(d>worst){worst=d;index=i}
    }
    if(worst>tolerance){keep[index]=1;stack.push([a,index],[index,b])}
  }
  return points.filter((_,i)=>keep[i])
}
const round=n=>Math.round(n*1e5)/1e5
const coords=points=>simplify(points).map(p=>[round(p.lat),round(p.lon)])
const out={}
for(const [code,{parts,spur}] of Object.entries(plan)){
  const names=rename[code]??{}
  let line=[],stops=[],colour
  for(const part of parts){
    const s=section(code,part)
    colour??=s.colour
    line.push(...(line.length?s.line.slice(1):s.line))
    stops.push(...(stops.length&&stops.at(-1).tags.name===s.stops[0].tags.name?s.stops.slice(1):s.stops))
  }
  const station=s=>[names[s.tags.name]??s.tags.name,round(s.lat),round(s.lon)]
  out[code]={color:colour,stops:stops.map(station),path:coords(line)}
  if(spur){
    const s=section(code,spur)
    out[code].spur={stops:s.stops.slice(1).map(station),path:coords(s.line)}
  }
}
// The same name on two lines must mean one interchange.
const seen=new Map,problems=[]
for(const [code,line] of Object.entries(out))for(const [name,lat,lon] of [...line.stops,...(line.spur?.stops??[])]){
  const other=seen.get(name)
  if(other&&other.code!==code&&metres(other,{lat,lon})>900)problems.push(`${name}: ${other.code} and ${code} are ${Math.round(metres(other,{lat,lon}))} m apart`)
  if(!other)seen.set(name,{code,lat,lon})
}
if(problems.length)throw Error(problems.join('\n'))
await writeFile(new URL('../public/data/istanbul.json',import.meta.url),JSON.stringify(out))
for(const [code,line] of Object.entries(out))console.log(code,line.color,line.stops.length+(line.spur?.stops.length??0),'stops',line.path.length+(line.spur?.path.length??0),'points')
