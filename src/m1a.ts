import type {Line,Point,Dir} from './lines.ts'
import type {Track,Tracks} from './course.ts'
import {getTrainSpec} from './train/fleet.ts'

// Approximate station centres. Elevations and portal positions are illustrative.
export const stations:[string,number,number,number,string][]=[
 ['Yenikapı',41.0053,28.9516,-15,'M2 · Marmaray'],
 ['Aksaray',41.0111,28.9489,-11,'T1'],
 ['Emniyet-Fatih',41.01799,28.938766,-12,''],
 ['Topkapı-Ulubatlı',41.023592,28.930655,-10,'T4'],
 ['Bayrampaşa-Maltepe',41.0341,28.9202,0,''],
 ['Sağmalcılar',41.040908,28.907002,0,''],
 ['Kocatepe',41.048502,28.895719,0,''],
 ['Otogar',41.0389,28.8944,0,'M1B'],
 ['Terazidere',41.03056,28.89778,0,''],
 ['Davutpaşa-YTÜ',41.02028,28.90028,9,''],
 ['Merter',41.0075,28.89611,8,'Metrobüs'],
 ['Zeytinburnu',41.00222,28.88944,0,'T1 · Metrobüs'],
 ['Bakırköy-İncirli',40.99667,28.87472,-10,'M3 · Metrobüs'],
 ['Bahçelievler',40.99556,28.86361,-10,'Metrobüs'],
 ['Ataköy-Şirinevler',40.99139,28.84583,0,'Metrobüs'],
 ['Yenibosna',40.98972,28.83750,0,'M9 · Metrobüs'],
 ['DTM-İstanbul Fuar Merkezi',40.98639,28.82833,8,''],
 ['Atatürk Havalimanı',40.97944,28.82111,-12,'']
]
export const level=(i:number)=>stations[i][3]<0?'Underground':stations[i][3]>0?'Viaduct':'Surface'
const stops=stations.map(([name,lat,lon,,links],i)=>({name,en:name,code:'M1A'+String(i+1).padStart(2,'0'),x:(lon-28.9)*84000,y:(41.01-lat)*111150,d:0,note:level(i)+(links?' · '+links:'')}))
const path:Point[]=[]
let chain=0
// Cubic Hermite interpolation with a straight platform at each end of a bend.
const tangent=stops.map((_,i)=>{
 const a=stops[Math.max(0,i-1)],b=stops[Math.min(17,i+1)]
 const u=Math.atan2(b.y-a.y,b.x-a.x)
 return [Math.cos(u),Math.sin(u)]
})
function add(x:number,y:number){
 const last=path.at(-1)
 if(last)chain+=Math.hypot(last[0]-x,last[1]-y)
 path.push([x,y,chain])
}
for(let i=0;i<stops.length;i++){
 const a=stops[i],b=stops[i+1]
 add(a.x,a.y);a.d=chain
 if(!b)break
 const len=Math.hypot(a.x-b.x,a.y-b.y)*.35
 const [u,v]=tangent[i],[r,s]=tangent[i+1]
 for(let j=0;j<=64;j++){
  const t=j/64,k=1-t
  const bez=(x:number,y:number,m:number,n:number)=>k**3*(x+m*70)+3*k*k*t*(x+m*len)+3*k*t*t*(y-n*len)+t**3*(y-n*70)
  add(bez(a.x,b.x,u,r),bez(a.y,b.y,v,s))
 }
}
export const line:Line={name:'M1A',en:'Yenikapı – Atatürk Havalimanı',home:0,code:'M1A',operator:'Haliç Kent Metrosu',color:'#0087d5',ink:'#fff',model:'ABB',max:80,brake:3.5,accel:3.2,train:getTrainSpec('M1A'),length:chain,path,stops}
function track(dir:Dir):Track{
 const order=stops.map((_,i)=>i)
 if(dir<0)order.reverse()
 const dist=(d:number)=>dir===1?d:chain-d
 const rail:Track={path:(dir===1?path:path.slice().reverse()).map(([x,z,d])=>[x,z,dist(d)]),stops:[],zones:[],profile:[]}
 for(const [j,i] of order.entries()){
  const d=dist(stops[i].d),h=stations[i][3]
  const side=[0,1,3,7,12,13,17].includes(i)?-1:1
  rail.stops.push({i,d,src:stops[i].d,ground:.6,railZ:h,side,span:96,width:side===-1?8:5.8,layout:side===-1?'island':'side',platform:dir>0?'2':'1',level:level(i)})
  rail.profile.push([d,h,68])
  const last=rail.zones.at(-1)
  if(!last || last[1]!==Number(h<0)){
   const prev=j?rail.stops[j-1].d:0
   rail.zones.push([j?prev+(d-prev)*(h<0?.38:.62):0,h<0?1:0,80])
  }
 }
 return rail
}
export const tracks:Tracks={M1A:[track(1),track(-1)]}
