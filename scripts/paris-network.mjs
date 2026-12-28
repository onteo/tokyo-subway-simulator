// Build public/data/paris.json from OpenStreetMap route relations.
//   node scripts/paris-network.mjs [overpass.json]
// Without an argument the relations are downloaded from the Overpass API.
// © OpenStreetMap contributors, ODbL 1.0.
import {readFile,writeFile} from 'node:fs/promises'

const query=`[out:json][timeout:180];
relation["route"="subway"]["network"="Métro de Paris"](48.70,2.15,48.98,2.60);
out body;>;out body qt;`
const mirrors=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter']
// Each line runs [from, to] in travel order. A spur is a second relation of
// the same line: the stops it does not share with the main one, and its track
// between the shared stops either side of them. That covers the second branch
// of 7 and 13 and the opposite direction of the one-way loops of 7bis and 10.
const plan={
  '1':{color:'#FFCD00',main:['La Défense','Château de Vincennes']},
  '2':{color:'#003CA6',main:['Porte Dauphine','Nation']},
  '3':{color:'#837902',main:['Pont de Levallois – Bécon','Gallieni']},
  '3bis':{color:'#6EC4E8',main:['Gambetta','Porte des Lilas']},
  '4':{color:'#CF009E',main:['Porte de Clignancourt','Bagneux – Lucie Aubrac']},
  '5':{color:'#FF7E2E',main:['Bobigny – Pablo Picasso',"Place d'Italie"]},
  '6':{color:'#6ECA97',main:['Charles de Gaulle – Étoile','Nation']},
  '7':{color:'#FA9ABA',main:['La Courneuve – 8 Mai 1945','Villejuif – Louis Aragon'],spur:['La Courneuve – 8 Mai 1945',"Mairie d'Ivry"]},
  '7bis':{color:'#6ECA97',main:['Louis Blanc','Pré-Saint-Gervais'],spur:['Pré-Saint-Gervais','Louis Blanc']},
  '8':{color:'#E19BDF',main:['Balard','Pointe du Lac']},
  '9':{color:'#B6BD00',main:['Pont de Sèvres','Mairie de Montreuil']},
  '10':{color:'#C9910D',main:['Boulogne – Pont de Saint-Cloud',"Gare d'Austerlitz"],spur:["Gare d'Austerlitz",'Boulogne – Pont de Saint-Cloud']},
  '11':{color:'#704B1C',main:['Châtelet','Rosny – Bois-Perrier']},
  '12':{color:'#007852',main:["Mairie d'Issy","Mairie d'Aubervilliers"]},
  '13':{color:'#6EC4E8',main:['Châtillon – Montrouge','Saint-Denis – Université'],spur:['Châtillon – Montrouge','Les Courtilles']},
  '14':{color:'#62259D',main:['Saint-Denis – Pleyel',"Aéroport d'Orly"]}
}
// Stop names differ between the relations of one station. Compound names
// take a spaced en dash, as on the RATP map; the rest are listed here.
const rename={
  'La Défense – Grande Arche':'La Défense',
  "Gare de L'Est":"Gare de l'Est",
  'Réaumur Sébastopol':'Réaumur – Sébastopol',
  'Champs-Elysées – Clémenceau':'Champs-Élysées – Clemenceau',
  'Montparnasse-Bienvenüe':'Montparnasse – Bienvenüe',
  'Sèvres-Lecourbe':'Sèvres – Lecourbe',
  'Sèvres-Babylone':'Sèvres – Babylone',
  'Cluny-La Sorbonne':'Cluny – La Sorbonne',
  'Bréguet-Sabin':'Bréguet – Sabin',
  'Bagneux-Lucie Aubrac':'Bagneux – Lucie Aubrac',
  'Porte de Pantin (Parc de la Villette)':'Porte de Pantin',
  'La Courneuve – 8 mai 1945':'La Courneuve – 8 Mai 1945',
  'Pré Saint-Gervais':'Pré-Saint-Gervais',
  'Créteil-Préfecture':'Créteil – Préfecture',
  'Créteil-Université':'Créteil – Université',
  "Créteil-L'Échat (Hopital Henri Mondor)":"Créteil – L'Échat",
  "Trinité d'Estienne d'Orves":"Trinité – d'Estienne d'Orves",
  'Saint-Philippe du Roule':'Saint-Philippe-du-Roule',
  'Châtillon-Montrouge':'Châtillon – Montrouge',
  'Saint-Denis-Université':'Saint-Denis – Université',
  'Asnières-Gennevilliers–Les Courtilles':'Les Courtilles',
  'Saint-Denis Pleyel':'Saint-Denis – Pleyel',
  'Chevilly-Larue (Marché International)':'Chevilly-Larue'
}
const label=node=>{
  const name=node.tags.name.replace(/ [-–—] /g,' – ')
  return rename[name]??name
}

const file=process.argv[2]
const data=file?JSON.parse(await readFile(file,'utf8')):await (async()=>{
  let problem
  for(let round=0;round<3;round++)for(const url of mirrors){
    try{
      const res=await fetch(url,{method:'POST',body:new URLSearchParams({data:query}),headers:{'User-Agent':'metro-map-builder/1.0'}})
      if(res.ok)return await res.json()
      problem=Error('Overpass '+res.status)
    }catch(e){problem=e}
    await new Promise(done=>setTimeout(done,15000*(round+1)))
  }
  throw problem
})()
const nodes=new Map,ways=new Map,relations=[]
for(const e of data.elements){
  if(e.type==='node')nodes.set(e.id,e)
  else if(e.type==='way')ways.set(e.id,e)
  else relations.push(e)
}
const metres=(a,b)=>Math.hypot((a.lon-b.lon)*73200,(a.lat-b.lat)*111200)
const length=points=>points.reduce((d,p,i)=>i?d+metres(points[i-1],p):0,0)

// Relation members are not always listed in travel order, and they run on
// past the terminus into loops and sidings. Follow the member tracks from
// each stop to the next, so the line starts and ends at its terminal stops.
function follow(rel){
  const links=new Map
  const link=(a,b)=>(links.get(a)??links.set(a,[]).get(a)).push(b)
  for(const m of rel.members)if(m.type==='way'&&!m.role.startsWith('platform')){
    const ids=ways.get(m.ref).nodes
    for(let i=1;i<ids.length;i++){link(ids[i-1],ids[i]);link(ids[i],ids[i-1])}
  }
  const stops=rel.members.filter(m=>m.type==='node'&&m.role.startsWith('stop')).map(m=>nodes.get(m.ref))
  // A stop that is not a track node takes the nearest one.
  const on=stops.map(s=>{
    if(links.has(s.id))return s.id
    let best,gap=Infinity
    for(const id of links.keys()){const d=metres(s,nodes.get(id));if(d<gap){gap=d;best=id}}
    if(gap>60)throw Error(`${rel.tags.ref}: ${s.tags.name} is ${Math.round(gap)} m from the track`)
    return best
  })
  function route(from,to){
    const dist=new Map([[from,0]]),back=new Map,open=new Set([from])
    while(open.size){
      let at,least=Infinity
      for(const id of open)if(dist.get(id)<least){least=dist.get(id);at=id}
      if(at===to)break
      open.delete(at)
      for(const next of links.get(at)){
        const d=least+metres(nodes.get(at),nodes.get(next))
        if(d<(dist.get(next)??Infinity)){dist.set(next,d);back.set(next,at);open.add(next)}
      }
    }
    if(!dist.has(to))throw Error(`${rel.tags.ref}: no track from ${nodes.get(from).tags?.name} to ${nodes.get(to).tags?.name}`)
    const ids=[to]
    while(ids[0]!==from)ids.unshift(back.get(ids[0]))
    return ids
  }
  const line=[on[0]],at=[0]
  for(let i=1;i<on.length;i++){
    line.push(...route(on[i-1],on[i]).slice(1))
    at.push(line.length-1)
  }
  return {line:line.map(id=>nodes.get(id)),at,stops}
}
function section(ref,[from,to]){
  const rel=relations.find(r=>{
    if(r.tags.ref!==ref)return false
    const stops=r.members.filter(m=>m.type==='node'&&m.role.startsWith('stop'))
    return stops.length>1&&label(nodes.get(stops[0].ref))===from&&label(nodes.get(stops.at(-1).ref))===to
  })
  if(!rel)throw Error(`No relation for ${ref} ${from} – ${to}`)
  return follow(rel)
}
// Douglas–Peucker, tolerance in metres.
function simplify(points,tolerance=3){
  const keep=new Uint8Array(points.length);keep[0]=keep[points.length-1]=1
  const stack=[[0,points.length-1]]
  while(stack.length){
    const [a,b]=stack.pop()
    const ax=points[a].lon*73200,ay=points[a].lat*111200,bx=points[b].lon*73200-ax,by=points[b].lat*111200-ay
    const len=Math.hypot(bx,by)||1
    let worst=0,index=-1
    for(let i=a+1;i<b;i++){
      const px=points[i].lon*73200-ax,py=points[i].lat*111200-ay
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
const station=s=>[label(s),round(s.lat),round(s.lon)]
const out={},report=[]
for(const [code,{color,main,spur}] of Object.entries(plan)){
  const m=section(code,main)
  out[code]={color,stops:m.stops.map(station),path:coords(m.line)}
  let km=length(m.line)
  if(spur){
    const s=section(code,spur),shared=new Set(m.stops.map(label))
    const own=s.stops.map((stop,i)=>shared.has(label(stop))?-1:i).filter(i=>i>=0)
    if(!own.length||own.at(-1)-own[0]!==own.length-1||!own[0])throw Error(`${code}: the spur stops are not one run`)
    const track=s.line.slice(s.at[own[0]-1],s.at[Math.min(own.at(-1)+1,s.stops.length-1)]+1)
    out[code].spur={stops:own.map(i=>station(s.stops[i])),path:coords(track)}
    km+=length(track)
  }
  report.push([code,color,out[code].stops.length+(out[code].spur?.stops.length??0),'stops',out[code].path.length+(out[code].spur?.path.length??0),'points',(km/1000).toFixed(1),'km'])
}
// The same name on two lines must mean one interchange.
const seen=new Map,problems=[]
for(const [code,line] of Object.entries(out))for(const [name,lat,lon] of [...line.stops,...(line.spur?.stops??[])]){
  const other=seen.get(name)
  if(other&&other.code!==code&&metres(other,{lat,lon})>900)problems.push(`${name}: ${other.code} and ${code} are ${Math.round(metres(other,{lat,lon}))} m apart`)
  if(!other)seen.set(name,{code,lat,lon})
}
if(problems.length)throw Error(problems.join('\n'))
await writeFile(new URL('../public/data/paris.json',import.meta.url),JSON.stringify(out))
for(const row of report)console.log(...row)
