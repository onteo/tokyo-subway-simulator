import {Capacitor} from '@capacitor/core'
import {currentLanguage,tr} from './i18n.ts'
import {istanbul} from './region.ts'
import {prefs,savePrefs} from './ui.ts'
import {planReminders,gaps} from './reminder-plan.ts'

/** Shift reminders in the store apps: local notifications the phone schedules itself,
 *  so nothing leaves the device. See reminder-plan.ts for the texts and the timing. */
/** In the store apps; `?reminders=1` shows the offer and the switch in a browser for testing. */
export const remindersAvailable=Capacitor.isNativePlatform()||(typeof location!=='undefined'&&new URLSearchParams(location.search).get('reminders')==='1')
const askedKey='ts:reminders:asked',turnKey='ts:reminders:turn'
// The module, not the plugin: a Capacitor plugin is a proxy, and a promise that resolves to one never settles.
const plugin=()=>import('@capacitor/local-notifications')
const ids=gaps.map((_,i)=>({id:i+1}))

/** Replace whatever is pending with a fresh plan counted from now. Called when the app opens and when it is left. */
export async function armReminders(){
  if(!remindersAvailable)return
  try{
    const {LocalNotifications:notes}=await plugin()
    await notes.cancel({notifications:ids})
    if(!prefs.reminders||(await notes.checkPermissions()).display!=='granted')return
    let turn=0
    try{turn=Number(localStorage.getItem(turnKey))||0;localStorage.setItem(turnKey,String((turn+1)%8))}catch{}
    await notes.schedule({notifications:planReminders(new Date(),currentLanguage(),istanbul,turn).map(r=>({
      id:r.id,title:'MetroShift',body:r.body,
      // Inexact on Android: a reminder a few minutes late is fine and needs no alarm permission.
      schedule:{at:r.at,allowWhileIdle:false,isExactNotification:false},
    }))})
  }catch(error){console.warn('reminders',error)}
}
/** Turn reminders on, asking the system for permission. False when the player or the phone says no. */
export async function enableReminders(){
  if(!remindersAvailable)return false
  try{
    const {LocalNotifications:notes}=await plugin()
    let state=(await notes.checkPermissions()).display
    if(state!=='granted')state=(await notes.requestPermissions()).display
    prefs.reminders=state==='granted'
  }catch{prefs.reminders=false}
  savePrefs()
  await armReminders()
  return prefs.reminders
}
export async function disableReminders(){
  prefs.reminders=false;savePrefs()
  await armReminders()
}
/** True once, after the first ride: the moment to offer reminders. */
export function shouldOfferReminders(){
  if(!remindersAvailable||prefs.reminders)return false
  try{
    if(localStorage.getItem(askedKey))return false
    localStorage.setItem(askedKey,'1')
  }catch{return false}
  return true
}
export const reminderOffer=()=>({
  title:tr('乗務のお知らせ','Shift reminders','Vardiya hatırlatması'),
  body:tr('数日運転していないとき、次の乗務をお知らせします。週に2回までで、設定からいつでも止められます。','When you have not driven for a few days, we can tell you your next shift is due. At most twice a week, and you can turn it off in Settings.','Birkaç gün sefere çıkmadığınızda sıradaki vardiyanızı haber verelim mi? Haftada en çok iki bildirim gelir, Ayarlar\'dan kapatabilirsiniz.'),
  yes:tr('お知らせを受け取る','Remind me','Haber ver'),
  no:tr('今はしない','Not now','Şimdi değil'),
  denied:tr('通知は端末の設定でオフになっています','Notifications are turned off in your phone\'s settings','Bildirimler telefonun ayarlarında kapalı'),
  on:tr('乗務のお知らせをオンにしました','Shift reminders are on','Vardiya hatırlatması açıldı'),
})
