import {istanbul} from './region.ts'
import {destIndex,type Journey} from './lines.ts'
import {$,all,badge,escape,icon} from './ui.ts'
import {tr,local,lineName,modelName,stationName} from './i18n.ts'
import {displayCode,displayText} from './identity.ts'
import './loader.css'

/** Three loading screens for a ride, shown in turn at random:
 *  the station departure board, the train itself, and the line diagram. */
const kinds=['board','photo','route'] as const
type Kind=typeof kinds[number]
let last=-1,done=0

export function showLoader(plan:Journey,photo:string){
  const forced=new URLSearchParams(location.search).get('loader') as Kind|null
  let pick=forced&&kinds.includes(forced)?kinds.indexOf(forced):Math.floor(Math.random()*kinds.length)
  // Never the same screen twice running.
  if(!forced&&pick===last)pick=(pick+1+Math.floor(Math.random()*2))%kinds.length
  last=pick;done=0
  const kind=kinds[pick],{line,start,dir}=plan
  const origin=line.stops[start],dest=line.stops[destIndex(plan)]??line.stops.at(dir>0?-1:0)!
  const name=escape(lineName(line.code)),model=escape(modelName(line))
  const cars=line.train.count+tr('両編成',' cars')
  const toward=escape(tr(stationName(dest)+' 行','to '+stationName(dest),stationName(dest)+' yönü'))
  const mark=badge(line,line.code)
  const foot='<div class="ld-foot"><span id="loading-message"></span><b id="loading-percent"></b></div>'
  const cancel=`<button class="ld-cancel" data-do="cancel-load">${tr('キャンセル','Cancel')}</button>`
  const upper=(s:string)=>escape(s.toLocaleUpperCase(document.documentElement.lang))
  let body=''
  if(kind==='board'){
    const now=new Date(),clock=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0')
    const stages=[tr('線路と駅','Tracks and stations','Hat ve istasyonlar'),tr('照明とマテリアル','Lighting and materials'),tr('車両とホーム','Train and platform','Tren ve peron')]
    body=`<div class="ld-top"><img src="./mark.svg" alt=""><span>${istanbul?'İSTANBUL METRO':local('TOKYO SUBWAY')}</span><time>${clock}</time></div>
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
        <div class="ld-train"><img src="./mark.svg" alt=""></div>
      </div>${foot}${cancel}`
  }
  const host=$('#loading')
  host.dataset.kind=kind
  host.style.setProperty('--line',line.color)
  host.innerHTML=`<div class="ld ld-${kind}">${body}</div>`
  host.hidden=false
  updateLoader(tr('車両を準備中','Preparing train'),0)
}

/** Stage text from the game, with overall progress from 0 to 1 when it is known. */
export function updateLoader(text:string,progress?:number){
  const host=$('#loading')
  if(!host.dataset.kind||!$('#loading-percent'))return
  if(progress!==undefined)done=Math.max(done,Math.min(1,progress))
  $('#loading-message').textContent=displayText(text).replace(/[\s　·]*\d+%$/,'')
  $('#loading-percent').textContent=Math.round(done*100)+'%'
  host.style.setProperty('--done',String(done))
  all('.ld-blocks i',host).forEach((block,i,list)=>block.classList.toggle('on',i<Math.round(done*list.length)))
  const ready=tr('完了','Ready','Hazır'),waiting=tr('待機中','Waiting','Bekliyor')
  // Tracks, then materials by percentage, then the train and platform.
  const state=[done>=.1?ready:'…',done<.1?waiting:done>=.72?ready:Math.round((done-.1)/.62*100)+'%',done<.74?waiting:done>=.99?ready:'…']
  all('.ld-rows div',host).forEach((row,i)=>{
    $('i',row).textContent=state[i]
    row.classList.toggle('wait',state[i]===waiting)
  })
}
