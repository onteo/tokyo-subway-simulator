/** Turkish interface text, keyed by the English string it replaces. */
const words:Record<string,string>={
  // Map and header
  'Network map':'Ağ haritası','Service status':'Sefer durumu','Connecting':'Bağlanıyor','Language':'Dil','Main':'Ana menü',
  'Return to train':'Trene dön','Resume':'Devam','Back':'Geri','Full screen (F)':'Tam ekran (F)','Toggle sound (M)':'Sesi aç/kapat (M)',
  'Settings':'Ayarlar','How to play':'Nasıl oynanır','Find a station or line':'İstasyon veya hat ara','Train list':'Tren listesi',
  'Map layers':'Harita katmanları','Center on selection':'Seçime ortala','Show all lines':'Tüm hatları göster','Zoom in':'Yakınlaştır',
  'Zoom out':'Uzaklaştır','Credits':'Kaynaklar','Choose a line':'Hat seç','Live (interpolated)':'Canlı (hesaplanan)','Estimated':'Tahmini',
  'Preparing train':'Tren hazırlanıyor','Cancel':'Vazgeç','Close':'Kapat','Lines':'Hatlar','Stations':'İstasyonlar','Loading':'Yükleniyor',
  'Tokyo subway network map':'Tokyo metro ağı haritası','Tokyo subway map. Select a station or train.':'Tokyo metro haritası. Bir istasyon veya tren seç.',
  'İstanbul metro network':'İstanbul metro ağı','İstanbul metro map. Select a station or train.':'İstanbul metro haritası. Bir istasyon veya tren seç.',
  'TOKYO SUBWAY':'TOKYO METRO','SIMULATOR':'SİMÜLATÖRÜ','Status':'Durum','Offline':'Çevrimdışı','Simulated':'Simülasyon','LIVE':'CANLI',
  'Live data unavailable':'Canlı veri yok','Unmute (M)':'Sesi aç (M)','Mute (M)':'Sesi kapat (M)','Your train':'Trenin',
  'Unable to load the map. Check your connection and reload the page.':'Harita yüklenemedi. Bağlantını denetleyip sayfayı yenile.',
  // Line card
  'Collapse train panel':'Tren panelini kapat',' train':' treni',' cars':' vagon','Pick a train on this line':'Bu hattaki bir treni seç',
  'Pick train':'Tren seç','From':'Kalkış','To':'Varış','At':'Durak','Reverse direction':'Yönü değiştir','Ride':'Yolcu ol','Drive':'Makinist ol',
  'Playable':'Oynanabilir','Map only':'Yalnızca harita','Normal':'Normal','Alert':'Uyarı','Stale':'Eski','Ended':'Bitti','No data':'Veri yok',
  'Train tracking ended. You can start a new trip from this station.':'Tren izleme sona erdi. Bu istasyondan yeni bir yolculuk başlatabilirsin.',
  'This train has reached its last stop. Start a new trip from here.':'Bu tren son durağına vardı. Buradan yeni bir yolculuk başlat.',
  'Train list updated':'Tren listesi güncellendi','Sound off':'Ses kapalı','Train sounds on':'Tren sesleri açık',
  'Full screen is unavailable in this browser.':'Bu tarayıcıda tam ekran kullanılamıyor.',
  // Layers
  'Selected line only':'Yalnızca seçili hat','City map':'Şehir haritası','Station names':'İstasyon adları','Trains':'Trenler','All':'Tümü',
  'Live':'Canlı','Off':'Kapalı','On':'Açık','Show whole line':'Hattın tamamını göster',
  // Search and lists
  'Search stations and lines':'İstasyon ve hat ara','Major stations':'Başlıca istasyonlar','No matching stations or lines.':'Eşleşen istasyon veya hat yok.',
  ' · Starting station':' · Başlangıç istasyonu','Choose a direction':'Yön seç','Change starting station':'Başlangıç istasyonunu değiştir',
  ' tracked':' izleniyor','Service ended':'Sefer bitti','No position data':'Konum verisi yok','Last checked ':'Son denetim ',
  'Checking connection…':'Bağlantı denetleniyor…','Refresh':'Yenile','Data sources and estimates':'Veri kaynakları ve tahminler',' min':' dk',
  '· Final stop':'· Son durak',' · Stopped':' · Duruyor','Filter trains by line':'Trenleri hatta göre süz',
  'Timetable estimate':'Tarife tahmini','Frequency estimate':'Sıklık tahmini',
  'We interpolate train positions from reports at and between stations.':'Tren konumları, istasyonlarda ve istasyonlar arasında gelen bildirimlerden hesaplanır.',
  'Train positions are estimated from published timetables.':'Tren konumları yayımlanan tarifelerden tahmin edilir.',
  'Operator and line names are fictional. Service updates and train positions come from separate feeds. Check official notices for delays and suspensions.':
    'İşletme ve hat adları kurgusaldır. Sefer bildirimleri ve tren konumları ayrı kaynaklardan gelir. Gecikme ve kesintiler için resmî duyurulara bak.',
  'No trains are available right now. Choose a starting station to ride or drive.':'Şu anda uygun tren yok. Yolcu ya da makinist olmak için bir başlangıç istasyonu seç.',
  'Estimates use service frequencies and historical statistics. Train numbers and positions differ from actual services.':
    'Tahminler sefer sıklığına ve geçmiş istatistiklere dayanır. Tren numaraları ve konumları gerçek seferlerden farklıdır.',
  'Toward Shinjuku-nishiguchi':'Shinjuku-nishiguchi yönü','Toward Shinjuku and Hikarigaoka':'Shinjuku ve Hikarigaoka yönü',
  'via Shinjuku-nishiguchi':'Shinjuku-nishiguchi üzerinden','toward Hikarigaoka':'Hikarigaoka yönü',
  // Settings
  'Volume':'Ses düzeyi','Sound':'Ses','Graphics':'Grafik','Auto':'Otomatik','High':'Yüksek','Low':'Düşük','Outdoor lighting':'Dış ışık',
  'Tokyo time':'Tokyo saati','İstanbul time':'İstanbul saati','Day':'Gündüz','Dusk':'Akşam','Night':'Gece','Camera shake':'Kamera sarsıntısı',
  'Brake assist in Drive mode':'Sürüşte fren desteği','Data sources and licenses':'Veri kaynakları ve lisanslar',
  'Brake assist slows the train before curves and stations. You still control departures, power and doors.':
    'Fren desteği, virajlardan ve istasyonlardan önce treni yavaşlatır. Kalkış, güç ve kapılar yine sende.',
  'Stopping line in Drive mode':'Sürüşte duruş çizgisi',
  'While you brake, a yellow line on the track shows where the front of the train will stop.':
    'Fren yaparken raylardaki sarı çizgi, trenin önünün duracağı yeri gösterir.',
  // Help
  'Plan a trip':'Yolculuğu planla','Follow a live train':'Canlı bir treni izle','Take a screenshot':'Ekran görüntüsü al','Drag / scroll':'Sürükle / kaydır',
  'About the data':'Veriler hakkında','About the simulator':'Simülatör hakkında','Service information':'Sefer bilgisi',
  'Tracks, stations and maps':'Hatlar, istasyonlar ve haritalar','Art, audio and software':'Görsel, ses ve yazılım',
  'Choose a line or a station on the map, then set your starting station and direction. To board a train already in service, select an arrow on the map or open the Train list. Once you board, the simulator takes over.':
    'Haritadan bir hat veya istasyon seç, sonra başlangıç istasyonunu ve yönü belirle. Seferdeki bir trene binmek için haritadaki bir oku seç ya da Tren listesini aç. Bindikten sonra yolculuğu simülatör yürütür.',
  'The train stops automatically at each scheduled stop. Drag to look around. Switch between Cab, Interior, Window, Exterior and Front views. In Interior view, use the arrows at the top right to change cars. Select Sit to take a seat, or walk with W, A, S and D while standing.':
    'Tren her tarifeli durakta kendiliğinden durur. Çevrene bakmak için sürükle. Kabin, İç mekân, Pencere, Dış ve Ön görünümleri arasında geç. İç mekân görünümünde sağ üstteki oklarla vagon değiştir. Oturmak için Otur’u seç ya da ayaktayken W, A, S ve D ile yürü.',
  'When you ride a live train at 1× speed, position reports help the simulator adjust cruising speed and time at stations. If the feed drops out or the two positions drift too far apart, the ride continues independently.':
    'Canlı bir trene 1× hızda bindiğinde konum bildirimleri, simülatörün seyir hızını ve istasyonda bekleme süresini ayarlamasına yardım eder. Veri kesilirse ya da iki konum birbirinden çok uzaklaşırsa yolculuk bağımsız sürer.',
  'Operator names, line names and symbols are fictional. Press H or select the eye icon to hide the controls. Select the eye icon to bring them back.':
    'İşletme adları, hat adları ve simgeler kurgusaldır. Denetimleri gizlemek için H’ye bas ya da göz simgesini seç. Geri getirmek için göz simgesini seç.',
  'Close the doors and wait for the cab display to read “Closed”. Apply power, then coast when you reach the target speed. Slow down as the target speed drops. Look for the black STOP sign with a colored stripe. The distance beside the station name counts down to your stopping point. Stop within 1.25 m of it, then open the doors.':
    'Kapıları kapat ve kabin ekranında “Kapalı” yazmasını bekle. Güç ver, hedef hıza ulaşınca boşa al. Hedef hız düştükçe yavaşla. Renkli şeritli siyah DUR levhasını ara. İstasyon adının yanındaki mesafe, durma noktasına kadar geri sayar. 1,25 m içinde dur, sonra kapıları aç.',
  'While you learn to drive, try Brake assist in Settings. If you overshoot the marker, choose Adjust stop.':
    'Sürmeyi öğrenirken Ayarlar’dan Fren desteğini dene. İşareti geçersen Duruşu düzelt’i seç.',
  'This independent simulator has no affiliation with any railway operator. It uses fictional operators, line names and symbols. Station names and routes follow Tokyo’s subway network. These credits use the official names of data providers and sources.':
    'Bu bağımsız simülatörün hiçbir demiryolu işletmesiyle bağlantısı yoktur. Kurgusal işletme, hat adı ve simgeler kullanır. İstasyon adları ve güzergâhlar Tokyo metro ağını izler. Bu künyede veri sağlayıcıların ve kaynakların resmî adları kullanılır.',
  'The simulation uses mapped track lengths for each direction. Route information uses official distances. Station interiors, platforms, trains and sounds are original recreations based on public sources. Through trains run as far as the subway boundary. Cars are numbered from the front in the direction of travel.':
    'Simülasyon, her yön için haritalanmış hat uzunluklarını kullanır. Güzergâh bilgisi resmî mesafelere dayanır. İstasyon içleri, peronlar, trenler ve sesler, açık kaynaklara dayanan özgün canlandırmalardır. Aktarmasız trenler metro sınırına kadar gider. Vagonlar gidiş yönünde önden numaralanır.',
  'This simulator is unofficial. For real journeys, check the operators’ travel and service information.':
    'Bu simülatör resmî değildir. Gerçek yolculuklar için işletmelerin yolculuk ve sefer bilgilerine bak.',
  // Loading and errors
  'Loading tracks':'Hat yükleniyor','Loading track and materials':'Hat ve malzemeler yükleniyor','Lighting and materials · ':'Işık ve malzemeler · ','Lighting and materials':'Işık ve malzemeler',
  'Setting up trains and platforms':'Trenler ve peronlar kuruluyor','Preparing lights and reflections':'Işıklar ve yansımalar hazırlanıyor',
  'Audio couldn’t start. Check your sound settings.':'Ses başlatılamadı. Ses ayarlarını denetle.',
  '3D rendering stopped. If you can’t resume, lower the graphics quality in Settings and restart your trip.':
    '3B çizim durdu. Devam edemiyorsan Ayarlar’dan grafik kalitesini düşür ve yolculuğu yeniden başlat.',
  'Unable to load the 3D scene. Check your connection and WebGL 2 support.':'3B sahne yüklenemedi. Bağlantını ve WebGL 2 desteğini denetle.',
  // In-game display
  'Cab':'Kabin','Interior':'İç mekân','Window':'Pencere','Exterior':'Dış','Front':'Ön','Platform':'Peron','Road':'Yol',
  '3D subway simulator':'3B metro simülatörü','Show HUD':'Göstergeleri göster','Stops and current position (L)':'Duraklar ve bulunduğun yer (L)',
  'Next':'Sonraki','Simulation speed (T)':'Simülasyon hızı (T)','Pause (P)':'Duraklat (P)','Toggle HUD (H)':'Göstergeleri aç/kapat (H)',
  'Menu (Esc)':'Menü (Esc)','Show my position on the network map (G)':'Konumumu ağ haritasında göster (G)','Previous car':'Önceki vagon',
  'Next car':'Sonraki vagon','Sit':'Otur','Stand':'Ayağa kalk','Switch between riding and driving (C)':'Yolcu ve makinist arasında geç (C)',
  'Reduce power or increase braking (↓ / S)':'Gücü azalt veya freni artır (↓ / S)','Brake':'Fren','Coast (N)':'Boşta (N)','Coast':'Boşta',
  'Reduce braking or increase power (↑ / W)':'Freni azalt veya gücü artır (↑ / W)','Power':'Güç','Emergency brake (B)':'İmdat freni (B)',
  'Emergency':'İmdat','Brake assist':'Fren desteği','Brake assist on':'Fren desteği açık','Brake assist off':'Fren desteği kapalı',
  'Toggle live position updates':'Canlı konum güncellemelerini aç/kapat','Riding':'Yolcu','Driving':'Makinist','Adjusted':'Düzeltildi',
  'Last stop':'Son durak','Arriving':'Yaklaşıyor','Arrived':'Varıldı','Next · ':'Sonraki · ','Braking':'Fren','Auto braking':'Otomatik fren',
  'Automatic':'Otomatik','Manual':'Elle',' · right':' · sağ',' · left':' · sol','Adjust your stopping position':'Durma konumunu düzelt',
  'Close the doors to depart':'Kalkmak için kapıları kapat','Doors closing':'Kapılar kapanıyor','Apply power to depart':'Kalkmak için güç ver',
  'Open the doors':'Kapıları aç','View stops':'Durakları gör','Awaiting live position':'Canlı konum bekleniyor','Live position off':'Canlı konum kapalı',
  'Adjust stop':'Duruşu düzelt','Close doors':'Kapıları kapat','Doors locked':'Kapılar kilitli','Closing doors':'Kapılar kapanıyor',
  'Opening doors':'Kapılar açılıyor','Open doors':'Kapıları aç','Doors open':'Kapılar açık','Doors closed':'Kapılar kapalı',' (Space)':' (Boşluk)',
  'Free play':'Serbest sürüş',' cars · ':' vagon · ','Stopped':'Duruyor','Departed':'Kalktı','Next stop':'Sonraki durak','en-US':'tr-TR',
  'traveled':'yol alındı','Back to trip':'Yolculuğa dön','Paused':'Duraklatıldı','Distance':'Mesafe','Elapsed time':'Geçen süre',
  'Avg. stop score':'Ort. duruş puanı','Stops made':'Durulan durak','Start the return trip':'Dönüş yolculuğunu başlat','Resume trip':'Yolculuğa devam et',
  'Restart trip':'Yolculuğu baştan başlat','Back to network map':'Ağ haritasına dön','Toggle sound':'Sesi aç/kapat','Toggle fullscreen':'Tam ekranı aç/kapat',
  'Target':'Hedef','Braking distance':'Fren mesafesi','Elevation profile':'Yükseklik profili','Est. grade':'Tahmini eğim',
  'Approximate · vertical scale exaggerated':'Yaklaşık · dikey ölçek abartılı','Speed limit (km/h)':'Hız sınırı (km/sa)',
  'Station elevations and estimated grade. The vertical scale is exaggerated.':'İstasyon yükseklikleri ve tahmini eğim. Dikey ölçek abartılıdır.',
  'Ready to depart':'Kalkışa hazır','In motion':'Hareket hâlinde','Doors opening':'Kapılar açılıyor','Overshot stop':'Durak geçildi',
  'Open or close doors':'Kapıları aç veya kapat','More power':'Daha çok güç','More braking':'Daha çok fren',
  'Emergency brake':'İmdat freni','Change view':'Görünümü değiştir','Look around or zoom':'Çevrene bak veya yakınlaştır','Reset view':'Görünümü sıfırla',
  'Switch between Ride and Drive':'Yolcu ve makinist arasında geç','Change simulation speed':'Simülasyon hızını değiştir',
  'Stops and elevation profile':'Duraklar ve yükseklik profili','Toggle network map':'Ağ haritasını aç/kapat','Pause or resume':'Duraklat veya sürdür',
  'Toggle HUD':'Göstergeleri aç/kapat','Mute or unmute':'Sesi kapat veya aç','Full screen':'Tam ekran','Toggle full screen':'Tam ekranı aç/kapat',
  // Cab
  'Both open':'İkisi açık','Left open':'Sol açık','Right open':'Sağ açık','AT':'DURAK','NEXT':'SONRAKİ',
  'ON':'AÇIK','OFF':'KAPALI','FWD     OFF     REV':'İLERİ   KAPALI   GERİ','STOP    ACK    START':'DUR    ONAY    KALK','CHECK DOORS':'KAPILARI KONTROL ET',
  'CAR NUMBER':'ARAÇ NO','CHECK GAUGES & ROUTE':'GÖSTERGE VE YOLU KONTROL ET','STOP        RUN':'DUR        SEYİR',
  'START     NEUTRAL     ON':'KALKIŞ     BOŞ     AÇIK','POINT & CALL':'GÖSTER VE SÖYLE','Check doors and route':'Kapıları ve yolu kontrol et',
  'LIMIT':'LİMİT','NOTCH':'KADEME','BRAKE':'FREN','POWER':'GÜÇ','COAST':'BOŞTA','Train status':'Tren durumu',
  'HEADLIGHTS':'FARLAR','LIGHTS':'IŞIKLAR','FAN':'FAN','COOL':'SOĞUTMA','HEAT':'ISITMA','PA':'ANONS','BUZZER':'ZİL','HORN':'KORNA',
  'DOORS':'KAPILAR','NORMAL':'NORMAL','REGEN':'REJEN.','EMERGENCY':'İMDAT','Lights':'Işıklar','Headlights':'Farlar','Markers':'İşaret',
  'Destination':'Varış','Info':'Bilgi','Equip.':'Donanım','A/C':'Klima','Guide':'Kılavuz','Setup':'Ayar','Closed':'Kapalı','Open':'Açık',
  // Services and notices
  'Local':'Tüm duraklar','Express':'Ekspres','Limited Express':'Sınırlı ekspres','Rapid':'Hızlı','Semi-Express':'Yarı ekspres',
  'Service type unavailable':'Sefer türü bilinmiyor','No service information':'Sefer bilgisi yok','Last report out of date':'Son bildirim eski',
  'Service has ended for the day':'Bugünkü seferler bitti','No delays of 15 minutes or more reported':'15 dakika ve üzeri gecikme bildirilmedi',
  'Normal service':'Normal sefer','No current service information':'Güncel sefer bilgisi yok','Service has resumed':'Seferler yeniden başladı',
  'Through service suspended':'Aktarmasız seferler durduruldu','Some trains cancelled':'Bazı seferler iptal',
  'Service suspended on the entire line':'Hattın tamamında seferler durdu','Service suspended on part or all of the line':'Hattın bir bölümünde veya tamamında seferler durdu',
  'Trains are turning back early':'Trenler erken dönüyor','Delays reported':'Gecikme bildirildi','Service changes in effect':'Sefer düzeni değişti',
  'Service alert · Check the operator’s latest notice':'Sefer uyarısı · İşletmenin son duyurusuna bak',
  // İstanbul
  'M1A Airport Line':'M1A Hattı','İstanbul Metro':'İstanbul Metrosu','Haliç City Metro':'Haliç Kent Metrosu','Underground':'Yer altı','Surface':'Yüzey','Viaduct':'Viyadük',
  'Sea of Marmara':'Marmara Denizi','Golden Horn':'Haliç','Bosphorus':'Boğaziçi','Historic Peninsula':'Tarihî Yarımada',
  'Belgrad Forest':'Belgrad Ormanı','Princes’ Islands':'Adalar','Lake Küçükçekmece':'Küçükçekmece Gölü'
}
const patterns:[RegExp,string][]=[
  [/^(.+) Line$/,'$1 Hattı'],[/^(.+) Series$/,'$1 Serisi'],[/^(.+) Station$/,'$1 İstasyonu'],
  [/^(Underground|Surface|Viaduct)( · .+)?$/,'']
]
export function turkish(en:string):string{
  const exact=words[en]
  if(exact!==undefined)return exact
  for(const [pattern,to] of patterns){
    const match=pattern.exec(en)
    if(!match)continue
    // Station notes: level, then the connections unchanged.
    if(!to)return words[match[1]]+(match[2]??'')
    return en.replace(pattern,to)
  }
  return en
}
