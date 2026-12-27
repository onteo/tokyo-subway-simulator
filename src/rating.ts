import {Capacitor} from '@capacitor/core'
import {fresh,shouldAskRating,type RatingState} from './rating-plan.ts'

/** The store's own star sheet (App Store, Google Play), asked for after a few rides and then weekly.
 *  The stores cap how often it shows (Apple: three times a year) and never show it to someone who rated.
 *  In the store apps; `?rating=1` reports the ask in a browser for testing. */
export const ratingNative=Capacitor.isNativePlatform()
export const ratingAvailable=ratingNative||(typeof location!=='undefined'&&new URLSearchParams(location.search).get('rating')==='1')
const key='ts:rating:v1'
const read=():RatingState=>{try{return {...fresh(),...JSON.parse(localStorage.getItem(key)||'{}')}}catch{return fresh()}}
const write=(state:RatingState)=>{try{localStorage.setItem(key,JSON.stringify(state))}catch{}}

export function countRide(){const state=read();state.rides++;write(state)}
/** Asks the store for its rating sheet when it is time. True when the ask was made. */
export async function offerRating(now=Date.now()){
  if(!ratingAvailable)return false
  const state=read()
  if(!shouldAskRating(state,now))return false
  state.asked=now;write(state)
  if(ratingNative){
    // The module, not the plugin: a Capacitor plugin is a proxy, and a promise that resolves to one never settles.
    try{const {AppReview}=await import('@capawesome/capacitor-app-review');await AppReview.requestReview()}catch{}
  }
  return true
}
