/** Shift reminders: what they say and when they fire. No platform code here, so it can be tested.
 *  The app re-plans every time it is opened or left, so someone who plays never sees one,
 *  and someone who stays away gets four and then silence. */
export type ReminderLanguage='ja'|'en'|'tr'
export type Reminder={id:number;at:Date;body:string}

const day=86400000
/** Days after the last visit. */
export const gaps=[3,7,11,15] as const
/** Local evening times, the hour people ride home. */
const times:readonly [number,number][]=[[18,30],[19,10],[18,45],[19,30]]

/** `{stop}` is a station on a line the free game can drive. */
export const texts:Record<ReminderLanguage,readonly string[]>={
  tr:[
    'Makinist değişimi zamanı. Tren peronda sizi bekliyor.',
    'Bu akşamki sefere makinist lazım. Kabine geçer misiniz?',
    '{stop} peronunda yolcular bekliyor. Kapıları siz açın.',
    'Vardiyanız başlıyor. İlk tren beş dakika sonra kalkıyor.',
    'Depodan bir tren çıkıyor ve kabini boş. Sefere çıkar mısınız?',
    'Hat sakin, sinyaller yeşil. Kısa bir sefer için iyi bir zaman.',
    'Durma çizgisini tam tutturmayı bir daha deneyin. Tren hazır.',
    '{stop} yönüne son sefer için makinist aranıyor.',
  ],
  en:[
    'Shift change. Your train is waiting at the platform.',
    'We need a driver for tonight\'s run. Ready to take the cab?',
    'Passengers are waiting at {stop}. The doors are yours to open.',
    'Your shift is starting. The first train leaves in five minutes.',
    'A train is leaving the depot with an empty cab. Will you take it out?',
    'The line is quiet and the signals are green. A good time for a short run.',
    'Have another go at stopping right on the line. The train is ready.',
    'Driver wanted for the last run toward {stop}.',
  ],
  ja:[
    '乗務交代の時間です。電車がホームで待っています。',
    '今夜の運転士を探しています。乗務できますか？',
    '{stop}でお客様がお待ちです。ドアを開けましょう。',
    'まもなく乗務開始です。始発は5分後に発車します。',
    '車庫から出る電車の運転台が空いています。運転しませんか？',
    '線路は空いていて、信号は青です。ひと区間どうですか。',
    '停止線ぴったりにもう一度挑戦しませんか。電車の準備はできています。',
    '{stop}方面の最終電車の運転士を募集しています。',
  ],
}
const stops:Record<ReminderLanguage,{tokyo:string;istanbul:string}>={
  tr:{tokyo:'Shibuya',istanbul:'Yenikapı'},
  en:{tokyo:'Shibuya',istanbul:'Yenikapı'},
  ja:{tokyo:'渋谷',istanbul:'イェニカプ'},
}

/** Four reminders counted from `now`. `turn` moves through the texts so the next plan starts on new ones. */
export function planReminders(now:Date,language:ReminderLanguage,istanbul:boolean,turn=0):Reminder[]{
  const list=texts[language],stop=stops[language][istanbul?'istanbul':'tokyo']
  return gaps.map((gap,i)=>{
    const at=new Date(now.getTime()+gap*day)
    at.setHours(times[i][0],times[i][1],0,0)
    return {id:i+1,at,body:list[(turn+i)%list.length].replace('{stop}',stop)}
  })
}
