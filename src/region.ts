const chosen=typeof location!=='undefined'?new URLSearchParams(location.search).get('city'):null
export const istanbul=chosen==='istanbul'
export const paris=chosen==='paris'
/** A city with one playable line and the rest of its network drawn on the map. */
export const abroad=istanbul||paris
/** The playable line of such a city. */
export const cityLine=paris?'L6':'M1A'
export const cityLines=new Set(['M1A','L6'])
