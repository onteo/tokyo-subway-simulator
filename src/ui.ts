import {istanbul} from './region.ts'
import {TrainFront,TrainFrontTunnel, TramFront, Map as MapIcon, Activity, Volume2, VolumeOff, Fullscreen, Minimize, Megaphone,
 Settings2, Settings, CircleHelp, Compass, Layers, LocateFixed, Scan, Maximize, Plus, Minus, ChevronDown, ChevronUp, ArrowUpDown,
 ChevronRight, ChevronLeft, Search, X, List, Check, CheckCheck, ArrowRight, ArrowLeft, Radio, RadioTower, Circle,
 Gauge, Users, Lock, Sparkles, Gamepad2, Pause, Play, FastForward, RotateCcw, RefreshCw, Info, Clock, WifiOff,
 Camera, Navigation, PersonStanding, MapPin, Keyboard, CircleAlert, Ellipsis, Eye, EyeOff, Zap, Move, ChevronsUp, ChevronsDown,
 ListFilter, Route, MousePointer2, PanelLeftClose, PanelLeftOpen, Sun, Moon, Sunset, CircleCheck, ExternalLink, OctagonAlert, ShieldCheck,
 Link2, Copy, Share, Trophy, History, Trash2} from 'lucide'
import {type Line,type Feed,type Vehicle} from './lines.ts'
import {displayCode,displayText,operatorSvg} from './identity.ts'
import {tr,operatorName,stationName} from './i18n.ts'

// A transit seat in profile on its pedestal, in place of a living-room armchair.
const Armchair=[['path',{d:'M7.2 3.6c.9 0 1.6.7 1.7 1.6l.7 7.3h6.9a1.7 1.7 0 0 1 0 3.4H8.3a2.3 2.3 0 0 1-2.3-2.1L5.5 5.4c-.1-1 .7-1.8 1.7-1.8z'}],
  ['path',{d:'M12 15.9v4'}],['path',{d:'M8.6 20.2h6.8'}]] as typeof Gauge
// Sliding twin-leaf train doors, shut and drawn apart, in place of a hinged house door.
const DoorClosed=[['rect',{x:'4',y:'3',width:'16',height:'18',rx:'2'}],['path',{d:'M12 3v18'}],['rect',{x:'6.6',y:'6.2',width:'2.8',height:'6',rx:'1'}],['rect',{x:'14.6',y:'6.2',width:'2.8',height:'6',rx:'1'}]] as typeof Gauge
const DoorOpen=[['rect',{x:'4',y:'3',width:'16',height:'18',rx:'2'}],['path',{d:'M7.6 3v18'}],['path',{d:'M16.4 3v18'}],['path',{d:'M10.6 9.9l-1.3 2.1 1.3 2.1'}],['path',{d:'M13.4 9.9l1.3 2.1-1.3 2.1'}]] as typeof Gauge
const icons={Lock,Sparkles,OctagonAlert,ShieldCheck,TrainFront,TrainFrontTunnel,TramFront,MapIcon,Activity,Volume2,VolumeOff,Fullscreen,Minimize,Megaphone,
 Settings2, Settings,CircleHelp,Compass,Layers,LocateFixed,Scan,Maximize,Plus,Minus,ChevronDown,ChevronUp,ArrowUpDown,
 ChevronRight,ChevronLeft,Search,X,List,Check,CheckCheck,ArrowRight,ArrowLeft,Radio,RadioTower,Circle,
 Gauge,Armchair,Users,Gamepad2,Pause,Play,FastForward,RotateCcw,RefreshCw,Info,Clock,WifiOff,DoorOpen,DoorClosed,
 Camera,Navigation,PersonStanding,MapPin,Keyboard,CircleAlert,Ellipsis,Eye,EyeOff,Zap,Move,ChevronsUp,ChevronsDown,
 ListFilter, Route, MousePointer2, PanelLeftClose, PanelLeftOpen, Sun, Moon, Sunset,CircleCheck,ExternalLink,Link2,Copy,Share,Trophy,History,Trash2}
export type Icon=keyof typeof icons
export const icon=(name:Icon,size=18,width=1.85)=>`<svg aria-hidden="true" class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" fill="none">${icons[name].map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')}</svg>`
/** The door button's sign: twin leaves that slide apart and back as the class `open` comes and goes. */
export const doorIcon=(size=16)=>`<svg aria-hidden="true" class="ico door-ico" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" fill="none"><rect x="4" y="3" width="16" height="18" rx="2"/><g class="leaf l"><path d="M12 3v18"/><rect x="6.6" y="6.2" width="2.8" height="6" rx="1"/></g><g class="leaf r"><path d="M12 3v18"/><rect x="14.6" y="6.2" width="2.8" height="6" rx="1"/></g></svg>`
export const $=<T extends HTMLElement=HTMLElement>(selector:string,root:ParentNode=document):T=>root.querySelector<T>(selector)!
export const all=<T extends HTMLElement=HTMLElement>(selector:string,root:ParentNode=document)=>[...root.querySelectorAll<T>(selector)]
export const action=(name:string,ico:Icon,title:string,size=19,cls='')=>`<button type="button" data-do="${name}" title="${title}" aria-label="${title}" class="ib ${cls}">${icon(ico,size)}</button>`
export const escape=(s:unknown)=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
export function badge(line:Line, code=line.code, cls=''){
  const label = displayCode(code)
  const pair = /^([A-Z]{2}|M\d{1,2}[AB]?)-?(\d{2})$/.exec(label)
  const content = pair ? `<b>${pair[1]}</b><i>${pair[2]}</i>` : escape(label)
  return `<span class="badge ${cls}" style="--line:${line.color}" aria-label="${escape(label)}">${content}</span>`
}
export const operatorLabel=(code:string)=>`${istanbul?'':operatorSvg(code)}${operatorName(code)}`

export const jstatus=(src?:Feed['lines'][string])=>{
  const kind=!src||src.stale?'unknown':src.status
  const label=src?.stale?tr('更新停止','Stale'):kind==='normal'?tr('平常運転','Normal'):kind==='disrupted'?tr('運行情報あり','Alert'):src?.closed?tr('運転終了','Ended'):tr('未取得','No data')
  return `<span class="status ${kind}" aria-label="${label}"><i></i>${label}</span>`
}
export const basis=(t:Vehicle)=>t.basis==='live'?tr('実位置・補間','Live (interpolated)'):t.basis==='timetable'?tr('時刻表推定','Timetable estimate'):tr('運行本数から推定','Frequency estimate')
export const rowText=(t:Vehicle,line:Line)=>stationName(line.stops[t.from])+(t.to===null?tr(' 停車中',' · Stopped'):' → '+stationName(line.stops[t.to]))
export const dataBadge=(t:Vehicle)=>`<em class="src ${t.basis}">${basis(t)}</em>`
export const volumeIcon=(muted:boolean)=>icon(muted?'VolumeOff':'Volume2',19)
export function clockText(t:string){return t.slice(0,5)+'<small>'+t.slice(5)+'</small>'}
export type Preferences={
  muted:boolean;volume:number;quality:'auto'|'high'|'low';light:'real'|'day'|'dusk'|'night';assist:boolean
  stopGuide:boolean;shake:boolean;reminders:boolean;mascon:'slider'|'buttons';powerKey:'down'|'up'
}
export const defaults:Preferences={muted:false,volume:.74,quality:'auto',light:'real',assist:false,stopGuide:true,
  shake:true,reminders:false,mascon:'slider',powerKey:'down'}
export function readPreferences(raw?:string|null):Preferences{
  try{
    const saved=JSON.parse((raw===undefined?localStorage.getItem('ts:prefs:v1'):raw)||'null')
    if(saved&&typeof saved==='object'&&!Array.isArray(saved)){
      // Preferences saved before the slider had buttons and a fixed ↑ / W for power.
      const legacy=!('mascon' in saved||'powerKey' in saved)&&Object.keys(defaults).some(k=>k in saved)
      return {...defaults,...saved,mascon:legacy||saved.mascon==='buttons'?'buttons':'slider',
        powerKey:legacy||saved.powerKey==='up'?'up':'down'}
    }
  }catch{}
  return {...defaults}
}
export const prefs=readPreferences()
export function savePrefs(){try{localStorage.setItem('ts:prefs:v1',JSON.stringify(prefs))}catch{}}
let timer=0
export function toast(message:string,duration=3100){
  const el=$('#toast')
  el.textContent=displayText(message);el.hidden=false
  window.clearTimeout(timer);timer=window.setTimeout(()=>el.hidden=true,duration)
}
