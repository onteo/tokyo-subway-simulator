import type {CameraType} from './game.ts'
import {icon,action,badge,escape,basis,$,all,prefs,operatorLabel,type Icon,doorIcon} from './ui.ts'
import {displayCode} from './identity.ts'
import {isEnglish,local,lineName,modelName,stationName,tr,serviceType} from './i18n.ts'
import {type Simulation,type Phase,arrivalWindow,notchLabel} from './simulation.ts'
import {clamp,jst,km} from './lines.ts'
import {driveKeys,emergency,fullPower,notchPosition} from './mascon.ts'
import {drivingSide} from './train/nose.ts'
import {manualStops} from './share.ts'
import {resultLinks} from './share-ui.ts'
import type {RecordUpdate} from './records.ts'
import {fullscreenButton} from './display.ts'

export const views:[CameraType,string,string,Icon][]=[
  ['cab','運転台','Cab','Gauge'],['passenger','客室','Interior','Armchair'],['window','窓際','Window','Eye'],
  ['exterior','車外','Exterior','TrainFront'],['front','前面','Front','Route']
]
if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('city')==='istanbul')
  views.push(['platform','Platform','Platform','MapPin'],['road','Road','Road','Camera'])
if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('city')==='paris')
  views.push(['platform','Platform','Platform','MapPin'])
function verticalProfile(sim:Simulation){
  const c=sim.course
  const begin=sim.calls[0].d
  const total=Math.max(.01,sim.final.d-begin)
  const data=Array.from({length:181},(_,i)=>c.frame(begin+total*i/180).y)
  const lo=Math.min(...data)-2,hi=Math.max(...data)+2
  const x=(d:number)=>4+312*clamp((d-begin)/total,0,1)
  const y=(m:number)=>46-41*(m-lo)/(hi-lo)
  const trace=data.map((z,i)=>(i?'L':'M')+(4+i/180*312).toFixed(2)+' '+y(z).toFixed(2)).join('')
  const grade=c.grade(sim.position)*1000
  const current=c.frame(sim.position).y
  const dots=sim.calls.map(p=>'<circle cx="'+x(p.d)+'" cy="'+y(c.frame(p.d).y)+'" r="2.3" fill="#fff"/>').join('')
  return '<div class="profile"><div><b>'+tr('走行区間の高低差','Elevation profile')+'</b><span>'+tr('推定勾配','Est. grade')+' '+(grade>0?'+':'')+grade.toFixed(1)+'‰</span></div>'+
    '<svg width="320" height="53" viewBox="0 0 320 53" role="img" aria-label="'+tr('駅の標高と推定勾配。高低差を強調した図です。','Station elevations and estimated grade. The vertical scale is exaggerated.')+'">'+
    '<path d="'+trace+'L316 53H4Z" fill="var(--route)" opacity=".13"/>'+
    '<path d="'+trace+'" stroke="var(--route)" stroke-width="1.8" stroke-linejoin="round" fill="none"/>'+dots+
    '<circle cx="'+x(sim.position)+'" cy="'+y(current)+'" r="4.25" fill="#0d1620" stroke="var(--route)" stroke-width="2.5"/></svg>'+
    '<div><small>'+escape(stationName(sim.calls[0].stop))+'</small><small>'+tr('高低差を強調・概算','Approximate · vertical scale exaggerated')+'</small><small>'+escape(stationName(sim.final.stop))+'</small></div></div>'
}
const act=(id:string,title:string,ic:Icon,cls='')=>`<button class="ib ${cls}" data-act="${id}" title="${title}" aria-label="${title}">${icon(ic,19)}</button>`
const labels:Record<Phase,[string,string]>={
  open:['ドア開','Doors open'],closing:['ドア閉扉中','Doors closing'],closed:['発車準備完了','Ready to depart'],
  driving:['走行中','In motion'],stopped:['停車','Stopped'],opening:['ドア開扉中','Doors opening'],
  missed:['停止位置超過','Overshot stop'],end:['終点','Last stop']
}
const gauge=`<svg class="speed-scale" width="164" height="110" viewBox="0 0 164 110" aria-hidden="true">
  <path id="gauge-bg" d="M 17,102 A 69,69 0 1 1 147,102" pathLength="100"/>
  <path id="gauge-fill" d="M 17,102 A 69,69 0 1 1 147,102" pathLength="100"/>
  ${Array.from({length:31},(_,i)=>{
    const a=(-200.17+220.34*i/30)*Math.PI/180,x=Math.cos(a),y=Math.sin(a),r=60-(i%5===0?6:2)
    return `<path d="M ${82+x*r} ${79+y*r} L${82+x*60} ${79+y*60}" stroke="${i%5===0?'#c0c9d1':'#758394'}" stroke-width="1.5"/>`
  }).join('')}
  </svg>`
const notchName=(n:number)=>n===emergency&&isEnglish()?'EB':notchLabel(n)
const notchKind=(n:number)=>n===0?tr('惰行','Coast'):n>0?tr('力行','Power'):tr('制動','Brake')
function sliderHTML(){
  const marks=Array.from({length:fullPower-emergency+1},(_,i)=>{
    const n=i+emergency
    return `<span data-notch="${n}" style="top:${notchPosition(n)*100}%">${notchName(n)}</span>`
  })
  return `<div class="mascon-panel glass">
    <b class="brake-end">↑ ${tr('制動','Brake')}</b>
    <div id="mascon" role="slider" aria-orientation="vertical" aria-label="${tr('マスコン','Master controller')}"
      aria-valuemin="${emergency}" aria-valuemax="${fullPower}" aria-valuenow="0" aria-disabled="true" tabindex="-1">
      <div class="notches" aria-hidden="true">${marks.join('')}<i class="grip"></i></div>
    </div>
    <b class="power-end">↓ ${tr('力行','Power')}</b>
  </div>`
}
function gaugeHTML(){
  return `<div class="speedo glass">
      <div class="dial">${gauge}<div><strong id="kmh">0</strong><small>km/h</small></div></div>
      <div class="drive-metrics">
        <div class="speed-limit" title="${tr('制限速度（km/h）','Speed limit (km/h)')}"><span id="limit">65</span></div>
        <div class="notch"><b id="notch">N</b><span id="brake-kind">${tr('惰行','Coast')}</span></div>
      </div>
      <div id="guidance"><span>${tr('目安','Target')} <b id="ideal"></b> km/h</span><span id="braking" title="${tr('制動距離','Braking distance')}"></span></div>
    </div>`
}
export class Hud {
  root:HTMLElement
  private sim:Simulation
  private clock=0
  private prev=''
  private text=new Map<string,HTMLElement>()
  private rail!:HTMLElement
  private arc!:SVGElement
  private slider:HTMLElement|null=null
  private mark?:HTMLElement
  private stamp=0
  private record?:RecordUpdate
  hidden=false
  constructor(game:HTMLElement,sim:Simulation,start:number,canvas?:HTMLCanvasElement){
    this.root=game;this.sim=sim;this.clock=start
    const line=sim.course.line
    game.style.setProperty('--route',line.color)
    game.innerHTML=`
      <canvas id="view"></canvas>
      <div id="heads-up"></div>

      <button data-act="hide" id="hud-return" hidden>${icon('Eye',18)}</button>
      <div id="pause-layer" hidden></div>
      <div id="route-layer" hidden></div>`
    if(canvas)$('#view',game).replaceWith(canvas)
    this.refreshLanguage()
  }
  board(sim:Simulation,clock:number){
    this.sim=sim;this.clock=clock;this.prev='';this.record=undefined;this.stamp=0
    $('#leg-score',this.root).hidden=true
    this.refreshLanguage()
  }
  // Only the HUD controls are rebuilt. Keep the canvas, the delegated game
  // listeners and the player's current view in place while the map is open.
  refreshLanguage(){
    const game=this.root
    const scoreVisible=$('#leg-score',game)?.hidden===false
    this.text.clear()
    // Closed menus are rendered on demand. Discard labels from the last visit.
    for(const layer of all('#pause-layer[hidden],#route-layer[hidden]',game))layer.replaceChildren()
    $('#view',game).setAttribute('aria-label',tr('地下鉄の3Dシミュレーター','3D subway simulator'))
    $('#hud-return',game).setAttribute('aria-label',tr('HUD を表示','Show HUD'))
    $('#heads-up',game).innerHTML=`
        <div class="game-top">
          <div class="trip-context">
          <button class="trip glass" data-act="line" title="${tr('停車駅と走行位置','Stops and current position (L)')}">
            <div class="trip-title"></div>
            <div class="next-stop"><span id="when">${tr('次は','Next')}</span><b id="next-name"></b><small id="next-id"></small><em id="meters"></em></div>
            <div id="journey-progress"><i></i></div>
          </button>
          <div class="identity-notice hud-identity"><span id="hud-operator"></span></div>
          <div id="passing" hidden></div>
          </div>
          <div class="right-tools">
            <button class="glass tools-toggle" data-act="tools" aria-expanded="false" title="${tr('設定','Settings')}" aria-label="${tr('設定','Settings')}">${icon('Settings',21)}</button>
            <div class="glass game-buttons">
              <time id="watch"></time>
              <button id="time-rate" class="ib" data-act="speed" title="${tr('時間倍率（T）','Simulation speed (T)')}">1×</button>
              ${act('pause',tr('一時停止（P）','Pause (P)'),'Pause')}${action('sound','Volume2',tr('サウンド（M）','Toggle sound (M)'),18,'sound')}
              ${act('hide',tr('HUD 表示切り替え（H）','Toggle HUD (H)'),'EyeOff')}
              ${act('pause',tr('メニュー（Esc）','Menu (Esc)'),'Settings','game-settings')}
              ${act('chart',tr('現在地と運行マップ（G）','Show my position on the network map (G)'),'MapIcon')}
            </div>
            <div id="state-pill" class="glass"><i></i><span></span>
              <button id="alight" data-act="alight" hidden title="${tr('ホームに降りる（E）','Step onto the platform (E)')}">
                ${icon('DoorOpen',15)}${tr('降りる','Get off')}<kbd>E</kbd></button>
            </div>
            <div id="in-car" class="glass" hidden>
              ${act('prev-car',tr('前の号車','Previous car'),'ChevronLeft')}
              <span id="car-id"></span>
              ${act('next-car',tr('後ろの号車','Next car'),'ChevronRight')}
              <button data-act="seat" id="sit">${tr('座る','Sit')}</button>
            </div>
          </div>
        </div>
        <div class="drive-bottom">
          ${gaugeHTML()}
          <div class="views-and-action">
            <div id="hint" class="glass"></div>
            <div class="glass views">${views.map(([key,ja,en,ic],i)=>
              `<button type="button" data-view="${key}" aria-label="${tr(ja+'視点',en+' view',local(en)+' görünümü')}" title="${tr(ja+'（'+(i+1)+'）',en+' ('+(i+1)+')',local(en)+' ('+(i+1)+')')}">${icon(ic,17)}<span>${tr(ja,en)}</span></button>`
            ).join('')}</div>
          </div>
          <div class="console glass">
            <button id="mode-swap" data-act="swap" title="${tr('乗車・運転の切り替え（C）','Switch between riding and driving (C)')}"></button>
            <div id="driver"></div>
            <button id="ride-info" data-act="line" title="${tr('停車駅と走行位置（L）','Stops and current position (L)')}"></button>
            <button id="follow" data-act="follow" title="${tr('実位置の参照を切り替え','Toggle live position updates')}" hidden></button>
          </div>
        </div>
        <div id="leg-score" class="glass" role="status" hidden></div>
        <div id="walk-pad" aria-label="${tr('ドラッグで歩く','Drag to walk')}" role="group"><i>${icon('Move',19)}</i></div>`
    this.rail=$('#journey-progress i',game)
    this.arc=game.querySelector<SVGElement>('#gauge-fill')!
    this.controls()
    this.identity()
    if(scoreVisible)this.showScore()
  }
  controls(){
    const {power,brake}=driveKeys[prefs.powerKey]
    const slide=prefs.mascon==='slider'
    const step=(act:'brake'|'power',label:string)=>{
      const key=act==='brake'?brake:power
      const title=act==='brake'?tr('ブレーキ側へ','Reduce power or increase braking'):tr('力行側へ','Reduce braking or increase power')
      return `<button data-act="${act}" title="${title} (${key.label})" aria-label="${label}">${icon(key.icon,19)}<span>${label}</span></button>`
    }
    const neutral=`<button data-act="neutral" title="${tr('惰行（N）','Coast (N)')}" aria-label="${tr('惰行','Coast')}">N</button>`
    const assist=tr('ブレーキ補助','Brake assist')
    this.root.dataset.mascon=prefs.mascon
    this.root.dataset.powerKey=prefs.powerKey
    $('#driver',this.root).innerHTML=`
      <button class="key-action" data-act="door" id="door"></button>
      ${slide?sliderHTML():`<div class="keys-drive">${step('brake',tr('制動','Brake'))}${neutral}${step('power',tr('力行','Power'))}</div>`}
      <div class="grid-n">
        ${slide?neutral:''}
        <button data-act="emergency" title="${tr('非常ブレーキ（B）','Emergency brake (B)')}" aria-label="${tr('非常ブレーキ','Emergency brake')}">${icon('OctagonAlert',22)}<span>${tr('非常',slide?'EB':'Emergency',slide?'İmdat':undefined)}</span></button>
        <button data-act="assist" id="assist" title="${assist}" aria-label="${assist}">${icon('ShieldCheck',22)}<span>${assist}</span></button>
        <button data-act="horn" id="horn" title="${tr('押している間、警笛を鳴らす（K）','Hold to sound the horn (K)')}" aria-keyshortcuts="K" aria-pressed="false">${icon('Megaphone',22)}<span>${tr('警笛','Horn')}</span></button>
      </div>`
    this.slider=this.root.querySelector('#mascon')
    this.mark=undefined
    this.mode()
    $('#hint',this.root).dataset.cue=''
  }
  private updateLever(notch:number){
    const slider=this.slider
    if(!slider||this.mark?.dataset.notch===String(notch))return
    this.mark?.classList.remove('selected')
    this.mark=$('[data-notch="'+notch+'"]',slider)
    this.mark.classList.add('selected')
    slider.style.setProperty('--position',this.mark.style.top)
    slider.setAttribute('aria-valuenow',String(notch))
    slider.setAttribute('aria-valuetext',notch===emergency?tr('非常ブレーキ','Emergency brake'):notchKind(notch)+' '+notchName(notch))
  }
  private identity(){
    const sim=this.sim,line=sim.course.line
    const dest=escape(stationName(sim.final.stop))
    $('.trip-title',this.root).innerHTML=`${badge(line,line.code)}<span class="trip-name">${escape(lineName(line.code))}${sim.plan.service||sim.plan.train?`<span class="run-type">${escape(serviceType(sim.service))}</span>`:''}</span>
      <span class="trip-dest">${tr(dest+'行','to '+dest,dest+' yönü')}</span>${icon('ChevronDown',16)}`
    $('#hud-operator',this.root).innerHTML=operatorLabel(line.code)
    this.put('next-id',displayCode((sim.stopped?sim.current:sim.target).stop.code))
  }
  private coached=false
  /** First time in the cab: point at brake assist, which makes the stops for a new driver. */
  private coach(){
    if(this.coached||this.sim.mode!=='drive')return
    const button=$('#assist')
    if(!button?.offsetParent)return
    this.coached=true
    try{if(localStorage.getItem('ts:tip:assist'))return;localStorage.setItem('ts:tip:assist','1')}catch{return}
    const tip=document.createElement('div')
    tip.id='assist-tip';tip.setAttribute('role','status')
    tip.innerHTML=`<b>${icon('ShieldCheck',17)}${tr('ブレーキ補助','Brake assist','Fren yardımı')}</b><p>${tr('オンにすると、駅やカーブの手前で列車が自動でブレーキをかけます。','Turn it on and the train brakes for stations and curves by itself.','Açarsan tren duraklardan ve virajlardan önce kendiliğinden fren yapar.')}</p><button type="button">${tr('わかった','Got it','Anladım')}</button>`
    this.root.append(tip)
    const place=()=>{const r=button.getBoundingClientRect(),h=this.root.getBoundingClientRect(),w=tip.offsetWidth
      const left=clamp(r.left+r.width/2-w/2,h.left+10,h.right-w-10)
      tip.style.left=left-h.left+'px';tip.style.top=r.top-h.top-tip.offsetHeight-12+'px'
      tip.style.setProperty('--arrow',r.left+r.width/2-left+'px')}
    place();addEventListener('resize',place)
    const close=()=>{removeEventListener('resize',place);tip.remove()}
    tip.querySelector('button')!.addEventListener('click',close);button.addEventListener('click',close,{once:true})
    setTimeout(close,14000)
  }
  private put(id:string,value:string){
    let el=this.text.get(id);if(!el){el=$('#'+id,this.root);this.text.set(id,el)}
    if(el.textContent!==value)el.textContent=value
  }
  mode(){
    const sim=this.sim,ride=sim.mode==='ride'
    this.root.dataset.mode=sim.mode
    $('.console',this.root).classList.toggle('sliding',!ride&&!!this.slider)
    $('#mode-swap').setAttribute('aria-label',ride?tr('運転する','Drive'):tr('乗車に戻る','Ride'))
    $('#mode-swap').innerHTML=`<i class="to">${icon(ride?'Gauge':'Armchair',22)}</i>${icon(ride?'Armchair':'Gauge',17)}<span>${ride?tr('乗車中','Riding'):tr('手動運転','Driving')}</span><b>${ride?tr('運転する','Drive'):tr('乗車に戻る','Ride')}</b>${icon('ArrowRight',14)}`
    $('#driver').hidden=ride
    $('#ride-info').hidden=!ride
    if(ride)$('#leg-score').hidden=true
    $('#follow').hidden=!ride||sim.plan.train?.basis!=='live'
    this.prev=''
  }
  view(key:CameraType,car=0,sitting=false){
    this.root.dataset.walk=String(!sitting&&(key==='passenger'||key==='window'))
    this.root.dataset.sheet=key==='cab'?(drivingSide(this.sim.course.line.train)>0?'right':'left'):''
    all('[data-view]',this.root).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===key)))
    $('#in-car').hidden=key!=='passenger'&&key!=='window'
    this.put('car-id',tr((car+1)+' 号車','Car '+(car+1),(car+1)+'. vagon'))
    this.put('sit',sitting?tr('立つ','Stand'):tr('座る','Sit'))
    $<HTMLButtonElement>('[data-act=prev-car]').disabled=car<=0
    $<HTMLButtonElement>('[data-act=next-car]').disabled=car>=this.sim.course.line.train.count-1
  }
  toggle(){
    this.hidden=!this.hidden
    $('#heads-up').hidden=this.hidden
    $('#hud-return').hidden=!this.hidden
  }
  arrival(update:RecordUpdate){
    this.record=update
    if(this.sim.mode==='ride')return
    this.stamp=this.sim.elapsed
    this.showScore()
  }
  clearRecordNotice(){
    this.record=undefined
    if(!$('#leg-score').hidden)this.showScore()
  }
  private award(){
    const r=this.record
    if(!r)return ''
    const line=r.score||r.error
    if(!line&&!r.legScore&&!r.legError)return ''
    const scope=line?tr('自己ベスト','Personal best'):tr('区間ベスト','Section best')
    const points=line?r.score:r.legScore,accuracy=line?r.error:r.legError
    const metric=points&&accuracy?tr('得点・精度','score & accuracy'):points?tr('得点','score'):tr('精度','accuracy')
    return `<span class="new-best">${icon('Trophy',15)}<span>${scope}<span class="best-metric"> · ${metric}</span></span></span>`
  }
  private showScore(){
    const r=this.sim.results.at(-1)
    if(!r||r.automatic||this.sim.mode!=='drive')return
    const box=$('#leg-score')
    const label=escape(tr(r.name+'　停車','Stopped at '+stationName(this.sim.current.stop),stationName(this.sim.current.stop)+' durağında'))
    box.innerHTML=`<b>${label}</b><span>${r.corrected?tr('位置修正','Adjusted'):(r.error>=0?'+':'')+r.error.toFixed(2)+' m'}</span><strong>${r.score} ${tr('点',r.score===1?'pt':'pts','puan')}</strong>${this.award()}
      ${act('result',tr('一時停止して結果を共有','Pause to share result'),'Share','score-link')}`
    box.hidden=false
  }
  update(rate:number){
    const sim=this.sim
    if(this.hidden)return
    this.coach()
    const d=sim.remaining,v=sim.velocity,limit=sim.lineSpeed
    const stopped=sim.stopped
    const auto=sim.mode==='ride'
    const nearTerminus=sim.current.index===sim.final.index
    const current=sim.current.stop
    const target=nearTerminus?current:sim.target.stop
    const shown=stopped?current:target
    const when=nearTerminus?tr('終点','Last stop'):stopped?tr('停車中','At'):d<160?tr('まもなく','Arriving'):tr('次は','Next')
    this.put('when',when)
    this.put('next-name',stationName(shown))
    this.put('next-id',displayCode(shown.code))
    const pass=sim.passing,passing=$('#passing',this.root)
    passing.hidden=!pass
    if(pass)this.put('passing',tr('通過　','Passing · ')+stationName(pass.stop))
    this.put('meters',nearTerminus?tr('到着','Arrived'):stopped?tr('次は ','Next · ')+stationName(target):km(Math.abs(d)))
    const progress=(nearTerminus?100:sim.progress*100)+'%'
    if(this.rail.style.width!==progress)this.rail.style.width=progress
    this.put('kmh',String(Math.round(v)))
    this.put('limit',String(limit))
    // When the train drives itself, or brake assist steps in, show the step it is really applying.
    const notch=sim.applied
    this.put('notch',notchName(notch))
    this.put('brake-kind',notchKind(notch))
    this.arc.style.strokeDasharray=(Math.min(1,v/Math.max(80,limit))*100)+' 100'
    this.root.classList.toggle('overspeed',sim.overLimit&&sim.phase==='driving')
    const ctrl=notch<0?'brake':notch>0?'power':'coast'
    if(this.root.dataset.ctrl!==ctrl)this.root.dataset.ctrl=ctrl
    this.put('ideal',String(Math.round(sim.reference)))
    this.put('braking',tr('制動距離','Braking')+' '+Math.round(sim.brakingDistance)+' m')
    this.put('time-rate',rate+'×')
    this.put('watch',jst(this.clock+sim.elapsed*1000-(sim.course.line.code==='M1A'?21600000:sim.course.line.code==='L6'?28800000:0)))
    const state=$('#state-pill')
    const alight=$('#alight')
    const closed=!sim.canAlight
    if(alight.hidden!==closed)alight.hidden=closed
    const label=sim.phase==='driving'?
      (sim.autoBraking?tr('自動制動','Auto braking'):auto?(notch<0?tr('自動 · 制動中','Automatic · braking','Otomatik · fren yapıyor'):notch>0?tr('自動 · 力行中','Automatic · powering','Otomatik · hızlanıyor'):tr('自動運転','Automatic')):tr('手動運転','Manual')):tr(...labels[sim.phase])
    const side=sim.phase==='open'||sim.phase==='opening'?(sim.current.side>0?tr('右側 ',' · right'):tr('左側 ',' · left')):''
    const status=isEnglish()?label+side:side+label
    if($('span',state).textContent!==status)$('span',state).textContent=status
    state.classList.toggle('alarm',sim.phase==='missed'||sim.overLimit&&sim.phase==='driving')
    const ideal=Math.round(sim.reference)
    const brake=sim.phase==='driving'&&v>ideal+2&&!sim.driverAssist
    // Time to brake for the stop: the braking distance plus a couple of seconds' travel reaches the marker.
    // The stop comes first: when it is time to brake for the platform, that prompt outranks the speed limit.
    const slow=sim.phase==='driving'&&sim.overLimit
    // Aim for a comfortable half-service stop, so the prompt comes with room to spare.
    const full=sim.course.line.brake/3.6,need=sim.speed*sim.speed/(2*Math.max(d,1)),now=full*Math.max(0,-sim.notch)/8
    const stop=sim.phase==='driving'&&d>20&&sim.notch>=0&&sim.speed*sim.speed/(2*full*.55)+sim.speed*2.5>=d
    // Once braking, say whether the present step will stop short, long or about right.
    const braking=sim.phase==='driving'&&d>12&&sim.notch<0&&sim.notch>-9&&sim.speed>1
    // With the stopping line on the track the words follow the same forecast. Ease the brake only
    // once one step less would stop short of the marker too, or the two prompts would alternate.
    const line=braking&&prefs.stopGuide
    const past=(at:number|null,room:number)=>at===null||at>sim.target.d+room
    const more=line?past(sim.forecast(),Math.max(arrivalWindow,d*.06)):braking&&now<need*.92
    const less=line?!more&&!past(sim.forecast(sim.notch+1),0):braking&&now>need*1.6&&d>40
    const correction=sim.phase==='missed'||(sim.phase==='driving'&&sim.speed<.025&&Math.abs(d)<20)
    // The first departure gets a few more words than the ones after it.
    const first=!auto&&sim.phase==='driving'&&!sim.results.length
    const coast=first&&sim.notch>0&&v>=ideal-4&&!stop&&!sim.autoBraking
    const held=sim.notch===emergency&&sim.canSetNotch
    const creep=first&&v<.2&&d>=20&&sim.notch<=0&&!held
    const cue=auto?'':sim.phase==='missed'?tr('停止位置を修正してください','Adjust your stopping position'):
      sim.phase==='open'?tr('ドアを閉めて発車準備','Close the doors to depart'):
      held?(v<.2?tr('非常ブレーキを解除','Release emergency brake'):tr('非常制動中','Emergency braking')):
      sim.phase==='closing'?tr('閉扉中 · 再開扉できます','Closing · press to reopen'):sim.phase==='closed'?tr('力行で発車','Apply power to depart'):
      sim.phase==='stopped'?tr('ドアを開けましょう','Open the doors'):
      sim.phase==='driving'&&sim.speed<.035&&d<20?tr('停止位置まで '+d.toFixed(1)+' m',Math.abs(d).toFixed(1)+(d<0?' m past the stop marker':' m to the stop marker'),Math.abs(d).toFixed(1)+(d<0?' m durma işaretini geçti':' m durma işaretine')):
      stop&&!auto?tr('ブレーキ　駅まで '+Math.round(d)+' m','Brake now · '+Math.round(d)+' m to the stop','Fren yap · durağa '+Math.round(d)+' m'):
      slow&&!auto?tr('速度超過　制限 '+limit+' km/h','Slow down · limit '+limit+' km/h','Hızı düşür · sınır '+limit+' km/sa'):
      more&&!auto?tr('ブレーキを強く　駅まで '+Math.round(d)+' m','Brake harder · '+Math.round(d)+' m to the stop','Freni artır · durağa '+Math.round(d)+' m'):
      less&&!auto?tr('ブレーキを緩める　駅まで '+Math.round(d)+' m','Ease the brake · '+Math.round(d)+' m to the stop','Freni azalt · durağa '+Math.round(d)+' m'):
      braking&&!auto?tr('このまま停止　駅まで '+Math.round(d)+' m','Braking is right · '+Math.round(d)+' m to the stop','Fren iyi · durağa '+Math.round(d)+' m'):
      brake?tr('ブレーキ　目安 '+ideal+' km/h','Brake to '+ideal+' km/h',ideal+' km/sa hıza fren yap'):
      coast?tr('目安速度です。惰行へ','Near target speed · Coast'):
      creep?tr('力行で再発車','Apply power to move'):''
    const keys=driveKeys[prefs.powerKey],space=local('Space','Boşluk')
    const kbd=correction||sim.phase==='open'||sim.phase==='stopped'||sim.phase==='closing'?space:
      held?(v<.2?'N':''):sim.phase==='closed'||creep||less?keys.power.label[0]:brake||slow||stop||more?keys.brake.label[0]:coast?'N':''
    const hint=$('#hint')
    hint.hidden=!cue
    if(cue&&hint.dataset.cue!==cue+kbd){
      hint.innerHTML=escape(cue)+(kbd?'<kbd>'+kbd+'</kbd>':'')
      hint.dataset.cue=cue+kbd
    }
    if(auto){
      const wait=Math.ceil(Math.max(0,sim.dwell)+4.5)
      const info=sim.phase==='open'&&!sim.following?tr('発車まで '+wait+' 秒','Departs in '+wait+' s',wait+' sn sonra kalkar'):tr('停車駅を確認','View stops')
      if(sim.plan.train?.basis==='live'){
        const follow=$('#follow')
        follow.setAttribute('aria-pressed',String(sim.followEnabled))
        follow.classList.toggle('following',sim.following)
        follow.textContent=sim.following?tr('● 実位置を参照中　'+sim.referenceAge+' 秒前','● Live position · '+sim.referenceAge+' s ago','● Canlı konum · '+sim.referenceAge+' sn önce'):
          sim.followEnabled?tr('位置参照 待機中','Awaiting live position'):tr('位置参照 オフ','Live position off')
      }
      const el=$('#ride-info')
      if(el.dataset.cue!==info){
        el.dataset.cue=info
        el.innerHTML=icon('Route',15)+'<span>'+info+'</span>'+icon('ChevronRight',14)
      }
    }else{
      this.updateLever(sim.notch)
      const available=sim.canSetNotch
      const key=sim.phase+correction+sim.driverAssist+available
      if(key!==this.prev){
        this.prev=key
        const button=$<HTMLButtonElement>('#door')
        button.disabled=!correction&&!['open','closing','closed','stopped'].includes(sim.phase)
        // With the doors shut again the next move is to drive off: reopening stays possible but is not the prompt.
        button.classList.toggle('idle',!correction&&sim.phase==='closed')
        const label=correction?tr('停止位置を修正','Adjust stop'):sim.phase==='open'?tr('ドアを閉める','Close doors'):sim.phase==='driving'?tr('ドア閉鎖中','Doors locked'):
          sim.phase==='closing'?tr('再開扉','Reopen doors'):sim.phase==='opening'?tr('開扉中','Opening doors'):tr('ドアを開ける','Open doors')
        button.title=button.disabled?label:label+tr('（Space）',' (Space)')
        button.setAttribute('aria-label',label)
        if(correction)button.innerHTML=icon('RotateCcw',16)+'<span>'+label+'</span>'
        else{
          // The sign stays in the button from one phase to the next, so its leaves can be seen sliding.
          if(!button.querySelector('.door-ico'))button.innerHTML=doorIcon(16)+'<span></span>'
          button.querySelector('.door-ico')!.classList.toggle('open',sim.phase==='open'||sim.phase==='opening')
          button.querySelector('span')!.textContent=label
        }
        all<HTMLButtonElement>('.keys-drive button,[data-act=emergency],[data-act=neutral]',this.root).forEach(b=>b.disabled=!available)
        if(this.slider){
          this.slider.setAttribute('aria-disabled',String(!available))
          this.slider.tabIndex=available?0:-1
        }
        $('#assist').setAttribute('aria-pressed',String(sim.driverAssist))
      }
    }
    if(sim.elapsed-this.stamp>5)$('#leg-score').hidden=true
  }
  route(){
    const sim=this.sim,l=sim.course.line,train=sim.plan.train
    const dest=stationName(sim.final.stop)
    const source=train?tr(train.number+' から開始（'+basis(train)+'）','Started on train '+train.number+' ('+basis(train)+')',train.number+' numaralı trenle başladı ('+basis(train)+')'):tr('フリー走行','Free play')
    const container=$('#route-layer')
    container.hidden=false
    container.innerHTML=`<article class="glass route-board">
      <header>${badge(l,l.code)}<b>${escape(lineName(l.code))}${escape(tr('　'+dest+'行',' to '+dest,' → '+dest))}</b>${act('route-close',tr('閉じる','Close'),'X')}</header>
      <p>${escape(serviceType(sim.service))} · ${escape(modelName(l))}${tr(' ・ ',' · ')}${l.train.count}${tr('両　 ',' cars · ')}${escape(source)}</p>
      ${verticalProfile(sim)}
      <div class="call-list">${sim.course.stations.slice(sim.calls[0].index,sim.final.index+1).map(s=>{
        if(!sim.calls.includes(s))return `<div class="call skip${s.d<sim.position?' past':''}"><span><i></i></span><small>${displayCode(s.stop.code)}</small><b>${escape(stationName(s.stop))}</b><em>${s.d<sim.position?tr('通過済','Passed'):tr('通過','Pass')}</em></div>`
        const state=s.index<sim.current.index?'past':s.index===sim.current.index?'now':s.index===sim.target.index?'next':''
        const depth=s.platformDepth
        const meters=depth==null?'':Math.abs(depth).toFixed(1)+' m'
        const height=depth==null?'':tr((depth>0?'地下':'地上')+meters,depth===0?'Ground level':meters+(depth>0?' deep':' above ground'),depth===0?'Zemin seviyesi':meters+(depth>0?' derinde':' yerden yüksekte'))
        return `<div class="call ${state}"><span><i></i></span><small>${displayCode(s.stop.code)}</small><b>${escape(stationName(s.stop))}</b>
          <em>${state==='now'?sim.stopped?tr('停車中','Stopped'):tr('出発済','Departed'):state==='next'?tr('次の停車駅','Next stop'):height||(Math.abs(s.stop.d-sim.calls[0].stop.d)/1000).toFixed(1)+' km'}</em></div>`
      }).join('')}</div>
      <div class="route-footer"><span>${Math.round(sim.distanceTravelled).toLocaleString(tr('ja-JP','en-US'))} m ${tr('走行','traveled')}</span><button data-act="route-close">${tr('走行に戻る','Back to trip')} ${icon('ArrowRight',16)}</button></div>

    </article>`
    const focus=$('.call:not(.past):not(.now)',container)??$('.call.now',container)
    const scrolling=$('.call-list',container)
    if(focus)scrolling.scrollTop=focus.getBoundingClientRect().top-scrolling.getBoundingClientRect().top-scrolling.clientHeight*.4
  }
  pause(end=false){
    const s=this.sim,line=s.course.line
    const layer=$('#pause-layer')
    const dest=stationName(s.final.stop)
    const summary=`${lineName(line.code)} · ${serviceType(s.service)} · ${stationName(s.calls[0].stop)} → ${dest}`
    layer.hidden=false
    const {stops:manual,average,last}=manualStops(s.mode,s.results)
    layer.innerHTML=`<article class="glass menu-board"><section>
       <div class="pause-title">${badge(line,line.code)}<div><h2>${end?escape(tr(dest+' に到着','Arrived at '+dest,dest+' durağına varıldı')):tr('一時停止','Paused')}</h2><small>${escape(summary)}</small></div>
         ${end?act('terminal-walk',tr('車内を歩く（2）','Walk in the car (2)'),'PersonStanding'):''}</div>
       <div class="resume-stats"><div><b>${(s.distanceTravelled/1000).toFixed(2)}</b> km<span>${tr('走行距離','Distance')}</span></div>
         <div><b>${Math.floor(s.elapsed/60)}:${String(Math.floor(s.elapsed%60)).padStart(2,'0')}</b><span>${tr('経過時間','Elapsed time')}</span></div>
         <div><b>${manual.length?average:s.results.length}</b> ${manual.length?tr('点',average===1?'pt':'pts','puan'):tr('駅','')}<span>${manual.length?tr('平均停車スコア','Avg. stop score'):tr('停車回数','Stops made')}</span></div></div>
       ${last?this.award():''}
       ${resultLinks(last)}
       </section><section>
       ${end&&s.plan.last!==undefined?`<p class="trial-note">${tr('無料の乗車は3駅までです。プレミアムで全線を走れます。','Free rides run three stops. Premium opens the whole line.','Ücretsiz sürüş üç durak sürer. Premium ile hattın tamamını kullan.')}</p><button class="btn premium" data-do="premium">${icon('Sparkles',18)}${tr('プレミアムを見る','See Premium','Premium\'u gör')}</button>`:''}
       ${end?`<button class="btn ${s.plan.last!==undefined?'light':'amber'}" data-act="turn">${icon('ArrowUpDown',18)}${tr('反対方面へ折り返す','Start the return trip')}</button>`:`<button class="btn amber" data-act="resume">${icon('Play',18)}${tr('走行を再開','Resume trip')}</button>`}
       <div class="restart-actions"><button class="btn light" data-act="restart">${icon('RotateCcw',17)}${tr('最初からやり直す','Restart trip')}</button>
       ${end?`<button class="btn light" data-act="alight">${icon('DoorOpen',17)}${tr('降りる','Get off')}</button>`:''}</div>
       <button class="btn light" data-act="exit">${icon('MapIcon',17)}${tr('路線マップに戻る','Back to network map')}</button>
       <div class="menu-tools"><button data-do="records">${icon('Trophy',17)}${tr('走行記録','My trips')}</button>
         ${act('help',tr('操作方法','How to play'),'CircleHelp')}${act('settings',tr('設定','Settings'),'Settings')}${act('sound',tr('音声切替','Toggle sound'),prefs.muted?'VolumeOff':'Volume2')}${fullscreenButton(true)}</div>
    </section></article>`
  }
}
