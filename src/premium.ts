import {Capacitor} from '@capacitor/core'
import {destIndex,type Journey} from './lines.ts'

/** Free and Premium. The free game has two Tokyo lines and three-stop rides on
 *  İstanbul's M1A; one purchase opens every line, whole-line rides and the
 *  premium features added later. The web build stays open as the demo. */
export const productId='com.onteo.metrosimulator.premium'
export const freeLines:ReadonlySet<string>=new Set(['G','M'])
export const trialStops=3
/** Features that Premium will carry as they are built. */
export type Feature='night-rain'|'special-trains'

const key='ts:premium'
const params=typeof location==='undefined'?new URLSearchParams():new URLSearchParams(location.search)
/** Inside the store apps the page has no public address, so there is no link to hand out. */
export const native=Capacitor.isNativePlatform()
/** Limits apply in the store apps; `?paywall=1` turns them on in a browser for testing. */
export const gated=native||params.get('paywall')==='1'
let owned=false
try{owned=localStorage.getItem(key)==='1'}catch{}
const listeners=new Set<()=>void>()
export const onPremiumChange=(listener:()=>void)=>{listeners.add(listener);return ()=>listeners.delete(listener)}
function set(value:boolean){
  if(owned===value)return
  owned=value
  try{value?localStorage.setItem(key,'1'):localStorage.removeItem(key)}catch{}
  listeners.forEach(listener=>listener())
}
export const isPremium=()=>!gated||owned
export const lineLocked=(code:string)=>!isPremium()&&code!=='M1A'&&code!=='L6'&&!freeLines.has(code)
export const featureLocked=(_feature:Feature)=>!isPremium()
/** A free ride on M1A or Line 6 ends three stops on, whether it starts at a platform or
 *  aboard a train picked from the map; Premium runs to the end of the service. */
export function fairJourney(plan:Journey):Journey{
  // A plan kept from before the purchase loses its short end.
  if(isPremium())return plan.last===undefined?plan:{...plan,last:undefined}
  return shortened(plan)
}
/** The trial rule on its own, apart from who owns what. */
export function shortened(plan:Journey):Journey{
  if(plan.line.code!=='M1A'&&plan.line.code!=='L6')return plan
  const end=destIndex(plan),last=plan.start+plan.dir*trialStops
  return (plan.dir>0?last<end:last>end)?{...plan,last}:plan.last===undefined?plan:{...plan,last:undefined}
}

const store=()=>import('@capgo/native-purchases')
/** Ask the store what this account owns. The saved flag only bridges the moment before the answer. */
export async function refreshPremium(){
  if(!native)return
  try{
    const {NativePurchases,PURCHASE_TYPE}=await store()
    const {purchases}=await NativePurchases.getPurchases({productType:PURCHASE_TYPE.INAPP,onlyCurrentEntitlements:true})
    set(purchases.some(p=>p.productIdentifier===productId&&(p.purchaseState===undefined||p.purchaseState==='1')))
  }catch(error){console.warn('Premium status unavailable',error instanceof Error?error.message:error)}
}
/** The localized price from the store, or nothing when there is no store to ask. */
export async function premiumPrice():Promise<string|undefined>{
  if(!native)return
  try{
    const {NativePurchases,PURCHASE_TYPE}=await store()
    const {products}=await NativePurchases.getProducts({productIdentifiers:[productId],productType:PURCHASE_TYPE.INAPP})
    return products[0]?.priceString
  }catch{return}
}
export type Outcome='owned'|'cancelled'|'unavailable'
export async function buyPremium():Promise<Outcome>{
  if(!native)return 'unavailable'
  try{
    const {NativePurchases,PURCHASE_TYPE}=await store()
    const bought=await NativePurchases.purchaseProduct({productIdentifier:productId,productType:PURCHASE_TYPE.INAPP,quantity:1})
    if(bought.productIdentifier!==productId)return 'cancelled'
    set(true);return 'owned'
  }catch(error){
    const text=error instanceof Error?error.message:String(error)
    return /cancel/i.test(text)?'cancelled':'unavailable'
  }
}
export async function restorePremium():Promise<Outcome>{
  if(!native)return 'unavailable'
  try{
    const {NativePurchases}=await store()
    await NativePurchases.restorePurchases();await refreshPremium()
    return owned?'owned':'cancelled'
  }catch{return 'unavailable'}
}

/** Advertising hooks. No ad library ships yet: both report that nothing was shown,
 *  so callers already behave correctly on the day a network is wired in here. */
export const ads={
  enabled:false,
  /** A rewarded video for one ride on a locked line. Resolves true when the reward is earned. */
  async rewarded(_placement:'locked-line'):Promise<boolean>{return false},
  /** A full-screen break after a finished ride, never for Premium owners. */
  async interstitial(_placement:'ride-end'):Promise<void>{},
}
