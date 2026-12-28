import {istanbul,paris} from './region.ts'
import {destIndex,type Journey} from './lines.ts'
import {$,all,badge,escape,icon} from './ui.ts'
import {tr,local,lineName,modelName,stationName} from './i18n.ts'
import {displayCode,displayText} from './identity.ts'
import {isoScene} from './isotrain.ts'
import {tipsHolder,startTips,stopTips} from './loader-tips.ts'
import './loader.css'

/** The ride loading screen is a small model of a station: the line's own train runs out of
 *  the tunnel as the ride loads and stands at the platform when it is ready. The older screens
 *  (drawn train, departure board, train photo, line diagram) remain behind ?loader=. */
const kinds=['model','rail','board','photo','route'] as const
type Kind=typeof kinds[number]
let done=0,tipTurn=0

export function showLoader(plan:Journey,photo:string){
  const forced=new URLSearchParams(location.search).get('loader') as Kind|null
  done=0
  const kind=forced&&kinds.includes(forced)?forced:'model',{line,start,dir}=plan
  const origin=line.stops[start],dest=line.stops[destIndex(plan)]??line.stops.at(dir>0?-1:0)!
  const name=escape(lineName(line.code)),model=escape(modelName(line))
  const cars=line.train.count+tr('両編成',' cars')
  const toward=escape(tr(stationName(dest)+' 行','to '+stationName(dest),stationName(dest)+' yönü'))
  const mark=badge(line,line.code)
  const foot='<div class="ld-foot"><span id="loading-message"></span><b id="loading-percent"></b></div>'
  const cancel=`<button class="ld-cancel" data-do="cancel-load">${tr('キャンセル','Cancel')}</button>`
  const upper=(s:string)=>escape(s.toLocaleUpperCase(document.documentElement.lang))
  let body=''
  if(kind==='model'){
    // A stylesheet would look for the picture beside itself, so the mask is named from the page.
    const tint=new URL('./loader/tint.webp',document.baseURI).href
    const art=(name:string,cls:string)=>`<img class="${cls}" src="./loader/${name}.webp" alt="" draggable="false">`
    body=`<div class="ld-stage"><div class="ld-scene">${art(istanbul?'ground':'ground-tokyo','')}<i class="ld-tint" style="-webkit-mask-image:url(${tint});mask-image:url(${tint})"></i>${art('train-'+(paris?'L6':line.train.code),'ld-run')}${art('front','')}</div></div>
      <div class="ld-top">${mark}<small>${name} · ${toward}</small><b>${escape(stationName(origin))}</b><em id="loading-status"></em></div>
      <div class="ld-low">${tipsHolder()}<div class="ld-foot"><span id="loading-message"></span><b id="loading-percent"></b></div><div class="ld-bar"><i></i></div>${cancel}</div>`
  }else if(kind==='rail'){
    // The train runs in from two stops back and pulls up where the ride begins.
    const calls=[start-2*dir,start-dir,start].map((i,n)=>{
      const s=line.stops[i]
      return {label:s?escape(stationName(s)):'',note:n===2?upper(tr('ここから出発','Your train starts here','Trenin buradan kalkıyor')):s?escape(displayCode(s.code)):'',colour:n===2?'#fff':line.color}
    })
    body=`<div class="ld-top">${mark}<div><b>${name}</b><span>${model} · ${toward}</span></div></div>
      ${isoScene(line.train,calls)}${foot}${cancel}`
  }else if(kind==='board'){
    const now=new Date(),clock=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0')
    const stages=[tr('線路と駅','Tracks and stations','Hat ve istasyonlar'),tr('照明とマテリアル','Lighting and materials'),tr('車両とホーム','Train and platform','Tren ve peron')]
    body=`<div class="ld-top"><img src="./mark.png" alt=""><span>${istanbul?'İSTANBUL METRO':paris?'PARIS MÉTRO':local('TOKYO SUBWAY')}</span><time>${clock}</time></div>
      <div class="ld-sign">
        <div class="ld-head"><span>${upper(tr('発車案内','Departures','Kalkışlar'))} · ${upper(stationName(origin))}</span><span>${escape(displayCode(origin.code))}</span></div>
        <div class="ld-dest">${mark}<b>${upper(stationName(dest))}</b></div>
        <div class="ld-via">${name} · ${model} · ${cars}</div>
        <div class="ld-rows">${stages.map(s=>`<div><span>${s}</span><i></i></div>`).join('')}</div>
      </div>
      <div class="ld-blocks">${'<i></i>'.repeat(16)}</div>${foot}${cancel}`
  }else if(kind==='photo'){
    body=`<div class="ld-img" style="background-image:url('${photo}')"></div>
      <button class="ld-x" data-do="cancel-load" aria-label="${tr('キャンセル','Cancel')}">${icon('X',20)}</button>
      <div class="ld-body">
        <div class="ld-eyebrow">${upper(tr('まもなく発車','Now boarding','Biniş başladı'))} · ${upper(stationName(origin))}</div>
        <h2>${name}</h2>
        <div class="ld-meta">${mark}<span>${model} · ${cars} · ${toward}</span></div>
        <div class="ld-line"><i></i></div>${foot}
      </div>`
  }else{
    const stop=(i:number,cls:string,note='')=>{
      const s=line.stops[i]
      return s?`<div class="ld-stop ${cls}"><u></u><div><b>${escape(stationName(s))}</b><small>${escape(displayCode(s.code))}${note}</small></div></div>`:''
    }
    const before=stop(start-dir,'done')
    body=`<div class="ld-top">${mark}<div><b>${name}</b><span>${model} · ${toward}</span></div></div>
      <div class="ld-track ${before?'':'first'}"><i class="ld-fill"></i>${before}
        ${stop(start,'here',' · '+upper(tr('ここから出発','Your train starts here','Trenin buradan kalkıyor')))}
        ${stop(start+dir,'next')}${stop(start+2*dir,'after')}
        <div class="ld-train"><img src="./mark.png" alt=""></div>
      </div>${foot}${cancel}`
  }
  const host=$('#loading')
  host.dataset.kind=kind
  host.style.setProperty('--line',line.color)
  host.innerHTML=`<div class="ld ld-${kind}">${body}</div>`
  // Each ride opens on the next tip, so a short load still gets through them all in time.
  startTips(host,tipTurn++)
  window.clearTimeout(closing)
  host.classList.remove('out')
  host.hidden=false
  shown=0;opened=performance.now();previous=0
  paint()
  updateLoader(tr('車両を準備中','Preparing train'),.02)
}

/** Stage text from the game, with overall progress from 0 to 1 when it is known.
 *  The screen follows that target at an even pace so it never jumps or flashes by. */
export function updateLoader(text:string,progress?:number){
  const host=$('#loading')
  if(!host.dataset.kind||!$('#loading-percent'))return
  if(progress!==undefined)done=Math.max(done,Math.min(1,progress))
  $('#loading-message').textContent=displayText(text).replace(/[\s　·]*\d+%$/,'')
  if(!frame)frame=requestAnimationFrame(step)
}
const pace=.36,shortest=3000,fade=650
let shown=0,opened=0,frame=0,previous=0
let settle:(()=>void)|undefined
function step(now:number){
  const dt=Math.min(.05,(now-(previous||now))/1000)
  previous=now
  // Ease towards the target, quickest in the middle of the bar.
  shown=Math.min(done,shown+dt*pace*(.55+.9*Math.sin(Math.PI*Math.min(1,shown+.08))))
  paint()
  if(settle&&shown>=.999&&performance.now()-opened>=shortest){
    frame=0;const resolve=settle;settle=undefined;resolve();return
  }
  frame=shown<done||settle?requestAnimationFrame(step):0
  if(!frame)previous=0
}
function paint(){
  const host=$('#loading')
  if(!$('#loading-percent'))return
  $('#loading-percent').textContent=Math.round(shown*100)+'%'
  const status=document.getElementById('loading-status')
  if(status)status.textContent=shown<.995?tr('電車がまいります','Train approaching','Tren geliyor'):tr('到着しました','Train at the platform','Tren peronda')
  host.style.setProperty('--done',shown.toFixed(4))
  all('.ld-blocks i',host).forEach((block,i,list)=>block.classList.toggle('on',i<Math.round(shown*list.length)))
  const ready=tr('完了','Ready','Hazır'),waiting=tr('待機中','Waiting','Bekliyor')
  // Tracks, then materials by percentage, then the train and platform.
  const state=[shown>=.1?ready:'…',shown<.1?waiting:shown>=.72?ready:Math.round((shown-.1)/.62*100)+'%',shown<.74?waiting:shown>=.99?ready:'…']
  all('.ld-rows div',host).forEach((row,i)=>{
    $('i',row).textContent=state[i]
    row.classList.toggle('wait',state[i]===waiting)
  })
}
/** Resolves when the bar has run to the end and the screen has been up long enough to read. */
export function loaderComplete(){
  done=1
  return new Promise<void>(resolve=>{
    settle=resolve
    if(!frame)frame=requestAnimationFrame(step)
  })
}
/** Fade to the ride, or drop the screen at once when the load is cancelled. */
export function hideLoader(immediate=false){
  const host=$('#loading')
  cancelAnimationFrame(frame);frame=0;previous=0;settle=undefined
  window.clearTimeout(closing);stopTips()
  if(immediate||host.hidden){host.hidden=true;host.classList.remove('out');return}
  host.classList.add('out')
  closing=window.setTimeout(()=>{host.hidden=true;host.classList.remove('out')},fade)
}
let closing=0
