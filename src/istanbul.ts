import {shell} from './shell.ts'
import {$,prefs,savePrefs,toast,icon} from './ui.ts'
import {line,stations,level} from './m1a.ts'
import {registerStops,setLanguage} from './i18n.ts'
import {settings as preferences,modal} from './dialogs.ts'
import type {Game} from './game.ts'
import type {Journey} from './lines.ts'
import type {Mode} from './simulation.ts'
import './istanbul.css'

export function istanbul(){
 setLanguage('en')
 document.title='İstanbul • M1A Metro Simulator'
 registerStops(line.stops)
 $('#app').innerHTML=shell
 const hub=$('#hub'),dialog=$<HTMLDialogElement>('#modal'),loading=$('#loading')
 hub.id='terminal'
 hub.style.setProperty('--train-photo','url("'+new URL('./art/m1a.jpg?v=541c',location.href).href+'")')
 $('.dialog-head').insertAdjacentHTML('beforeend','<button data-do="close" aria-label="Close">✕</button>')
 const params=new URLSearchParams(location.search)
 let start=Math.min(17,Math.max(0,parseInt(params.get('stop')||'0')||0))
 let dir:1|-1=start===17||start>0&&params.get('dir')==='-1'?-1:1
 let game:Game|undefined,request=0
 const controls=()=>modal('Controls','<p><b>1–7</b> &nbsp; Cab, interior, window, exterior, front, platform and roadside views</p><p><b>W A S D</b> &nbsp; Walk in the carriage</p><p><b>C</b> &nbsp; Switch between ride and drive</p><p><b>Space</b> &nbsp; Open or close doors</p><p><b>↑ / N / ↓</b> &nbsp; Power, coast and brake</p><p><b>G / L</b> &nbsp; Map and line profile</p><p><b>P / M / H</b> &nbsp; Pause, mute and hide controls</p>')
 function settings(){
  preferences()
  const time=dialog.querySelector('[data-val="real"]')
  if(time)time.textContent='İstanbul time'
 }
 const sound=()=>{prefs.muted=!prefs.muted;savePrefs();game?.applySettings()}
 const full=()=>void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>toast('Fullscreen unavailable'))
 function back(){
  request++;game?.dispose();game=undefined;loading.hidden=true;$('#game').hidden=true;hub.hidden=false;render()
 }
 function chart(_:unknown,d:number){
  start=line.stops.reduce((n,s,i)=>Math.abs(s.d-d)<Math.abs(line.stops[n].d-d)?i:n,0)
  $('#game').hidden=true;hub.hidden=false;render()
 }
 function resume(){hub.hidden=true;$('#game').hidden=false;game?.fromMap()}
 async function play(mode:Mode,plan:Journey={line,start,dir}){
  const token=++request
  const audio=game?.audioContext??new AudioContext()
  void audio.resume().catch(()=>{})
  game?.dispose(true); game=undefined
  loading.hidden=false;$('#preparing').textContent='M1A  •  '+plan.line.stops[plan.start].name
  $('#loading-message').textContent='Preparing train'
  try{
   const {Game}=await import('./game.ts')
   if(token!==request){void audio.close();return}
   const instance=new Game({M1A:line},plan,mode,audio,{back,chart,sound,full,help:controls,settings,restart:play,vehicles:()=>({vehicles:[],now:Date.now()}),message:t=>$('#loading-message').textContent=t})
   game=instance;hub.hidden=true;$('#game').hidden=false
   await instance.open()
   if(token===request){loading.hidden=true;instance.begin()}
  }catch(e){if(token===request){console.error(e);back();toast('Could not start the train. Check WebGL 2 and reload.')}}
 }
 const points=stations.map(([,lat,lon])=>[(lon-28.81)*4820+22,(41.054-lat)*5260+28])
 function render(){
  if(!start)dir=1
  if(start===17)dir=-1
  const end=dir===1?17:0
  const active=points.slice(Math.min(start,end),Math.max(start,end)+1)
  const markers=points.map(([x,y],i)=>{
   const left=i>=6&&i<=9,top=i>=12&&i<=15
   const X=top?x:left?x-13:x+13,Y=top?y-14:i===17?y+13:y+4
   const align=left?'end':'start'
   return `<g data-stop="${i}" class="ist-stop">${i===start?`<circle cx="${x}" cy="${y}" r="18" fill="#f734493d"/>`:''}<circle cx="${x}" cy="${y}" r="${i===start?9:6}" fill="${i===start?'#ff3649':'white'}" stroke="#191f31" stroke-width="2"/><text transform="translate(${X} ${Y}) rotate(${top?-52:0})" text-anchor="${align}" fill="${i===start?'#ffb197':'white'}">${i===16?'DTM':stations[i][0]}</text></g>`
  }).join('')
  hub.innerHTML=`<header><b><i>M</i> İSTANBUL <small>METRO SIMULATOR</small></b><nav><a href="?lang=en">Tokyo</a><button data-ctl="help">Controls</button><button data-ctl="settings">${icon('Settings',18)}</button></nav></header>
  <main><section class="ist-info"><div class="ist-photo"></div><article>
  <div class="ist-tag"><strong>M1A</strong> AIRPORT LINE</div>
  <h1>Yenikapı <span>↔</span><br>Atatürk Havalimanı</h1>
  <p>18 stations &nbsp; · &nbsp; 7 underground &nbsp; · &nbsp; 4 cars</p>
  <label>Departure station<select id="origin">${stations.map(([n],i)=>`<option value="${i}" ${i===start?'selected':''}>${String(i+1).padStart(2,'0')}　${n}</option>`).join('')}</select></label>
  <div class="ist-dir"><button data-ctl="reverse" title="Reverse direction">⇄</button><div><small>Direction</small><b>${stations[end][0]}</b></div><em>${Math.abs(end-start)} stops</em></div>
  <div class="ist-actions"><button data-ctl="ride">Ride</button><button data-ctl="drive">Drive</button></div>
  ${game?'<button class="ist-resume" data-ctl="resume">Resume current journey</button>':''}</article></section>
  <section class="ist-map"><div class="ist-cap">EUROPEAN SIDE <span>İSTANBUL &nbsp; / &nbsp; TR</span></div>
  <svg viewBox="0 0 866 496" role="img" aria-label="M1A schematic station map">
  <path d="M0 488L61 465 100 469 149 440 184 447 248 417 302 415 352 386 394 400 428 387 490 396 570 351 654 324 701 314 735 292 788 270 866 218V500H0Z" fill="#17445a"/>
  <path d="M488 -8L534 52 552 118 603 165 680 177 776 218 836 254" fill="none" stroke="#17445a" stroke-linejoin="round" stroke-width="22"/>
  <text x="575" y="447" font-size="15" fill="#74abc3" letter-spacing="4">MARMARA DENİZİ</text>
  <polyline points="${points.join(' ')}" stroke="#657185" stroke-width="6" fill="none"/>
  <polyline points="${active.join(' ')}" stroke="#ff4054" stroke-width="6" stroke-linejoin="round" fill="none"/>
  ${markers}</svg><div class="ist-cap"><b>${level(start)} · ${stations[start][0]}</b><span>${stations[start][4]||'M1A'}</span></div></section></main>
  <footer>Independent simulation · Approximate routes and scenery <a href="./licenses/istanbul.txt" target="_blank">Sources &amp; credits</a></footer>`
  $<HTMLSelectElement>('#origin').onchange=e=>{start=Number((e.target as HTMLSelectElement).value);render()}
 }
 $('#loading button').textContent='Cancel'
 $('#app').addEventListener('click',e=>{
  const b=(e.target as HTMLElement).closest<HTMLElement>('[data-stop],button')
  if(!b)return
  const d=b.dataset
  if(d.stop){start=Number(d.stop);render()}
  if(d.pref){Object.assign(prefs,{[d.pref]:d.val==='true'?true:d.val==='false'?false:d.val});savePrefs();game?.applySettings();dialog.querySelectorAll('[data-pref="'+d.pref+'"]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))}
  if(d.do==='sound')sound()
  if(d.do==='cancel-load')back()
  if(d.do==='close'||d.do==='close-modal')dialog.close()
  if(d.ctl==='reverse'){if(start===0||start===17)start=17-start;dir=dir===1?-1:1;render()}
  if(d.ctl==='ride'||d.ctl==='drive')void play(d.ctl)
  if(d.ctl==='resume')resume()
  if(d.ctl==='settings')settings()
  if(d.ctl==='help'||d.do==='help')controls()
  if(d.do==='credits')modal('Sources & credits','<a href="./licenses/istanbul.txt" target="_blank">M1A sources and credits</a>')
 })
 $('#app').addEventListener('input',e=>{const t=e.target as HTMLInputElement;if(t.type==='range'){prefs.volume=Number(t.value)/100;savePrefs();game?.applySettings();$('#vol-val').textContent=t.value+'%'}})
 window.addEventListener('keydown',e=>{if(dialog.open||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.code==='KeyM')sound()
  else if(game?.onMap){if(e.code==='KeyG'||e.code==='Escape')resume()}
  else game?.key(e)
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden)game?.autoPause()})
 render()
}
