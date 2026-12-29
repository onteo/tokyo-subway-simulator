const cities=['tokyo','istanbul','paris'] as const
export type CityName=typeof cities[number]
const known=(s:unknown):s is CityName=>cities.includes(s as CityName)
/** The city of the player's own time zone or region, so the first launch opens at home. */
export function homeCity(zone:string,languages:readonly string[]):CityName{
  if(zone==='Europe/Istanbul')return 'istanbul'
  if(zone==='Europe/Paris')return 'paris'
  if(zone==='Asia/Tokyo')return 'tokyo'
  const region=languages.map(l=>l.split('-')[1]?.toUpperCase()).find(Boolean)
  return region==='TR'?'istanbul':region==='FR'?'paris':'tokyo'
}
const recall=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}}
const keep=(key:string,value:string)=>{try{localStorage.setItem(key,value)}catch{/* private mode */}}
/** A city named in the address wins and is remembered. A bare address opens the city last
 *  played, or on the first launch the player's own. Trip links without a city stay in Tokyo. */
function choose():CityName{
  if(typeof location==='undefined')return 'tokyo'
  const params=new URLSearchParams(location.search),named=params.get('city')
  if(known(named)){keep('ts:city',named);return named}
  if(['line','from','dir','service','mode','stop'].some(k=>params.has(k)))return 'tokyo'
  const last=recall('ts:city')
  if(known(last))return last
  let zone=''
  try{zone=Intl.DateTimeFormat().resolvedOptions().timeZone}catch{/* unknown */}
  return homeCity(zone,typeof navigator==='undefined'?[]:navigator.languages??[navigator.language])
}
const chosen=choose()
/** Paris is the newest city: a dot marks the city button until the menu has been opened,
 *  and the menu marks Paris until it has been visited. */
if(chosen==='paris')keep('ts:seen:paris','1')
export const parisIsNew=()=>typeof location!=='undefined'&&chosen!=='paris'&&!recall('ts:seen:paris')
export const citiesUnseen=()=>parisIsNew()&&!recall('ts:seen:cities')
export const sawCities=()=>keep('ts:seen:cities','1')
export const istanbul=chosen==='istanbul'
export const paris=chosen==='paris'
/** A city with one playable line and the rest of its network drawn on the map. */
export const abroad=istanbul||paris
/** The playable line of such a city. */
export const cityLine=paris?'L6':'M1A'
export const cityLines=new Set(['M1A','L6'])
