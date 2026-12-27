import {istanbul} from './region.ts'
import '@fontsource-variable/inter'
import '@fontsource-variable/noto-sans-jp'
import '@fontsource/barlow-condensed/600.css'
import './style.css'
import './language.css'
import './mobile.css'
import {lines,loadNetwork,mainCode,home,jst,optionsAt,terminal,routeName,destName,destIndex,progressAt,type Feed,type Journey,type Vehicle,type Dir,type Line} from './lines.ts'
import {RailMap,type Pick} from './map.ts'
import {icon,$,all,action,badge,jstatus,prefs,savePrefs,toast,showError,escape,basis,rowText,volumeIcon,clockText,operatorLabel,type Preferences} from './ui.ts'
import {displayCode,displayLine} from './identity.ts'
import {premiumDialog,search,stationDialog,modal,lineList,trainDialog,settings,serviceDialog,directions,help,credits} from './dialogs.ts'
import {shell,renderChrome} from './shell.ts'
import {showLoader,updateLoader,loaderComplete,hideLoader} from './loader.ts'
import {playMusic,stopMusic} from './announce.ts'
import {countRide,offerRating,ratingNative} from './rating.ts'
import {armReminders,enableReminders,disableReminders,shouldOfferReminders,reminderOffer} from './reminders.ts'
import {lineLocked,fairJourney,refreshPremium,onPremiumChange,buyPremium,restorePremium,premiumPrice,isPremium,gated,type Outcome} from './premium.ts'

// A double tap on a control must not start a text selection (the iOS magnifier).
for(const type of ['selectstart','dblclick'] as const)document.addEventListener(type,event=>{
  if(!(event.target instanceof HTMLInputElement||event.target instanceof HTMLTextAreaElement))event.preventDefault()
})
import {showSplash} from './splash.ts'
import {tr,local,isEnglish,applyDocumentLanguage,setLanguage,stationName,lineName,operatorName,place,modelName,type Language} from './i18n.ts'
import type {Mode} from './simulation.ts'
import type {Game} from './game.ts'

const app=$('#app')
document.documentElement.classList.toggle('no-fullscreen',!document.fullscreenEnabled)
const delay=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()))
async function init(){
  const splash=showSplash()
  const ist=istanbul?await import('./istanbul.ts'):null
  const cover='./art/m1a.jpg?v=541d'
  applyDocumentLanguage()
  const hero=document.createElement('link')
  hero.rel='preload';hero.as='image';hero.href=ist?cover:'./art/photo/G.webp'
  document.head.appendChild(hero)
  const net=ist?await ist.istanbulNetwork():await loadNetwork()
  const codes=ist?Object.keys(net):lines
  const availability=(line:Line)=>ist?'<span class="status normal"><i></i>'+local('Playable')+'</span>':jstatus(feed?.lines[line.code])
  app.innerHTML=shell
  renderChrome()
  let journey=ist?ist.istanbulStart(new URLSearchParams(location.search)):home(net.G)
  let active:Game|undefined
  let feed:Feed|undefined
  let vehicles:Vehicle[]=[]
  let refreshTimer=0,loading=false,request=0,lastRequest=0
  const dlg=$<HTMLDialogElement>('#modal')
  const map=new RailMap($('#geography'),net,journey)
  new ResizeObserver(()=>{
    const list=$('.line-buttons')
    if(!list||list.scrollWidth<=list.clientWidth)return
    const current=$('[aria-pressed=true]',list)
    const x=current.offsetLeft-list.offsetLeft
    if(x<list.scrollLeft||x+current.offsetWidth>list.scrollLeft+list.clientWidth){
      list.scrollLeft=x-(list.clientWidth-current.offsetWidth)/2
    }
  }).observe($('#railbar'))
  const close=()=>{if(dlg.open)dlg.close();$('#layers').hidden=true}
  const status=()=>serviceDialog(net,feed)
  function tools(){
    all('.sound').forEach(el=>{
      el.innerHTML=volumeIcon(prefs.muted||!prefs.volume)
      el.setAttribute('aria-pressed',String(!prefs.muted&&!!prefs.volume))
      el.title=prefs.muted?tr('音をオン（M）','Unmute (M)'):tr('音をオフ（M）','Mute (M)')
      el.setAttribute('aria-label',el.title)
    })
    all('.full').forEach(el=>el.innerHTML=icon(document.fullscreenElement?'Minimize':'Fullscreen',19))
  }
  function changeLanguage(code:Language){
    setLanguage(code)
    close()
    $('#toast').hidden=true
    renderChrome(!!active?.onMap)
    renderCard()
    layers()
    map.refreshLanguage()
    active?.refreshLanguage()
    clock();sync();tools()
    const control=$('[data-lang="'+code+'"]')
    control.focus({preventScroll:true})
    document.fonts.ready.then(()=>map.invalidate())
  }
  function clock(){
    const now=jst(Date.now()-(ist?21600000:0))
    $('#jst').innerHTML=clockText(now)
  }
  function sync(){
    const live=feed?.trains.length??0
    const online=$('#online')
    const freshData=!!feed&&Date.now()-feed.now<90000
    const connected=freshData&&Object.values(feed!.feeds).some(x=>x.state==='ok')
    const hasPositions=feed?.feeds.toeiTrains?.state==='ok'
    online.className=connected?'live':''
    $('span',online).textContent=ist?local('Simulated'):connected?hasPositions?'LIVE':tr('運行情報','Status'):(import.meta.env.VITE_PAGES==='1'?tr('推定','Estimated'):tr('オフライン','Offline'))
    online.setAttribute('aria-label',tr('運行状況','Service status')+' · '+$('span',online).textContent)
    online.title=connected?tr(
      `${displayLine('A').operator}の実位置 ${live}本 ・ 推定 ${feed!.estimates.length}本　最終照会 ${jst(feed!.now)}`,
      `${displayLine('A').operatorEn} · ${live} tracked · ${feed!.estimates.length} estimated · Updated ${jst(feed!.now)} JST`
    ):tr('リアルタイム情報なし','Live data unavailable')
    $('#live-count').textContent=vehicles.length?String(vehicles.length):''
    $('#number-live').textContent=live+tr(' 本','')
    $('#number-model').textContent=(feed?.estimates.length??0)+tr(' 本','')
    $('#service-alert').hidden=!feed||!Object.values(feed.lines).some(s=>s.status==='disrupted')
    if($('#line-status'))$('#line-status').innerHTML=availability(journey.line)
    if(dlg.open&&dlg.dataset.kind==='status'){
      const y=$('#dialog-content').scrollTop
      status();$('#dialog-content').scrollTop=y
    }
    if(dlg.open&&dlg.dataset.kind==='trains'){
      const filter=$<HTMLSelectElement>('#train-filter')
      const focused=document.activeElement
      if(focused!==filter){
        const id=(focused as HTMLElement|null)?.dataset.vehicle
        const y=$('#dialog-content').scrollTop
        trainDialog(net,journey,vehicles,filter.value)
        $('#dialog-content').scrollTop=y
        if(id)all('[data-vehicle]').find(b=>b.dataset.vehicle===id)?.focus({preventScroll:true})
      }
    }
  }
  async function poll(){
    if(loading)return
    loading=true;lastRequest=Date.now();clearTimeout(refreshTimer)
    try{
      let data:Feed
      if(ist)data=ist.istanbulFeed()
      else if(import.meta.env.VITE_PAGES==='1'){
        data=(await import('./estimates.ts')).estimatedFeed()
      }else{
        const res=await fetch('/api/live',{cache:'no-store',signal:AbortSignal.timeout(11500)})
        if(!res.ok)throw new Error('No live service')
        data=await res.json()
      }
      if(!data.lines||!Array.isArray(data.trains)||!Array.isArray(data.estimates))throw new Error('Unexpected data')
      feed=data
      vehicles=[...feed.trains,...feed.estimates]
      map.setFeed(vehicles,feed.now)
      if(journey.train){
        const updated=vehicles.find(t=>t.id===journey.train?.id)
        if(updated&&updated.from!==updated.destinationIndex)select({line:journey.line,start:updated.from,dir:updated.dir,train:updated},'none',false)
        else if(!active){
          const line=journey.line,start=updated?.from??journey.start
          select({line,start,dir:start===line.stops.length-1?-1:start===0?1:journey.dir},'none',false)
          toast(tr('選択列車の追跡が終了したため、駅からの出発に切り替えました','Train tracking ended. You can start a new trip from this station.'))
        }
      }
    }catch{
      if(!feed||Date.now()-feed.now>65000){
        feed=undefined;vehicles=[];map.setFeed([],0)
        if(journey.train)select({line:journey.line,start:journey.start,dir:journey.dir},'none',false)
      }
    }finally{
      sync();loading=false
      refreshTimer=window.setTimeout(poll,document.hidden?45000:15000)
    }
  }

  function renderCard(){
    const scroller=$('.line-buttons')
    const old=Number(scroller?.scrollLeft||0)
    const previous=scroller?.querySelector<HTMLElement>('[aria-pressed=true]')?.dataset.line
    const {line,start,train}=journey
    const code=mainCode(line.code),end=destIndex(journey)
    const label=displayLine(line.code)
    const origin=line.stops[start],destination=line.stops[end]
    const model=modelName(line)
    const track=train?rowText(train,line):stationName(origin)
    const rawDest=train?.destination||destName(journey)
    const short=place(rawDest)
    const through=rawDest!==destination.name
    document.documentElement.style.setProperty('--route',line.color)
    const img=ist?cover:'./art/photo/'+line.code+'.webp'
    const title=lineName(line.code)
    const vehicleText=train?`<button data-do="trains" class="journey-source">${icon('Radio',15)}<b>${escape(train.number)}</b> <span>${basis(train)}${train.basis==='live'?'　'+jst(train.updatedAt):''}</span>${icon('ChevronRight',14)}</button>`:''
    $('#card').innerHTML=`<div class="card-heading">
        <button data-do="lines" id="choose-line">${badge(line,line.code)}
          <span class="line-name"><span class="operator-name">${operatorLabel(line.code)}</span><strong>${title}</strong><small lang="${tr('en','ja')}">${tr(label.en,label.name)}</small></span>${icon('ChevronDown',16)}</button>
        <button data-do="status" id="line-status">${availability(line)}</button>
        ${action('collapse','X',tr('車両パネルを閉じる','Collapse train panel'),17,'hide-card')}
      </div>
      <div class="art">
        <img class="train-photo" src="${img}" alt="${operatorName(line.code)} ${model}${tr(' 車両イメージ',' train')}" fetchpriority="high">
        <div class="art-label"><strong>${model}</strong><span>${line.train.count}${tr('両編成',' cars')}</span></div>
        <button class="switch-model" data-do="trains" title="${tr('運行中の列車を選択','Pick a train on this line')}">${icon('TrainFront',15)}${tr('列車選択','Pick train')}${icon('ChevronRight',13)}</button>
      </div>
      <div class="choices">
        ${vehicleText}
        <div class="journey">
          <div class="dots"><i></i><i></i></div>
          <button data-do="stations" class="choose" aria-label="${tr('出発駅','From')} ${stationName(origin)}" title="${escape(track)}">
            <span>${train?tr('現在地','At'):tr('出発駅','From')}</span>
            <strong class="${track.length>(isEnglish()?13:7)?'long':''}">${escape(track)}</strong>
            ${train?'':'<small>'+displayCode(origin.code)+'</small>'}${icon('ChevronDown',15)}
          </button>
          <button data-do="directions" class="choose" aria-label="${tr('行き先','To')} ${escape(short)}" title="${escape(short)}">
            <span>${tr('行き先','To')}</span><strong class="${short.length>(isEnglish()?13:6)?'long':''}">${escape(short)}${tr('<em> 行</em>','')}</strong>
            ${!through?'<small>'+displayCode(destination.code)+'</small>':''}${icon('ChevronDown',15)}
          </button>
          ${action('reverse','ArrowUpDown',tr('反対方面に切り替え','Reverse direction'),17)}
        </div>
        ${train&&through?'<span class="boundary">'+tr('シミュレーションは '+destination.name+' まで','Playable as far as '+stationName(destination),stationName(destination)+' durağına kadar oynanabilir')+'</span>':''}
        <div class="actions">
          <button class="btn light" data-do="ride">${icon('Armchair',19)}${tr('乗車する','Ride')}</button>
          <button class="btn amber" data-do="drive">${icon('Gauge',20,2.1)}${tr('運転する','Drive')}</button>
        </div>
      </div>`
    $('#selected-marker button').innerHTML=`<span class="mark-label">${train?icon('TrainFront',16):'<span>'+displayCode(origin.code)+'</span>'}<b>${train?escape(train.number):stationName(origin)}</b></span>`
    $('#selected-marker button').dataset.do=train?'trains':'stations'
    $('#railbar').innerHTML=`<button class="line-menu" data-do="lines">${icon('List',17)}<span>${tr('路線','Lines')}</span></button><div class="line-buttons">${codes.map(k=>
      `<button data-line="${k}" title="${routeName(net[k])}" aria-label="${routeName(net[k])}" aria-pressed="${code===k}" class="${k==='A'?'toei':''}${lineLocked(k)?' locked':''}" style="--line:${net[k].color}">${badge(net[k],k)}${lineLocked(k)?icon('Lock',11,2.4):''}</button>`).join('')}</div>`
    $('#expand').innerHTML=badge(line)+title+icon('ChevronRight',16)
    const list=$('.line-buttons')
    if(list.scrollWidth>list.clientWidth){
      if(code===previous)list.scrollLeft=old
      else{
        const current=$('[aria-pressed=true]',list)
        list.scrollLeft=current.offsetLeft-list.offsetLeft-list.clientWidth/2+current.offsetWidth/2
      }
    }
  }
  function select(plan:Journey,fly:'none'|'center'|'fit'|'reveal'='none',reopen=true){
    if(reopen)close()
    journey=plan
    if(reopen){
      $('#card').hidden=false;$('#expand').hidden=true
      $('#geography').classList.remove('reduced')
    }
    renderCard();map.setJourney(plan,fly)
  }
  function chooseStation(line:Line,start:number,fly:'none'|'center'|'reveal'='reveal'){
    if(line.mapOnly){
      close();map.inspect(line,start);toast(line.code+' · '+line.stops[start].name+' · '+local('Map only'))
      return
    }
    const dir=start===line.stops.length-1?-1:start===0?1:journey.line===line?journey.dir:1
    select({line,start,dir},fly)
  }
  function chooseTrain(t:Vehicle){
    const line=net[t.line]
    if((t.destinationIndex-t.from)*t.dir<=0){
      chooseStation(line,t.from,'center')
      toast(tr('この列車は終着です。この駅から新しく出発できます。','This train has reached its last stop. Start a new trip from here.'));return
    }
    select({line,start:t.from,dir:t.dir,train:t},'center')
  }
  function clickStation(p:Pick){
    const name=p.line.stops[p.index].name
    if(ist&&p.line===net.M1A){chooseStation(p.line,p.index);return}
    const choices=optionsAt(net,name)
    if(choices.length===1||map.solo){chooseStation(p.line,p.index);return}
    modal(tr(name+'駅',place(name)+' Station'),`<h3>${tr('乗車する路線','Choose a line')}</h3>${choices.map(({line,index,st})=>
      `<button class="list-row" data-stop="${line.code},${index}">${badge(line,st.code,'num')}
      <span class="value"><strong>${routeName(line)}</strong><small>${line.code==='E'&&name==='都庁前'?index===0?tr('新宿西口方面','Toward Shinjuku-nishiguchi'):tr('新宿・光が丘方面','Toward Shinjuku and Hikarigaoka'):tr(displayLine(line.code).en,displayLine(line.code).operatorEn)}</small></span>${icon('ChevronRight',17)}</button>`).join('')}`,'transfer')
  }
  map.onPick=p=>p.train?chooseTrain(p.train):clickStation(p)
  map.onStation=clickStation
  map.onBlank=()=>{$('#layers').hidden=true}
  function layers(){
    const layer=$('#layers')
    layer.innerHTML=`<h3>${tr('地図の表示','Map layers')}</h3>${([['solo',tr('選択路線のみ','Selected line only'),map.solo],['city',tr('市街地','City map'),map.cityVisible],['labels',tr('駅名','Station names'),map.labels]] as const).map(([k,name,state])=>
     `<button class="check" data-toggle="${k}" role="switch" aria-checked="${state}"><span>${name}</span><i></i></button>`).join('')}
     <h3>${tr('列車の表示','Trains')}</h3><div class="pills">${[['all',tr('すべて','All')],['live',tr('実データ','Live')],['off',tr('なし','Off')]].map(([k,l])=>`<button data-show="${k}" aria-pressed="${map.trains===k}">${l}</button>`).join('')}</div>
     <button data-do="line-fit" class="link-row">${icon('Route',16)}${tr('路線全体を表示','Show whole line')}</button>`
    $('#map-key').hidden=map.trains==='off'
    $('#map-key span:last-child').hidden=map.trains==='live'
  }
  function sound(){
    prefs.muted=!prefs.muted
    if(!prefs.muted&&!prefs.volume)prefs.volume=.5
    savePrefs();tools();active?.applySettings()
    if(!active)toast(prefs.muted?tr('走行音をオフにしました','Sound off'):tr('乗車・運転時の走行音をオンにしました','Train sounds on'),1700)
  }
  function full(){
    (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>toast(tr('このブラウザでは全画面にできません','Full screen is unavailable in this browser.')))
  }
  async function reminders(on:boolean){
    const text=reminderOffer(),granted=on?await enableReminders():(await disableReminders(),false)
    all('[data-pref="reminders"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.val===String(granted))))
    // A toast would sit behind the open dialog, so the answer goes under the switch when Settings is showing.
    const note=document.querySelector('#reminder-note')
    if(on&&note)note.textContent=granted?text.on:text.denied
    else if(on)toast(granted?text.on:text.denied)
  }
  function offerReminders(){
    if(!shouldOfferReminders())return false
    const text=reminderOffer()
    modal(text.title,`<p class="note">${text.body}</p><div class="offer-actions"><button class="btn amber" data-do="remind-yes">${text.yes}</button><button class="btn light" data-do="dismiss">${text.no}</button></div>`,'reminders')
    return true
  }
  function preference(k:keyof Preferences,v:string){
    if(k==='reminders'){void reminders(v==='true');return}
    Object.assign(prefs,{[k]:v==='true'?true:v==='false'?false:v})
    all('[data-pref="'+k+'"]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.val===v)))
    savePrefs();tools();active?.applySettings()
  }
  let price:string|undefined
  function premium(reason:'line'|'menu'){
    const native=!!(window as Window&{Capacitor?:{isNativePlatform?:()=>boolean}}).Capacitor?.isNativePlatform?.()
    premiumDialog(reason,gated&&isPremium(),price,native)
    // The store answers with the local price a moment later; show it when it lands.
    if(native&&!price)void premiumPrice().then(text=>{if(text&&$<HTMLDialogElement>('#modal').dataset.kind==='premium'){price=text;premiumDialog(reason,gated&&isPremium(),price,true)}})
  }
  async function purchase(run:()=>Promise<Outcome>){
    const result=await run()
    if(result==='owned'){premiumDialog('menu',true);toast(tr('プレミアムが有効になりました','Premium is active','Premium etkinleşti'))}
    else if(result==='unavailable')toast(tr('ストアに接続できませんでした','The store could not be reached','Mağazaya ulaşılamadı'))
  }
  onPremiumChange(()=>renderCard())
  void refreshPremium()
  void armReminders()
  function back(){
    const played=!!active
    request++;hideLoader(true);stopMusic(.3)
    active?.dispose();active=undefined
    $('#game').hidden=true;$('#hub').hidden=false
    map.player=undefined;$('#continue').hidden=true
    map.setVisible(true);close();tools()
    // The first ride is over: the one moment we offer shift reminders.
    // After a few rides, and then weekly, the store's own star sheet; never on top of the reminder offer.
    if(played){countRide();if(!offerReminders())void offerRating().then(asked=>{if(asked&&!ratingNative)toast('Store rating sheet requested')})}
  }
  function chart(line:Line,d:number,dir:Dir){
    $('#game').hidden=true;$('#hub').hidden=false;$('#continue').hidden=false
    map.setVisible(true);map.showPlayer(line,d,dir)
    tools();offerReminders()
  }
  function continueGame(){
    if(!active?.onMap||!map.player)return
    close()
    $('#continue').hidden=true;map.player=undefined
    map.setVisible(false);$('#game').hidden=false;$('#hub').hidden=true
    active.fromMap()
  }
  async function play(mode:Mode,plan=journey){
    if(plan.line.mapOnly)return
    if(lineLocked(plan.line.code)){premium('line');return}
    plan=fairJourney(plan)
    close()
    if(plan===journey&&plan.train&&feed){
      plan={...plan,train:{...plan.train,progress:progressAt(plan.train,(Date.now()-feed.now)/1000)}}
    }
    const token=++request
    $('#continue').hidden=true;map.player=undefined
    showLoader(plan,ist?cover:'./art/photo/'+plan.line.code+'.webp')
    // Train sound is the point of a ride: play it even when the phone's ringer is silenced.
    const session=(navigator as Navigator&{audioSession?:{type:string}}).audioSession
    if(session)session.type='playback'
    const audio=active?.audioContext??(!window.AudioContext?undefined:new AudioContext({latencyHint:'interactive'}))
    void audio?.resume().catch(()=>{})
    playMusic(audio,prefs.muted?0:prefs.volume)
    active?.dispose(true);active=undefined
    try{
      await delay()
      const {Game}=await import('./game.ts')
      if(token!==request){void audio?.close();return}
      const game=new Game(net,plan,mode,audio,{
        back,chart,restart:(m,p)=>void play(m,p),
        settings:()=>{settings();tools()},help,
        message:updateLoader,
        full,sound,vehicles:()=>({vehicles,now:feed?.now??0})
      })
      active=game
      map.setVisible(false)
      $('#hub').hidden=true;$('#game').hidden=false
      await game.open()
      if(token!==request)return
      await loaderComplete()
      if(token!==request)return
      hideLoader();tools();stopMusic()
      game.begin()
    }catch(e){
      if(token!==request)return
      if(!active)void audio?.close()
      back();showError(e)
    }
  }
  function cities(open=$('#cities').hidden){
    $('#cities').hidden=!open
    $('.brand').setAttribute('aria-expanded',String(open))
  }
  function execute(k:string){
    const {line,start,dir}=journey
    switch(k){
      case 'dismiss':close();break
      case 'remind-yes':close();void reminders(true);break
      case 'cities':cities();break
      case 'continue':continueGame();break
      case 'map-home':map.solo=false;map.home();break
      case 'collapse':$('#card').hidden=true;$('#expand').hidden=false;$('#geography').classList.add('reduced');break
      case 'expand':$('#card').hidden=false;$('#expand').hidden=true;$('#geography').classList.remove('reduced');break
      case 'search':search(net,journey);break
      case 'lines':modal(tr('路線を選択','Choose a line'),lineList(net,branchesSorted(),line.code),'lines');break
      case 'stations':stationDialog(net,journey);break
      case 'directions':directions(journey);break
      case 'reverse':{
        const flip=dir===1?-1:1
        const atEnd=terminal(line,flip)===start
        select({line,start:atEnd?destIndex(journey):start,dir:flip},'reveal');break
      }
      case 'trains':trainDialog(net,journey,vehicles);break
      case 'status':status();break
      case 'refresh':void poll();break
      case 'layers':layers();$('#layers').hidden=!$('#layers').hidden;break
      case 'locate':map.locate();break
      case 'fit':map.fit();break
      case 'line-fit':map.fit(line);close();break
      case 'in':map.zoom(1.5);break
      case 'out':map.zoom(1/1.5);break
      case 'settings':settings();tools();break
      case 'help':help();break
      case 'credits':credits();break
      case 'sound':sound();break
      case 'full':full();break
      case 'ride':case 'drive':void play(k);break
      case 'premium':premium('menu');break
      case 'buy':void purchase(buyPremium);break
      case 'restore':void purchase(restorePremium);break
      case 'cancel-load':back();break
    }
  }
  function branchesSorted(){if(ist)return codes;const a=[...lines];a.splice(2,0,'Mb');return a}
  app.addEventListener('click',ev=>{
    const el=ev.target as HTMLElement
    if(el===dlg){const b=dlg.getBoundingClientRect();if(ev.clientX<b.left||ev.clientX>b.right||ev.clientY<b.top||ev.clientY>b.bottom)close();return}
    if(!el.closest('#map-flags'))$('#layers').hidden=true
    if(!el.closest('.brand'))cities(false)
    const button=el.closest<HTMLButtonElement>('button')
    if(!button||button.disabled)return
    const a=button.dataset
    if(a.lang==='en'||a.lang==='ja'||a.lang==='tr')changeLanguage(a.lang)
    else if(a.do)execute(a.do)
    else if(a.line&&net[a.line].mapOnly){
      const line=net[a.line]
      map.inspect(line);stationDialog(net,home(line))
    }
    else if(a.line)select(home(net[a.line]),'fit')
    else if(a.branch)stationDialog(net,home(net[a.branch]))
    else if(a.stop){
      const [code,index]=a.stop.split(',')
      chooseStation(net[code],Number(index),'center')
    }else if(a.service){const plan=home(net[a.service]);select(plan,'fit');trainDialog(net,plan,vehicles)}
    else if(a.vehicle){
      const t=vehicles.find(v=>v.id===a.vehicle)
      if(t)chooseTrain(t)
      else{trainDialog(net,journey,vehicles);toast(tr('列車一覧を更新しました','Train list updated'))}
    }else if(a.dir){
      select({...journey,dir:Number(a.dir) as Dir,train:undefined},'reveal')
    }else if(a.pref&&a.val)preference(a.pref as keyof Preferences,a.val)
    else if(a.toggle||a.show){
      if(a.toggle==='solo')map.solo=!map.solo
      if(a.toggle==='labels')map.labels=!map.labels
      if(a.toggle==='city')map.cityVisible=!map.cityVisible
      if(a.show)map.trains=a.show as typeof map.trains
      layers();map.invalidate()
    }
  })
  app.addEventListener('input',ev=>{
    const el=ev.target as HTMLInputElement
    if(el.dataset.range==='volume'){
      prefs.volume=Number(el.value)*.01;prefs.muted=prefs.volume===0
      $('#vol-val').textContent=el.value+'%';tools();savePrefs();active?.applySettings()
    }
  })
  window.addEventListener('keydown',ev=>{
    if(ev.metaKey||ev.ctrlKey||ev.altKey||dlg.open||(ev.target as HTMLElement).matches('input,select'))return
    if(!$('#loading').hidden){if(ev.key==='Escape')back();return}
    if(ev.code==='KeyM')sound()
    else if(ev.code==='KeyF')full()
    else if(active?.onMap&&(ev.key==='Escape'||ev.code==='KeyG'))continueGame()
    else if(active&&!active.onMap)active.key(ev)
    else if(ev.key==='/'){ev.preventDefault();search(net,journey)}
    else if(ev.key==='Escape')close()
    else if(ev.key==='+')map.zoom(1.55)
    else if(ev.key==='-')map.zoom(1/1.55)
  })
  document.addEventListener('fullscreenchange',tools)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){active?.autoPause();void armReminders()}
    else if(Date.now()-lastRequest>15000)void poll()
  })
  clock();setInterval(clock,500)
  renderCard();tools();void poll()
  // The map eases in as the opening screen lifts.
  if(splash)void splash.finish().then(()=>map.arrive())
  else map.arrive()
}
init().catch(e=>{console.error(e);document.querySelector('#splash')?.remove();app.textContent=tr('起動できませんでした。サーバーの接続と地図ファイルを確認してください。','Unable to load the map. Check your connection and reload the page.')})
