/** Shared by the page, the development server and the HTML for link previews. */
export const pageMeta={
  ja:{
    title:'東京の地下鉄シミュレーター',
    description:'東京の地下鉄全13路線と方南町支線を乗客と運転士の視点で体験。WebGL 2対応のブラウザで遊べるシミュレーターです。',
    social:'運行マップで列車を選び、乗車も運転もできるブラウザシミュレーター。事業者名と路線名は架空です。鉄道事業者の公式・公認作品ではありません。',
    locale:'ja_JP',
    manifest:'manifest.webmanifest',
    loading:'読み込み中'
  },
  en:{
    title:'Tokyo Subway Simulator',
    description:'Ride or drive all 13 Tokyo subway lines in a WebGL 2 browser. Explore fictional railway brands and real stations.',
    social:'Pick a train on the map and ride as a passenger or take the controls. This independent simulator uses fictional operators and line names.',
    locale:'en_US',
    manifest:'manifest-en.webmanifest',
    loading:'Loading'
  },
  tr:{
    title:'Tokyo Metro Simülatörü',
    description:'Tokyo’nun 13 metro hattında yolcu ya da makinist ol. WebGL 2 destekli tarayıcıda çalışır; işletme adları kurgusal, istasyonlar gerçektir.',
    social:'Haritadan bir tren seç, yolcu olarak bin ya da kontrolü al. Bu bağımsız simülatör kurgusal işletme ve hat adları kullanır.',
    locale:'tr_TR',
    manifest:'manifest-tr.webmanifest',
    loading:'Yükleniyor'
  }
} as const

// The static index is written in Japanese. A language link gets its own words
// for previews and for the moment before the game starts.
export function pageHTML(shell:string,url:URL){
  const asked=url.searchParams.get('lang')?.toLowerCase()
  if(asked!=='en'&&asked!=='tr')return shell
  shell=shell.replace('<html lang="ja"','<html lang="'+asked+'"')
  for(const key of Object.keys(pageMeta.ja) as (keyof typeof pageMeta.ja)[]){
    shell=shell.replaceAll(pageMeta.ja[key],pageMeta[asked][key])
  }
  return shell
}
