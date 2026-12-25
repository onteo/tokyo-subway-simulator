import {istanbul} from './region.ts'
import {lines,branches,isToei,mainCode,routeName,jp,jst,terminal,type Network,type Journey,type Vehicle,type Feed,type Dir} from './lines.ts'
import {icon,$,action,badge,escape,dataBadge,rowText,jstatus,prefs,operatorLabel,type Preferences} from './ui.ts'
import {displayLine,displayCode} from './identity.ts'
import {remindersAvailable} from './reminders.ts'
import {tr,local,isEnglish,isTurkish,stationName,place,lineName,operatorName,modelName,serviceType,statusMessage} from './i18n.ts'

const d=$<HTMLDialogElement>
export function modal(title:string,body:string,kind='',focus=true){
  const el=d('#modal')
  $('#dialog-title').textContent=title
  $('#dialog-content').innerHTML=body
  $('#dialog-content').scrollTop=0
  el.dataset.kind=kind
  if(!el.open)el.showModal()
  if(focus) $('button',el)?.focus({preventScroll:true})
}
export function lineList(net:Network,codes=branches,sel='',extra=false){
  const block=(display:string[])=>display.map(code=>{
    const l=net[code],label=displayLine(code)
    const subtitle=extra||net.M1A?tr(label.en,label.name):stationName(l.stops[0])+' − '+stationName(l.stops.at(-1)!)
    return `<button class="list-row" data-line="${code}">${badge(l,l.code)}
    <span class="value"><strong>${routeName(l)}</strong><small>${subtitle}</small></span>
    <span class="sub">${modelName(l)}</span>${code===sel?icon('Check',18):icon('ChevronRight',15)}</button>`
  }).join('')
  if(net.M1A)return codes.length?'<h3>'+local('İstanbul Metro')+'</h3>'+block(codes):''
  const head=codes.filter(c=>!isToei(c)),tail=codes.filter(c=>isToei(c))
  return (head.length?operatorHeading('G')+block(head.sort((a,b)=>branches.indexOf(mainCode(a))-branches.indexOf(mainCode(b)))):'')+
    (tail.length?operatorHeading('A')+block(tail):'')
}
function operatorHeading(code:string){
  const label=displayLine(code)
  return `<h3 class="operator-heading">${operatorLabel(code)}<small>${tr(label.operatorEn,label.operator)}</small></h3>`
}
export function stationRows(net:Network,code:string,indices:number[],current=-1){
  const l=net[code]
  return indices.map(i=>{
    const st=l.stops[i]
    const links=(net.M1A?Object.keys(net):lines).filter(k=>k!==mainCode(code)&&net[k].stops.some(s=>s.name===st.name))
    const side=code==='E'&&st.code==='E28'?
      `<em>${i===0?tr('新宿西口側','via Shinjuku-nishiguchi'):tr('光が丘側','toward Hikarigaoka')}</em>`:''
    return `<button class="list-row station ${i===current?'here':''}" data-stop="${code},${i}">
    ${badge(l,st.code,'num')}<span class="value"><strong>${stationName(st)}${side}</strong>${net.M1A?st.note?'<small>'+local(st.note)+'</small>':'':`<small lang="${tr('en','ja')}">${tr(st.en,st.name)}</small>`}</span>
    <span class="transfers">${links.map(id=>badge(net[id],id,'mini')).join('')}</span>
    ${i===current?icon('Check',18):icon('ChevronRight',15)}</button>`
  }).join('')
}

// Use the same keys in either language. Accept macrons and typographic dashes
// as well as the ASCII spellings used by the station data.
function searchKey(value:string){
  return jp(value).replaceAll('ı','i').normalize('NFD').replace(/[\u0300-\u036f\u2011-\u2015−'’]/gu,'').normalize('NFC')
}
export function search(net:Network,active:Journey){
  const branches=Object.keys(net)
  const title=tr('駅・路線を検索','Search stations and lines')
  const hint=istanbul?'Şirinevler, M1A, Taksim':tr(`例　銀座、${displayCode('G09')}、Shibuya`,`Ginza, ${displayCode('G09')}, Shibuya`)
  modal(title,`<div class="searchbox">${icon('Search',19)}<input id="query" type="search" autocomplete="off" spellcheck="false" placeholder="${hint}" aria-label="${tr('駅・路線の検索',title)}"></div><div id="matches"></div>`,'search',false)
  const field=$<HTMLInputElement>('#query')
  const list=$('#matches')
  function results(){
    const q=searchKey(field.value)
    if(!q){
      list.innerHTML=`<h3>${tr('主な駅','Major stations')}</h3>${(istanbul?[['M1A',0],['M1A',7],['M1A',11],['M1A',14],['M1A',17]]:[['G',8],['M',16],['G',0],['M',7],['G',15],['G',18],['M',24],['E',23],['Z',13]]).map(([code,i])=>stationRows(net,String(code),[+i])).join('')}<h3>${tr('路線','Lines')}</h3>${lineList(net,branches,active.line.code,true)}`
      return
    }
    const matching=branches.filter(code=>{
      const line=net[code], label=displayLine(code)
      return [line.operator,line.name,line.en,line.model,modelName(line),label.operator,label.operatorEn,label.name,label.en]
        .some(value=>searchKey(value).includes(q)) || searchKey(code)===q || searchKey(label.short)===q
    })
    // Enter picks the first result. Put Shinjuku ahead of Nishi-shinjuku, for example.
    const full:string[]=[],partial:string[]=[]
    for(const line of Object.values(net))line.stops.forEach((st,i)=>{
      const keys=[st.name,st.en,st.code,displayCode(st.code)].map(searchKey)
      const exact=keys.includes(q)||keys[0]+'駅'===q||keys[1]+'station'===q
      if(exact||keys.some(k=>k.includes(q))||(keys[0]+'駅').includes(q)){
        const group=exact?full:partial
        group.push(stationRows(net,line.code,[i]))
      }
    })
    const stations=full.join('')+partial.join('')
    const exact = matching.filter(code=>{
      const label=displayLine(code)
      return [code,label.short,label.name,label.en].some(v=>searchKey(v)===q)
    })
    const other = matching.filter(code=>!exact.includes(code))
    list.innerHTML=lineList(net,exact,active.line.code,true)+(stations?`<h3>${tr('駅','Stations')}</h3>`+stations:'')+
      lineList(net,other,active.line.code,true)||`<p class="empty">${tr('一致する駅や路線がありません','No matching stations or lines.')}</p>`
  }
  field.oninput=results
  field.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing){
      e.preventDefault()
      $('button',list)?.click()
    }
  }
  results();field.focus()
}
export function stationDialog(net:Network,plan:Journey){
  const line=plan.line
  const switcher=line.code==='M'||line.code==='Mb'?`<div class="pills"><button data-branch="M" aria-pressed="${line.code==='M'}">${tr('荻窪 − 池袋','Ogikubo – Ikebukuro')}</button><button data-branch="Mb" aria-pressed="${line.code==='Mb'}">${lineName('Mb')}</button></div>`:''
  if(line.mapOnly)return modal(routeName(line)+' · '+displayLine(line.code).name,'<p class="note">'+local('Map only. Select a station to find it on the map. M1A is the playable line.','Yalnızca harita. Haritada bulmak için bir istasyon seç. Oynanabilir hat M1A’dır.')+'</p>'+stationRows(net,line.code,line.stops.map((_,i)=>i)),'stations')
  modal(routeName(line)+tr(' の出発駅',' · Starting station'),switcher+stationRows(net,line.code,line.stops.map((_,i)=>i),plan.start),'stations')
  $('.here')?.scrollIntoView({block:'center',behavior:'instant'})
}
export function directions(plan:Journey){
  const {line,start}=plan
  const list=([1,-1] as Dir[]).map(dir=>{
    const target=terminal(line,dir)
    if(target===start)return ''
    const name=stationName(line.stops[target]), next=stationName(line.stops[start+dir])
    const km=Math.abs(line.stops[start].d-line.stops[target].d)/1000
    return `<button class="list-row" data-dir="${dir}">${badge(line,line.stops[target].code,'num')}
     <span class="value"><strong>${tr(name+'方面','Toward '+name,name+' yönü')}</strong><small>${tr('次は '+next+'　·　'+km+' km','Next stop · '+next+' · '+km+' km to destination','Sonraki durak · '+next+' · varışa '+km+' km')}</small></span>
     ${plan.dir===dir?icon('Check',20):icon('ChevronRight',16)}</button>`
  }).join('')
  modal(tr('行き先を選択','Choose a direction'),`<h3>${tr(line.stops[start].name+' 発','From '+stationName(line.stops[start]),stationName(line.stops[start])+' çıkışlı')}</h3>${list}
  <button class="link-row" data-do="stations">${icon('MapPin',16)}${tr('出発駅を変更','Change starting station')}</button>`,'directions')
}
export function serviceDialog(net:Network,feed?:Feed){
  if(net.M1A)return modal(local('Service status'),`<div class="caption">${icon('Activity',16)}<span>${local('Simulation','Simülasyon')} · ${feed?.estimates.length??0} ${local('M1A trains','M1A treni')}</span><button data-do="refresh" aria-label="${local('Refresh')}">${icon('RefreshCw',16)}</button></div>
   <p class="note">${local('Train positions are simulated. For real service updates, visit','Tren konumları simülasyondur. Gerçek sefer bilgisi için:')} <a href="https://www.metro.istanbul/" target="_blank" rel="noreferrer">Metro İstanbul</a>.</p>
   ${Object.values(net).map(l=>`<button class="list-row service" ${l.mapOnly?'data-line':'data-service'}="${l.code}">${badge(l)}<span class="value"><strong>${routeName(l)}</strong><small>${displayLine(l.code).name} · ${l.stops.length} ${local('stations','istasyon')}</small></span><span class="status ${l.mapOnly?'unknown':'normal'}"><i></i>${local(l.mapOnly?'Map only':'Playable')}</span></button>`).join('')}`,'status')
  const part=(codes:string[])=>codes.map(c=>{
    const line=net[c],status=feed?.lines[c]
    const count=feed?.trains.filter(t=>t.line===c).length
    const time=status?.updatedAt?jst(status.updatedAt):''
    const source=!time?'':status?.source==='metro'?tr('　'+time+' 確認',' · Checked '+time,' · Denetlendi '+time):tr('　'+time+' 更新',' · Updated '+time,' · Güncellendi '+time)
    const positions=count?tr('位置情報 ','')+trainCount(count)+tr('',' tracked'):
      status?.closed?tr('運転終了','Service ended'):tr('列車位置の配信なし','No position data')
    return `<button class="list-row service" data-service="${c}">${badge(line)}<span class="value"><strong>${routeName(line)}</strong>
    <small>${escape(statusMessage(status))}${escape(source)}</small></span>
    <span class="aside">${jstatus(status)}<small>${positions}</small></span>${icon('ChevronRight',14)}</button>`
  }).join('')
  const checked=feed?tr('最終照会　','Last checked ')+jst(feed.now)+' JST':tr('接続を確認しています','Checking connection…')
  const refresh=tr('再取得','Refresh')
  modal(tr('運行状況','Service status'),`<div class="caption">${icon('Radio',16)}<span>${checked}</span><button data-do="refresh" title="${refresh}" aria-label="${refresh}">${icon('RefreshCw',16)}</button></div>
    ${operatorHeading('G')}${part(lines.filter(k=>!isToei(k)))}${operatorHeading('A')}${part(lines.filter(isToei))}
    <p class="note">${tr('事業者名と路線名は架空です。運行状況と列車位置は別の情報です。遅れや運休の範囲は公式発表をご確認ください。','Operator and line names are fictional. Service updates and train positions come from separate feeds. Check official notices for delays and suspensions.')}</p>`,'status')
}
function trainCount(n:number){
  return isTurkish()?n+' tren':isEnglish()?n+(n===1?' train':' trains'):n+' 本'
}
export function trainRows(net:Network,ts:Vehicle[],selected?:Vehicle){
  return ts.map(t=>{
    const line=net[t.line]
    if(!line?.stops[t.from])return ''
    const end=t.from===t.destinationIndex
    const late=t.delay&&t.delay>=60?`<em class="late">+${Math.round(t.delay/60)}${tr('分',' min')}</em>`:''
    const destination=escape(place(t.destination))
    return `<button data-vehicle="${escape(t.id)}" class="list-row train-row ${selected?.id===t.id?'here':''}">${badge(line,t.line)}
      <span class="value"><strong>${tr(destination+'行','To '+destination,destination+' yönü')} <em>${escape(serviceType(t.type))}</em></strong><small>${rowText(t,line)} ${end?tr('・終着','· Final stop'):''}${late}</small></span>
      <span class="aside"><small>${escape(t.number)}</small>${dataBadge(t)}</span>${icon('ChevronRight',15)}</button>`
  }).join('')
}
export function trainDialog(net:Network,plan:Journey,ts:Vehicle[],filter?:string){
  const code=filter??plan.line.code
  const list=ts.filter(t=>code==='live'?t.basis==='live':t.line===code)
  const source=list[0]?.basis
  const hasActual=list.some(t=>t.basis==='live')
  const mixed=hasActual&&list.some(t=>t.basis==='timetable')
  const text=!list.length?tr('現在、選択できる列車はありません。出発駅を指定して乗車・運転できます。','No trains are available right now. Choose a starting station to ride or drive.'):
    hasActual?tr('駅・駅間の情報をもとに現在位置を補間しています。','We interpolate train positions from reports at and between stations.')+
      (mixed?tr(lineName(code)+'の一部に時刻表推定を含みます。',' Some positions on the '+lineName(code)+' are timetable estimates.',' '+lineName(code)+' üzerindeki bazı konumlar tarife tahminidir.'):''):
    source==='timetable'?tr('公開時刻表の停車時刻から推定した列車です。','Train positions are estimated from published timetables.'):
    tr('公表本数や過去の運行統計から推定した列車です。実際の列車番号・位置とは異なります。','Estimates use service frequencies and historical statistics. Train numbers and positions differ from actual services.')
  const live=tr(operatorName('A')+' 4 路線　実データのみ','Live · '+operatorName('A')+' (4 lines)','Canlı · '+operatorName('A')+' (4 hat)')
  modal(tr('列車を選択','Train list'),`<div class="select-line"><select id="train-filter" aria-label="${tr('列車を路線で絞り込み','Filter trains by line')}">
    ${net.M1A?'':'<option value="live">'+live+'</option>'}${(net.M1A?['M1A']:branches).map(k=>`<option value="${k}" ${code===k?'selected':''}>${displayCode(k)}${tr('　',' · ')}${routeName(net[k])}</option>`).join('')}
    </select>${icon('ChevronDown',15)}<span>${trainCount(list.length)}</span></div>
    <p class="note">${net.M1A?local('Simulated M1A services in both directions.','Her iki yönde simüle edilen M1A seferleri.'):text}</p>
    ${trainRows(net,list.sort((a,b)=>a.from-b.from||b.dir-a.dir),plan.train)}`,'trains')
  $<HTMLSelectElement>('#train-filter').onchange=e=>trainDialog(net,plan,ts,(e.target as HTMLSelectElement).value)
}
export function settings(){
  const pills=(key:keyof Preferences,opts:[string,string][])=>`<div class="pills">${opts.map(([v,k])=>`<button data-pref="${key}" data-val="${v}" aria-pressed="${String(prefs[key])===v}">${k}</button>`).join('')}</div>`
  const toggle:[string,string][]=[['true',tr('あり','On')],['false',tr('なし','Off')]]
  const volume=tr('音量','Volume')
  modal(tr('設定','Settings'),`
    <h3>${volume}</h3><div class="slider">${action('sound','Volume2',tr('サウンド','Sound'),20,'sound')}<input type="range" aria-label="${volume}" data-range="volume" min="0" max="100" value="${Math.round(prefs.volume*100)}"><span id="vol-val">${Math.round(prefs.volume*100)}%</span></div>
    <h3>${tr('グラフィック','Graphics')}</h3>${pills('quality',[['auto',tr('自動','Auto')],['high',tr('高画質','High')],['low',tr('軽量','Low')]])}
    <h3>${tr('地上の光','Outdoor lighting')}</h3>${pills('light',[['real',istanbul?local('İstanbul time'):tr('東京の時刻','Tokyo time')],['day',tr('昼','Day')],['dusk',tr('夕方','Dusk')],['night',tr('夜','Night')]])}
    <h3>${tr('走行時の揺れ','Camera shake')}</h3>${pills('shake',toggle)}
    <h3>${tr('手動運転のブレーキ補助','Brake assist in Drive mode')}</h3>${pills('assist',toggle)}
    <p class="note">${tr('補助を有効にすると、カーブや駅の手前で自動的に減速します。発車・力行・ドアは手動です。','Brake assist slows the train before curves and stations. You still control departures, power and doors.')}</p>
    <h3>${tr('手動運転の停止予測線','Stopping line in Drive mode')}</h3>${pills('stopGuide',toggle)}
    <p class="note">${tr('白い線が停止位置です。黄色い線は止まる位置で、加速すると先へ進み、ブレーキを強めると手前に来ます。ブレーキ前は、いま中くらいのブレーキをかけた場合の位置です。二つが重なると緑になります。','A white bar marks where to stop. The yellow line shows where the train will stop: it runs ahead as you speed up and comes back as you brake harder. Before you brake, it shows where a medium brake applied now would stop you. It turns green when the two meet.','Beyaz çizgi duracağın yeri gösterir. Sarı çizgi trenin nerede duracağını gösterir: hızlandıkça ileri gider, freni artırdıkça yaklaşır. Frene basmadan önce, şimdi orta kuvvette fren yapsan nerede duracağını gösterir. İkisi buluşunca yeşile döner.')}</p>
    ${remindersAvailable?`<h3>${tr('乗務のお知らせ','Shift reminders','Vardiya hatırlatması')}</h3>${pills('reminders',toggle)}
    <p class="note" id="reminder-note">${tr('数日運転していないとき、次の乗務を通知でお知らせします。','A notification tells you your next shift is due when you have not driven for a few days.','Birkaç gün sefere çıkmadığınızda sıradaki vardiyanız bildirimle haber verilir.')}</p>`:''}
    <button class="link-row" data-do="premium">${icon('Sparkles',17)}MetroShift Premium</button>
    <button class="link-row" data-do="help">${icon('CircleHelp',17)}${tr('遊び方と操作','How to play')}</button>
    <a class="link-row" target="_blank" rel="noreferrer" href="https://onteo.github.io/tokyo-subway-simulator/privacy.html">${icon("Info",17)}${tr("プライバシーとサポート","Privacy and support","Gizlilik ve destek")}</a>
    <button class="link-row" data-do="credits">${icon('Info',17)}${tr('データ出典・ライセンス','Data sources and licenses')}</button>`,'settings')
}
/** What Premium opens, with the store's own price on the button. The look follows the
 *  city: İstanbul at night with the M1A train, Tokyo in print colours with the yellow one. */
export function premiumDialog(reason:'line'|'menu',owned:boolean,price?:string,canBuy=true){
  const forced=new URLSearchParams(location.search).get('pw')
  const theme=forced==='night'||forced==='retro'||forced==='neon'?forced:istanbul?'night':'retro'
  const soon=tr('近日追加','Coming soon','Yakında')
  const rows:[string,string,string,string][]=[
    ['Tokyo','',tr('2路線','2 lines','2 hat'),tr('13路線','13 lines','13 hat')],
    ['İstanbul M1A',tr('1回の乗車につき','Each ride','Her sürüşte'),tr('3駅','3 stops','3 durak'),tr('全線','Whole line','Tüm hat')],
    [tr('夜と雨','Night and rain','Gece ve yağmur'),'','—',soon],
    [tr('特別な車両','Special trains','Özel trenler'),'','—',soon],
  ]
  const lead=owned?tr('プレミアムは有効です。ありがとうございます。','Premium is active. Thank you.','Premium etkin. Teşekkürler.'):
    reason==='line'?tr('この路線はプレミアムで走れます。','This line is part of Premium.','Bu hat Premium\'a dahil.'):
    tr('一度の購入で、イスタンブールと東京を好きなだけ。','One purchase for unlimited rides in İstanbul and Tokyo.','İstanbul ve Tokyo\'da tek satın almayla sınırsız sür.')
  const legal=`<nav class="legal"><a target="_blank" rel="noreferrer" href="https://onteo.github.io/tokyo-subway-simulator/privacy.html">${tr('プライバシーポリシー','Privacy Policy','Gizlilik Politikası')}</a><span>·</span><a target="_blank" rel="noreferrer" href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/">${tr('利用規約','Terms of Use','Kullanım Koşulları')}</a></nav>`
  const foot=owned?'':canBuy?`<footer><button data-do="buy">${tr('プレミアムを購入','Get Premium','Premium\'u aç')}${price?' <span>· '+escape(price)+'</span>':''}</button>
      <small>${tr('一度きりのお支払い · 定期購読なし','One-time payment · No subscription','Tek seferlik ödeme · Abonelik yok')}</small>
      <button data-do="restore">${tr('購入を復元','Restore purchase','Satın alımı geri yükle')}</button>${legal}</footer>`:
    `<footer><small class="where">${tr('プレミアムはiOS・Androidアプリで購入できます。','Premium is sold in the iOS and Android apps.','Premium, iOS ve Android uygulamalarında satılır.')}</small>${legal}</footer>`
  // Set from here so the address resolves against the page, not the stylesheet.
  const photo={night:'istanbul.webp',retro:'tokyo.svg',neon:'tunnel.svg'}[theme]
  modal('MetroShift',`<div id="ms" class="${theme}" style="--photo:url('${new URL('./premium/'+photo,document.baseURI).href}')">
    <div class="scene"><img class="ist" src="./premium/m1a.png" alt="İstanbul M1A"><img class="jp" src="./premium/tokyo.png" alt="Tokyo"></div>
    <section><h1>${owned?'Premium':tr('すべての路線を開放','Unlock every line','Tüm hatları aç')}</h1><p>${lead}</p>
    <table aria-label="${tr('無料とプレミアムの比較','Free and Premium compared','Ücretsiz ve Premium karşılaştırması')}"><thead><tr><th>${tr('内容','Features','Özellikler')}</th><th>${tr('無料','Free','Ücretsiz')}</th><th>Premium</th></tr></thead>
    <tbody>${rows.map(([name,note,free,full])=>`<tr><th>${name}${note?'<small>'+note+'</small>':''}</th><td>${free}</td><td>${full}</td></tr>`).join('')}</tbody></table>
    ${foot}</section></div>`,'premium')
  d('#modal').dataset.theme=theme
}
export function help(){
  if(istanbul)return modal(local('How to play'),isTurkish()?
    '<div class="guide"><h3>Ağ haritası</h3><p>Kırmızı hat M1A’dır. Bir durak seç, sonra Yolcu ol ya da Makinist ol. Diğer hatları haritada gezebilirsin.</p><h3>Görünümler</h3><p>1 Kabin · 2 İç mekân · 3 Pencere · 4 Dış · 5 Ön · 6 Peron · 7 Yol</p><p>Çevrene bakmak için sürükle. Yolcuyken W, A, S ve D ile yürü.</p><h3>Kumandalar</h3><p>Boşluk tuşu kapıları açar ve kapatır. Güç için ↑, boşa almak için N, fren için ↓. Durma işaretinin 1,25 m yakınında dur.</p><p>C yolcu ve makinist arasında geçer, G haritayı açar, L hat profilini gösterir, P duraklatır, H göstergeleri gizler.</p></div>':
    '<div class="guide"><h3>Network map</h3><p>Red marks M1A. Choose a stop, then Ride or Drive. Other lines are available to explore on the map.</p><h3>Views</h3><p>1 Cab · 2 Interior · 3 Window · 4 Exterior · 5 Front · 6 Platform · 7 Road</p><p>Drag to look around. Use WASD to walk in Ride mode.</p><h3>Controls</h3><p>Space opens and closes doors. Use ↑ for power, N to coast and ↓ to brake. Stop within 1.25 m of the marker.</p><p>C switches modes, G opens the map, L shows the line profile, P pauses and H toggles the controls.</p></div>')
  modal(tr('遊び方と操作','How to play'),`<div class="guide">
    <h3>${tr('出発する','Plan a trip')}</h3><p>${tr(
      '路線や地図上の駅を選び、出発駅と行き先を設定します。動いている列車は地図の矢印か「列車一覧」から選べます。乗り込んだ後の走行はシミュレーションです。',
      'Choose a line or a station on the map, then set your starting station and direction. To board a train already in service, select an arrow on the map or open the Train list. Once you board, the simulator takes over.')}</p>
    <h3>${tr('乗車する','Ride')}</h3><p>${tr(
      '自動運転で各停車駅に止まります。ドラッグで見回し、視点ボタンで客室・窓際・運転台・車外・前面を切り替えられます。客室では右上の矢印で号車を移り、「座る」で着席。立っているときは W・A・S・D で車内を歩けます。',
      'The train stops automatically at each scheduled stop. Drag to look around. Switch between Cab, Interior, Window, Exterior and Front views. In Interior view, use the arrows at the top right to change cars. Select Sit to take a seat, or walk with W, A, S and D while standing.')}</p>
    <h3>${tr('実位置を参照する','Follow a live train')}</h3><p>${tr(
      '実データの列車から乗車した場合、等速の自動運転では駅・駅間の情報を参照し、巡航速度や停車時間を調整します。実際の位置と差が開いた場合や配信が途切れた場合は、シミュレーションを続けます。',
      'When you ride a live train at 1× speed, position reports help the simulator adjust cruising speed and time at stations. If the feed drops out or the two positions drift too far apart, the ride continues independently.')}</p>
    <h3>${tr('撮影する','Take a screenshot')}</h3><p>${tr(
      '事業者名・路線名・記号は架空です。H キーか目のボタンで操作パネルを隠せます。目のボタンで再表示できます。',
      'Operator names, line names and symbols are fictional. Press H or select the eye icon to hide the controls. Select the eye icon to bring them back.')}</p>
    <h3>${tr('運転する','Drive')}</h3><p>${tr(
      'ドアを閉め、戸閉表示を確認してから力行します。速度を保つときは惰行へ。駅の手前では目安速度まで減速し、停止位置の前後 1.25 m 以内で停車してドアを開けます。',
      'Close the doors and wait for the cab display to read “Closed”. Apply power, then coast when you reach the target speed. Slow down as the target speed drops. Look for the black STOP sign with a colored stripe. The distance beside the station name counts down to your stopping point. Stop within 1.25 m of it, then open the doors.')}</p>
    <div class="keys">${[
      ['ドア開閉','Open or close doors','Space'],['力行側へ','More power','↑ / W'],['ブレーキ側へ','More braking','↓ / S'],
      ['惰行に戻す','Coast','N'],['非常ブレーキ','Emergency brake','B'],['視点を切り替え','Change view','V / 1–5'],
      ['見回し・ズーム','Look around or zoom',tr('ドラッグ・ホイール','Drag / scroll')],['視点を戻す','Reset view','R'],
      ['乗車と運転を交代','Switch between Ride and Drive','C'],['速度倍率を変更','Change simulation speed','T'],
      ['停車駅・路線の高低差','Stops and elevation profile','L'],['運行マップと走行を切り替え','Toggle network map','G'],
      ['一時停止・再開','Pause or resume','P'],['HUD を隠す','Toggle HUD','H'],['音のオン・オフ','Mute or unmute','M'],
      ['全画面','Toggle fullscreen','F'],['メニュー','Menu','Esc']
    ].map(([ja,en,key])=>`<div><span>${tr(ja,en)}</span><kbd>${key}</kbd></div>`).join('')}</div>
    <p>${tr('運転に慣れるまでは、設定の「ブレーキ補助」を使えます。乗り過ごした場合は停止位置の修正を選択してください。','While you learn to drive, try Brake assist in Settings. If you overshoot the marker, choose Adjust stop.')}</p></div>`,'help')
}
export function credits(){
  if(istanbul)return modal(local('Data sources and licenses'),`<div class="guide"><h3>${local('İstanbul Metro Simulator','İstanbul Metro Simülatörü')}</h3><p>${local('Independent simulation based on Tokyo Subway Simulator. Route geometry and train positions are approximate.','Tokyo Subway Simulator üzerine kurulu bağımsız bir simülasyon. Güzergâh ve tren konumları yaklaşıktır.')}</p><p><a href="./licenses/istanbul.txt" target="_blank">${local('M1A and network sources','M1A ve ağ kaynakları')}</a> · <a href="./data/README.md" target="_blank">${local('Map data and licenses','Harita verisi ve lisanslar')}</a> · <a href="https://github.com/onteo/tokyo-subway-simulator" target="_blank">${local('Source code','Kaynak kodu')}</a></p></div>`)
  const link=(url:string,label:string)=>`<a target="_blank" rel="noreferrer" href="${url}">${label}</a>`
  const metro=link('https://www.tokyometro.jp/unkou/',tr('東京メトロ公式','Tokyo Metro’s official service updates'))
  const odpt=link('https://api-public.odpt.org/','ODPT')
  const cc=link('https://creativecommons.org/licenses/by/4.0/deed.ja','CC BY 4.0')
  const rail=link('https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html',tr('国土数値情報（鉄道データ）2025年度版','National Land Numerical Information railway data (2025)'))
  const osm=link('https://www.openstreetmap.org/copyright','© OpenStreetMap contributors')
  const odbl=link('https://opendatacommons.org/licenses/odbl/1-0/','ODbL 1.0')
  const dem=link('https://maps.gsi.go.jp/development/demtile.html',tr('国土地理院の標高タイル（DEM10B）','DEM10B elevation tiles'))
  const toei=link('https://www.kotsu.metro.tokyo.jp/about/service/aramashi2025/?pNo=14','東京都交通局『都営交通のあらまし2025』')
  const polyHaven=link('https://polyhaven.com/','Poly Haven')
  const freesound=link('https://freesound.org/','Freesound')
  modal(tr('データ出典・ライセンス','Data sources and licenses'),`<div class="guide">
    <h3>${tr('制作情報','About the simulator')}</h3>
    <p>${tr(
      '鉄道事業者とは関係のない個人制作のシミュレーターです。ゲーム内の事業者名・路線名・記号は架空です。駅名や経路は東京の地下鉄に基づいています。データ提供元と資料名は正式名称で記載しています。',
      'This independent simulator has no affiliation with any railway operator. It uses fictional operators, line names and symbols. Station names and routes follow Tokyo’s subway network. These credits use the official names of data providers and sources.')}</p>
    <h3>${tr('運行情報','Service information')}</h3>
    <p>${tr(
      `東京メトロの運行状態は${metro}の発表を参照。東京メトロの個別列車位置は配信を受けていません。通常は公表本数や過去の運行統計から推定しています。`,
      `Service status comes from ${metro}. The simulator receives no individual train positions from Tokyo Metro. By default, it estimates them from service frequencies and historical statistics.`)}</p>
    <p>${tr(
      `都営の運行情報・位置は東京都交通局・公共交通オープンデータ協議会（${odpt}、${cc}、加工）。駅・駅間情報を補間し、非配信区間・欠測時は時刻表から推定します。`,
      `Toei service and position data are adapted from the Tokyo Metropolitan Bureau of Transportation and the Association for Open Data of Public Transportation (${odpt}, ${cc}). The simulator interpolates reports at and between stations and uses timetables to fill gaps in coverage.`)}</p>
    <h3>${tr('線路・駅・地図','Tracks, stations and maps')}</h3>
    <p>${tr(
      `国土交通省「${rail}」を加工（CC BY 4.0）。${osm}（${odbl}）。Geofabrik・OpenFreeMap・OpenMapTiles。`,
      `Adapted from ${rail} by Japan’s Ministry of Land, Infrastructure, Transport and Tourism (CC BY 4.0). Map data ${osm} (${odbl}). Additional sources include Geofabrik, OpenFreeMap and OpenMapTiles.`)}</p>
    <p>${tr(
      `地表標高は${dem}を加工。都営の駅の深さ・ホーム形式は${toei}を参照。駅間勾配と東京メトロの大部分の深さは推定です。`,
      `Ground elevations come from the Geospatial Information Authority of Japan’s ${dem}. Toei station depths and platform layouts follow the bureau’s 2025 guide, <span lang="ja">${toei}</span>. Gradients between stations and most Tokyo Metro station depths are estimates.`)}</p>
    <p>${tr(
      '上下線ごとの地図上の距離を走行に使い、経路案内には営業キロを使用。各駅の内装、ホーム形状、車両、音響等は公開資料を参考にした独自の再現です。行き先が他社線内の列車は地下鉄の境界駅までを走ります。号車は進行方向の先頭から数えます。',
      'The simulation uses mapped track lengths for each direction. Route information uses official distances. Station interiors, platforms, trains and sounds are original recreations based on public sources. Through trains run as far as the subway boundary. Cars are numbered from the front in the direction of travel.')}</p>
    <h3>${tr('素材','Art, audio and software')}</h3>
    <p>${tr(
      `マテリアル・HDR環境画像は${polyHaven}（CC0）。駅の広告や建物の外壁には生成したイメージを使っています。Inter、Noto Sans JP、Barlow Condensed、Lucide、Three.js を使用しています。`,
      `Materials and HDR environments come from ${polyHaven} (CC0). Station ads and building façades use generated imagery. The simulator uses Inter, Noto Sans JP, Barlow Condensed, Lucide and Three.js.`)}</p>
    <p>${tr(
      `日比谷線などの環境録音は manuke、RutgerMuller、LamaMakesMusic による ${freesound} の CC0 素材を加工し、速度と操作に同期した合成音を重ねています。`,
      `Ambient sounds from the Hibiya Line and other locations use edited CC0 recordings by manuke, RutgerMuller and LamaMakesMusic on ${freesound}. Synthesized sounds respond to train speed and your controls.`)}</p>
    <p class="note">${tr('非公式のシミュレーターです。実際の乗り換えや運行判断には各社の公式案内をご確認ください。','This simulator is unofficial. For real journeys, check the operators’ travel and service information.')}</p></div>`,'credits')
}
