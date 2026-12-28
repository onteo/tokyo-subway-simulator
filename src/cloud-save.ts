import {Capacitor,registerPlugin} from '@capacitor/core'
import {keyFor,mergeSaved} from './records.ts'
import type {Network} from './lines.ts'

/** Keeps "My trips" in the player's own cloud account, so it follows them to a new phone and
 *  survives a reinstall: iCloud on iPhone and iPad, Play Games saved games on Android.
 *  Only in the store apps. Nothing is sent to our servers. */
type Cloud={
  get(options:{key:string}):Promise<{value:string|null}>
  set(options:{key:string;value:string}):Promise<void>
  remove(options:{key:string}):Promise<void>
}
const native=Capacitor.isNativePlatform()&&Capacitor.isPluginAvailable('CloudSave')
const cloud=native?registerPlugin<Cloud>('CloudSave'):undefined
let busy:Promise<void>=Promise.resolve()

/** Joins the phone's book with the cloud's and writes the result wherever it differs.
 *  Resolves to true when the phone's book changed. Never throws: without a cloud account,
 *  or offline, the game carries on with the book on the phone. */
export function syncRecords(net:Network,store:Pick<Storage,'getItem'|'setItem'>=localStorage):Promise<boolean>{
  if(!cloud)return Promise.resolve(false)
  const run=busy.then(async()=>{
    const key=keyFor(net),local=store.getItem(key)
    const remote=(await cloud.get({key})).value??null
    const joined=mergeSaved(net,local,remote)
    if(!joined)return false
    if(joined!==mergeSaved(net,remote,null))await cloud.set({key,value:joined})
    if(joined===mergeSaved(net,local,null))return false
    // Riding may have gone on while the cloud answered: join once more with what is there now.
    store.setItem(key,mergeSaved(net,store.getItem(key),joined)!)
    return true
  }).catch(()=>false)
  busy=run.then(()=>{})
  return run
}

/** A store for the record book that sends each change on to the cloud. */
export function cloudStore(net:Network):Pick<Storage,'getItem'|'setItem'|'removeItem'>|undefined{
  if(!cloud)return
  return {
    getItem:key=>localStorage.getItem(key),
    setItem:(key,value)=>{localStorage.setItem(key,value);void syncRecords(net)},
    // Resetting the book resets the saved copy too, or the next sync would bring it back.
    removeItem:key=>{localStorage.removeItem(key);busy=busy.then(()=>cloud.remove({key})).catch(()=>{})}
  }
}

/** Fetches the cloud's book at launch and whenever the app comes back to the front.
 *  The record book notices the change the next time it is read. */
export function watchCloud(net:Network){
  if(!cloud)return
  void syncRecords(net)
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void syncRecords(net)})
}
