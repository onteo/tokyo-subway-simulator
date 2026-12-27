import {icon,doorIcon,type Icon} from './ui.ts'
import {tr} from './i18n.ts'

/** What the cab's controls do, told one at a time while the ride loads:
 *  the control's sign on a key like the cab's own, its name and a sentence, and dots for the place in the round. */
type Tip={sign:string;title:string;text:string;tone?:'amber'|'red'}
const sign=(name:Icon)=>icon(name,22,2)
const tips=():Tip[]=>[
  {sign:sign('ShieldCheck'),title:tr('ブレーキ補助','Brake assist','Fren yardımı'),
   text:tr('オンにすると、駅やカーブの手前で自動的にブレーキがかかります。','When it is on, the train brakes by itself before stops and curves.','Açıkken tren duraklardan ve virajlardan önce kendiliğinden fren yapar.')},
  {sign:doorIcon(22),title:tr('ドア','Doors','Kapılar'),tone:'amber',
   text:tr('駅でドアを開け、乗り降りが済んだら閉めて発車します。','Open the doors at the stop, close them once everyone is on, then set off.','Durakta kapıları aç, yolcular binince kapat ve hareket et.')},
  {sign:sign('ChevronsUp'),title:tr('力行と制動','Power and brake','Güç ve fren'),
   text:tr('力行で加速、制動で減速。間のNは惰行です。','Power speeds you up, brake slows you down. N in between lets the train coast.','Güç ile hızlan, fren ile yavaşla. Aradaki N treni boşta bırakır.')},
  {sign:sign('OctagonAlert'),title:tr('非常ブレーキ','Emergency brake','Acil fren'),tone:'red',
   text:tr('最短距離で停止します。必要なときだけ使いましょう。','It stops the train in the shortest distance. Use it only when you must.','Treni en kısa mesafede durdurur. Yalnız gerektiğinde kullan.')},
  {sign:sign('Camera'),title:tr('視点','Views','Görünümler'),
   text:tr('運転台、客室、車外の視点を切り替えられます。','Switch between the cab, the passenger car and the outside camera.','Kabin, yolcu vagonu ve dış kamera arasında geçiş yap.')},
]
const dots=(n:number,at:number)=>`<div class="tip-dots">${Array.from({length:n},(_,i)=>`<i${i===at?' class="on"':''}></i>`).join('')}</div>`
const draw=(list:Tip[],at:number)=>`<div class="tip-row"><span class="tip-key${list[at].tone?' '+list[at].tone:''}">${list[at].sign}</span><div><b>${list[at].title}</b><p>${list[at].text}</p></div></div>${dots(list.length,at)}`
let timer=0
/** The holder to put above the loading bar. */
export const tipsHolder=()=>'<div class="ld-tips"></div>'
export function startTips(root:ParentNode,first=0){
  stopTips()
  const host=root.querySelector<HTMLElement>('.ld-tips')
  if(!host)return
  const list=tips();let at=first%list.length
  const show=()=>{host.classList.remove('in');host.innerHTML=draw(list,at);void host.offsetWidth;host.classList.add('in')}
  show()
  timer=window.setInterval(()=>{at=(at+1)%list.length;show()},3800)
}
export function stopTips(){window.clearInterval(timer);timer=0}
