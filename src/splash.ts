import {istanbul} from './region.ts'
import {tr} from './i18n.ts'
import './splash.css'

/** Opening screen, one of three at random: metro lines meeting at the mark,
 *  a train at the platform, or the name on a station board. Shown once per
 *  visit, so changing city does not replay it. */
const kinds=['lines','platform','board'] as const
type Kind=typeof kinds[number]
const fade=600
const hues=['#ffa51f','#ff4649','#b9c6d2','#16b7ed','#04c796','#deba6b','#ab8cfa','#26d1c8','#c67845','#ff7792','#3793fa','#95d940','#e254a5','#dc263c']

// Isometric helpers for the tram screens: x runs along the track, y across it, z up.
const iso=(x:number,y:number,z:number)=>`${((x-y)*.866).toFixed(1)},${((x+y)*.5-z).toFixed(1)}`
const face=(points:[number,number,number][],fill:string,extra='')=>`<polygon points="${points.map(p=>iso(...p)).join(' ')}" fill="${fill}" ${extra}/>`
/** One car seen from above and in front: roof, the side with its band and windows, and the cab end. */
function tramCar(){
  const L=118,W=36,H=40,a=-L/2,b=L/2,s=W/2
  const side=(x0:number,x1:number,z0:number,z1:number,fill:string)=>face([[x0,s,z0],[x1,s,z0],[x1,s,z1],[x0,s,z1]],fill)
  const front=(y0:number,y1:number,z0:number,z1:number,fill:string)=>face([[b,y0,z0],[b,y1,z0],[b,y1,z1],[b,y0,z1]],fill)
  const windows=[-50,-22,6,34].map(x=>side(x,x+18,20,33,'#15223c')).join('')
  const doors=[-29,27].map(x=>side(x,x+5,6,33,'#cfd6df')).join('')
  return `<ellipse cx="6" cy="14" rx="74" ry="30" fill="#000" opacity=".28"/>
    ${side(a,b,0,H,'#e4e9ef')}${side(a,b,9,17,'#e8352a')}${windows}${doors}${side(a,b,0,4,'#1a2233')}
    ${front(-s,s,0,H,'#f6f8fa')}${front(-s,s,9,17,'#d9291f')}${front(-s+4,s-4,20,34,'#15223c')}${front(-s,s,0,4,'#1a2233')}
    <circle cx="${iso(b,-s+7,13).split(',')[0]}" cy="${iso(b,-s+7,13).split(',')[1]}" r="2.6" fill="#fff3c4"/><circle cx="${iso(b,s-7,13).split(',')[0]}" cy="${iso(b,s-7,13).split(',')[1]}" r="2.6" fill="#fff3c4"/>
    ${face([[a,-s,H],[b,-s,H],[b,s,H],[a,s,H]],'#fbfcfd')}${face([[-30,-9,H+3],[30,-9,H+3],[30,9,H+3],[-30,9,H+3]],'#cdd5de')}`
}
/** A straight isometric track with three stops; the car calls at each and rests at the last. */
function tramScene(day:boolean){
  const stops:[number,string][]=[[-190,'#ffa51f'],[-30,'#16b7ed'],[130,'#e8352a']]
  const ground=day?'#d9d3c4':'#1b2433',slab=day?'#fbf8f0':'#2a3649',edge=day?'#c9c2b0':'#141b27',rail=day?'#8d8674':'#4b5a72'
  const rails=[-11,11].map(y=>`<line x1="${iso(-520,y,0).split(',')[0]}" y1="${iso(-520,y,0).split(',')[1]}" x2="${iso(520,y,0).split(',')[0]}" y2="${iso(520,y,0).split(',')[1]}" stroke="${rail}" stroke-width="3"/>`).join('')
  const bed=face([[-520,-24,0],[520,-24,0],[520,24,0],[-520,24,0]],ground)
  const platforms=stops.map(([x,c])=>{
    const p=iso(x+34,58,34).split(','),q=iso(x+34,58,6).split(',')
    return face([[x-52,30,0],[x+52,30,0],[x+52,30,-7],[x-52,30,-7]],edge)+face([[x-52,30,6],[x+52,30,6],[x+52,72,6],[x-52,72,6]],slab)+
      face([[x-52,72,6],[x+52,72,6],[x+52,72,-1],[x-52,72,-1]],edge)+face([[x+52,30,6],[x+52,72,6],[x+52,72,-1],[x+52,30,-1]],edge)+
      face([[x-52,30,6],[x+52,30,6],[x+52,35,6],[x-52,35,6]],'#ffd21f')+
      `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${day?'#6b6557':'#8f9db3'}" stroke-width="2.5"/><circle cx="${p[0]}" cy="${p[1]}" r="8" fill="${c}" stroke="${day?'#fbf8f0':'#0c1017'}" stroke-width="2.5"/>`
  }).join('')
  return `<svg viewBox="0 0 393 852" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g transform="translate(176 372)">${bed}${rails}<g class="sp-car">${tramCar()}</g>${platforms}</g></svg>`
}
function pick():Kind{
  const forced=new URLSearchParams(location.search).get('splash') as Kind|null
  if(forced&&kinds.includes(forced))return forced
  let last=-1
  try{last=Number(localStorage.getItem('ts:splash:last')??-1)}catch{}
  let i=Math.floor(Math.random()*kinds.length)
  if(i===last)i=(i+1+Math.floor(Math.random()*2))%kinds.length
  try{localStorage.setItem('ts:splash:last',String(i))}catch{}
  return kinds[i]
}
export function showSplash(){
  const params=new URLSearchParams(location.search)
  try{
    if(params.get('splash')==='0'||!params.has('splash')&&sessionStorage.getItem('ts:splash'))return
    sessionStorage.setItem('ts:splash','1')
  }catch{}
  const kind=pick(),host=document.createElement('div')
  // The tram screens run a little longer, so the car reaches its last stop.
  const shortest=/^(tram|tramday|car)$/.test(params.get('splash')??'')?4100:2900
  const cities='Tokyo · İstanbul'
  const name='<b>METRO</b> <b>SIMULATOR</b>'
  host.id='splash';host.dataset.kind=kind
  const preview=params.get('splash')
  if(preview==='tram'||preview==='tramday'||preview==='car'){
    // Candidate opening screens, reachable only by address until one is chosen.
    host.dataset.kind=preview
    if(preview==='car'){
      const route='M-10 120 H120 Q170 120 170 170 V330 Q170 426 196 426'
      host.innerHTML=`<svg viewBox="0 0 393 852" preserveAspectRatio="xMidYMid slice" fill="none" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M403 210 H290 Q240 210 240 260 V380 Q240 426 196 426" stroke="#ff4649" opacity=".55"/><path d="M-10 640 H90 Q140 640 140 590 V480 Q140 426 196 426" stroke="#16b7ed" opacity=".55"/>
        <path d="M403 720 H300 Q250 720 250 670 V480 Q250 426 196 426" stroke="#04c796" opacity=".55"/><path d="${route}" stroke="#ffa51f"/>
        <g fill="#0c1017" stroke-width="5"><circle cx="120" cy="120" r="9" stroke="#ffa51f"/><circle cx="170" cy="270" r="9" stroke="#ffa51f"/><circle cx="196" cy="426" r="13" stroke="#fff"/></g>
        <g stroke="none"><rect x="-23" y="-10" width="46" height="20" rx="6" fill="#f6f8fa"/><rect x="-23" y="-2.5" width="46" height="5" fill="#e8352a"/><rect x="11" y="-7.5" width="8" height="15" rx="2.5" fill="#15223c"/><rect x="-19" y="-7.5" width="5" height="15" rx="2" fill="#15223c" opacity=".7"/>
          <animateMotion dur="3.3s" fill="freeze" rotate="auto" calcMode="spline" keyTimes="0;.27;.37;.62;.72;1" keyPoints="0;.22;.22;.52;.52;1" keySplines=".3 0 .3 1;0 0 1 1;.4 0 .3 1;0 0 1 1;.4 0 .2 1" path="${route}"/></g></svg>
        <div class="sp-centre low"><h1>${name}</h1><p>${cities.toLocaleUpperCase('tr')}</p></div>`
    }else host.innerHTML=tramScene(preview==='tramday')+`<div class="sp-centre low"><h1>${name}</h1><p>${cities.toLocaleUpperCase('tr')}</p></div>`
  }else if(kind==='lines'){
    // Six lines draw in from the edges and meet where the mark appears.
    const routes:[string,string,number][]=[
      ['M-10 120 H120 Q170 120 170 170 V330 Q170 426 196 426','#ffa51f',1],['M403 210 H290 Q240 210 240 260 V380 Q240 426 196 426','#ff4649',1],
      ['M-10 640 H90 Q140 640 140 590 V480 Q140 426 196 426','#16b7ed',1],['M403 720 H300 Q250 720 250 670 V480 Q250 426 196 426','#04c796',1],
      ['M60 -10 V250 Q60 300 110 300 H150','#ab8cfa',.7],['M330 862 V620 Q330 570 280 570 H250','#e254a5',.7]]
    const stops:[number,number,string][]=[[120,120,'#ffa51f'],[290,210,'#ff4649'],[90,640,'#16b7ed'],[300,720,'#04c796'],[60,180,'#ab8cfa'],[330,680,'#e254a5']]
    host.innerHTML=`<svg viewBox="0 0 393 852" preserveAspectRatio="xMidYMid slice" fill="none" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      ${routes.map(([d,c,o],i)=>`<path pathLength="1" d="${d}" stroke="${c}" opacity="${o}" style="animation-delay:${i*70}ms"/>`).join('')}
      <g fill="#0c1017" stroke-width="5">${stops.map(([x,y,c],i)=>`<circle cx="${x}" cy="${y}" r="9" stroke="${c}" style="animation-delay:${520+i*70}ms"/>`).join('')}</g></svg>
      <div class="sp-centre"><img src="./mark.svg" alt=""><h1>${name}</h1><p>${cities.toLocaleUpperCase('tr')}</p></div>`
  }else if(kind==='platform'){
    host.innerHTML=`<div class="sp-photo" style="background-image:url('${istanbul?'./art/m1a.jpg':'./art/photo/G.webp'}')"></div>
      <div class="sp-copy"><img src="./mark.svg" alt=""><h1><b>Metro</b> <b>Simulator</b></h1>
        <p>${tr('実在の地下鉄路線に乗る、運転する。','Ride or drive real metro lines.','Gerçek metro hatlarında yolcu ya da makinist ol.')}<br>${cities}</p></div>
      <div class="sp-bar"><i></i></div>`
  }else{
    host.innerHTML=`<div class="sp-hang"><i></i><i></i>
        <div class="sp-sign"><div class="sp-band"></div><div class="sp-name"><img src="./mark.svg" alt=""><h1>${name}</h1></div>
          <div class="sp-dots">${hues.map((c,i)=>`<i style="background:${c};animation-delay:${750+i*35}ms"></i>`).join('')}</div></div>
        <div class="sp-led"><div>TOKYO <span>${tr('13 路線','13 LINES','13 HAT')}</span></div><div>İSTANBUL <span>M1A</span></div></div>
      </div><p class="sp-note">${tr('まもなく発車','Now boarding','Biniş başladı')}</p>`
  }
  document.body.append(host)
  const opened=performance.now()
  return {
    /** Fade out once the page behind is ready and the screen has been up long enough. */
    async finish(){
      await new Promise(resolve=>setTimeout(resolve,Math.max(0,shortest-(performance.now()-opened))))
      host.classList.add('out')
      setTimeout(()=>host.remove(),fade)
    }
  }
}
