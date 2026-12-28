import {istanbul,paris} from './region.ts'
import {tr} from './i18n.ts'
import './splash.css'

/** Opening screen, one of three at random: metro lines meeting at the mark,
 *  a train at the platform, or the name on a station board. Shown once per
 *  visit, so changing city does not replay it. */
const kinds=['lines','platform','board'] as const
type Kind=typeof kinds[number]
const shortest=2900,fade=600
const hues=['#ffa51f','#ff4649','#b9c6d2','#16b7ed','#04c796','#deba6b','#ab8cfa','#26d1c8','#c67845','#ff7792','#3793fa','#95d940','#e254a5','#0087d5']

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
  const cities='Tokyo · İstanbul · Paris'
  const name='<b>METRO</b><b>SHIFT</b>'
  host.id='splash';host.dataset.kind=kind
  if(kind==='lines'){
    // Six lines draw in from the edges and meet where the mark appears.
    const routes:[string,string,number][]=[
      ['M-10 120 H120 Q170 120 170 170 V330 Q170 426 196 426','#ffa51f',1],['M403 210 H290 Q240 210 240 260 V380 Q240 426 196 426','#ff4649',1],
      ['M-10 640 H90 Q140 640 140 590 V480 Q140 426 196 426','#16b7ed',1],['M403 720 H300 Q250 720 250 670 V480 Q250 426 196 426','#04c796',1],
      ['M60 -10 V250 Q60 300 110 300 H150','#ab8cfa',.7],['M330 862 V620 Q330 570 280 570 H250','#e254a5',.7]]
    const stops:[number,number,string][]=[[120,120,'#ffa51f'],[290,210,'#ff4649'],[90,640,'#16b7ed'],[300,720,'#04c796'],[60,180,'#ab8cfa'],[330,680,'#e254a5']]
    host.innerHTML=`<svg viewBox="0 0 393 852" preserveAspectRatio="xMidYMid slice" fill="none" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      ${routes.map(([d,c,o],i)=>`<path pathLength="1" d="${d}" stroke="${c}" opacity="${o}" style="animation-delay:${i*70}ms"/>`).join('')}
      <g fill="#0c1017" stroke-width="5">${stops.map(([x,y,c],i)=>`<circle cx="${x}" cy="${y}" r="9" stroke="${c}" style="animation-delay:${520+i*70}ms"/>`).join('')}</g></svg>
      <div class="sp-centre"><img src="./mark.png" alt=""><h1>${name}</h1><p>${cities.toLocaleUpperCase('tr')}</p></div>`
  }else if(kind==='platform'){
    host.innerHTML=`<div class="sp-photo" style="background-image:url('${istanbul?'./art/m1a.jpg?v=541d':paris?'./art/l6.jpg':'./art/photo/G.webp'}')"></div>
      <div class="sp-copy"><img src="./mark.png" alt=""><h1><b>Metro</b><b>Shift</b></h1>
        <p>${tr('実在の地下鉄路線に乗る、運転する。','Ride or drive real metro lines.','Gerçek metro hatlarında yolcu ya da makinist ol.')}<br>${cities}</p></div>
      <div class="sp-bar"><i></i></div>`
  }else{
    host.innerHTML=`<div class="sp-hang"><i></i><i></i>
        <div class="sp-sign"><div class="sp-band"></div><div class="sp-name"><img src="./mark.png" alt=""><h1>${name}</h1></div>
          <div class="sp-dots">${hues.map((c,i)=>`<i style="background:${c};animation-delay:${750+i*35}ms"></i>`).join('')}</div></div>
        <div class="sp-led"><div>TOKYO <span>${tr('13 路線','13 LINES','13 HAT')}</span></div><div>İSTANBUL <span>M1A</span></div><div>PARIS <span>6</span></div></div>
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
