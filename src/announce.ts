import type { Stop } from './lines.ts'

// Lines with recorded next-station announcements in public/audio/voice/<line>/<stop code>.mp3.
const voiced = new Set(['M1A', 'L6', ...'GMHTCYZNFAISE', 'Mb'])
const tracks = ['night.mp3', 'calm.mp3']

async function clip(ctx:AudioContext, path:string, signal?:AbortSignal) {
  const response = await fetch('./audio/' + path, { signal })
  const data = await response.arrayBuffer()
  // An app web view reports status 0 for a bundled file, so judge by the bytes.
  if (!data.byteLength) throw Error(path + ' HTTP ' + response.status)
  return ctx.decodeAudioData(data)
}

/** Next-station announcements through the car's speakers: a chime, then the
 *  local language, then English at interchanges and the last station.
 *  Paris has no chime and says nothing on leaving: the name is called once, rising,
 *  as the train runs in, and once more, falling, as it stops. */
export class Announcer {
  private readonly abort = new AbortController()
  private readonly out?:GainNode
  private chime?:Promise<AudioBuffer>
  private timer = 0
  private named = ''
  private playing:AudioBufferSourceNode[] = []

  constructor(private ctx:AudioContext | undefined, private line:string) {
    if (!ctx || !voiced.has(line)) return
    // A band-limited, lightly compressed voice sits in the mix like a ceiling speaker.
    const high = new BiquadFilterNode(ctx, { type:'highpass', frequency:320 })
    const low = new BiquadFilterNode(ctx, { type:'lowpass', frequency:3900 })
    const squeeze = new DynamicsCompressorNode(ctx, { threshold:-22, ratio:3, attack:.005, release:.2 })
    this.out = new GainNode(ctx, { gain:0 })
    high.connect(low).connect(squeeze).connect(this.out).connect(ctx.destination)
    this.entry = high
    // İstanbul has its own five-note chime.
    this.chime = clip(ctx, line === 'M1A' ? 'voice/M1A/chime.mp3' : 'voice/chime.mp3', this.abort.signal)
    this.chime.catch(() => {})
  }
  private entry?:AudioNode

  /** Heard at full level inside the car and faintly from outside. */
  level(volume:number, inside:boolean) {
    if (this.out && this.ctx) this.out.gain.setTargetAtTime(volume * (inside ? .85 : .18), this.ctx.currentTime, .08)
  }
  private notice = ''
  /** After departure: the next station, with interchanges and the English part.
   *  On the M1A the route is read first on leaving Yenikapı, and now and then a
   *  courtesy notice follows the station, never the same one twice running. */
  next(stop:Stop, from?:Stop) {
    this.named = ''
    if (this.line === 'L6') return
    const files = [stop.code]
    let extra = ''
    if (this.line === 'M1A' && from) {
      if (from.code === 'M1A01') files.unshift('route')
      else if (Math.random() < .3) extra = this.notice = this.notice === 'doors' ? 'priority' : this.notice === 'priority' ? 'doors' : Math.random() < .5 ? 'doors' : 'priority'
    }
    this.say(files, true, 3.5, extra)
  }
  /** On the approach, after a chime: the station's name. */
  approach(stop:Stop) {
    if (this.line === 'L6') this.say([stop.code + '-a'], false, 0)
    else this.say([stop.code + '-n'], true, 0)
  }
  /** As the doors open: the station's name again, and in Paris the word that the train ends here. */
  arrived(stop:Stop, last = false) {
    // Once a stop: reopening the doors at the same platform says nothing more.
    if (this.named === stop.code) return
    this.named = stop.code
    this.say(this.line === 'L6' && last ? [stop.code + '-n', 'terminus'] : [stop.code + '-n'], false, .2)
  }
  /** Plays the clips one after another, each behind the chime when `bell` is set.
   *  `extra` is added only after a short station call, so it ends well before the next platform. */
  private say(files:string[], bell:boolean, after:number, extra = '') {
    const { ctx, entry } = this
    if (!ctx || !entry || !this.chime) return
    this.silence()
    const load = (file:string) => {
      const voice = clip(ctx, `voice/${this.line}/${file}.mp3`, this.abort.signal)
      voice.catch(() => {})
      return voice
    }
    const voices = files.map(load), more = extra ? load(extra) : undefined
    this.timer = window.setTimeout(async () => {
      try {
        const tone = await this.chime!, clips = await Promise.all(voices)
        if (more && clips.every(words => words.duration < 6)) clips.push(await more)
        if (this.abort.signal.aborted || ctx.state === 'closed') return
        let at = ctx.currentTime + .05
        for (const words of clips) {
          for (const buffer of bell ? [tone, words] : [words]) {
            const source = new AudioBufferSourceNode(ctx, { buffer })
            source.connect(entry); source.start(at)
            this.playing.push(source)
            at += buffer.duration + .25
          }
          at += this.line === 'L6' ? .35 : .9
        }
      } catch (error) {
        if (!this.abort.signal.aborted) console.warn('Announcement unavailable', error instanceof Error ? error.message : error)
      }
    }, after * 1000)
  }
  private silence() {
    clearTimeout(this.timer)
    for (const source of this.playing) { try { source.stop() } catch { /* not started */ } source.disconnect() }
    this.playing.length = 0
  }
  dispose() {
    this.abort.abort(); this.silence()
    this.out?.disconnect(); this.ctx = undefined
  }
}

/** Passengers talking somewhere down the car, heard from a seat or by the window and never in
 *  the cab. It comes and goes: a few minutes of talk, a quiet car, another group. The two
 *  loops are generated walla with no words to follow. */
export class Murmur {
  private readonly abort = new AbortController()
  private readonly out?:GainNode
  private readonly swell?:GainNode
  private loops?:Promise<AudioBuffer[]>
  private source?:AudioBufferSourceNode
  private timer = 0
  private heard = false

  constructor(private ctx:AudioContext | undefined) {
    if (!ctx) return
    const high = new BiquadFilterNode(ctx, { type:'highpass', frequency:190 })
    const low = new BiquadFilterNode(ctx, { type:'lowpass', frequency:3300 })
    this.swell = new GainNode(ctx, { gain:0 })
    this.out = new GainNode(ctx, { gain:0 })
    high.connect(low).connect(this.swell).connect(this.out).connect(ctx.destination)
    this.entry = high
  }
  private entry?:AudioNode

  /** Full among the seats, silent in the cab and from outside. */
  level(volume:number, seated:boolean) {
    const { ctx, out } = this
    if (!ctx || !out) return
    const on = seated && volume > 0
    out.gain.setTargetAtTime(on ? volume * .34 : 0, ctx.currentTime, on ? .6 : .12)
    if (on && !this.heard) { this.heard = true; this.begin() }
  }
  private begin() {
    const { ctx } = this
    if (!ctx) return
    this.loops = Promise.all(['voice/crowd1.mp3', 'voice/crowd2.mp3'].map(file => clip(ctx, file, this.abort.signal)))
    this.loops.then(() => this.turn(), error => {
      if (!this.abort.signal.aborted) console.warn('Passenger voices unavailable', error instanceof Error ? error.message : error)
    })
  }
  /** One stretch of talk or of quiet, then the next. */
  private async turn() {
    const { ctx, swell, entry } = this
    if (!ctx || !swell || !entry || !this.loops || this.abort.signal.aborted || ctx.state === 'closed') return
    const loops = await this.loops
    const quiet = Math.random() < .28, now = ctx.currentTime
    if (!quiet && !this.source) {
      const buffer = loops[Math.floor(Math.random() * loops.length)]
      this.source = new AudioBufferSourceNode(ctx, { buffer, loop:true, playbackRate:.96 + Math.random() * .08 })
      this.source.connect(entry); this.source.start(now, Math.random() * buffer.duration)
    }
    swell.gain.setTargetAtTime(quiet ? 0 : .35 + Math.random() * .65, now, quiet ? 2.5 : 4)
    const seconds = quiet ? 15 + Math.random() * 30 : 25 + Math.random() * 50
    this.timer = window.setTimeout(() => {
      // A quiet stretch lets the next one start with the other group.
      if (quiet && this.source) { try { this.source.stop() } catch { /* not started */ } this.source.disconnect(); this.source = undefined }
      void this.turn()
    }, seconds * 1000)
  }
  dispose() {
    this.abort.abort(); clearTimeout(this.timer)
    try { this.source?.stop() } catch { /* not started */ }
    this.source?.disconnect(); this.out?.disconnect(); this.ctx = undefined
  }
}

let fade:((seconds:number)=>void) | undefined
/** Music for the loading screen, one of the tracks at random, looped until the ride begins. */
export function playMusic(ctx:AudioContext | undefined, volume:number) {
  stopMusic(0)
  if (!ctx || volume <= 0) return
  const gain = new GainNode(ctx, { gain:0 })
  gain.connect(ctx.destination)
  let source:AudioBufferSourceNode | undefined, over = false
  fade = seconds => {
    over = true
    if (ctx.state === 'closed') return
    gain.gain.cancelScheduledValues(ctx.currentTime)
    gain.gain.setTargetAtTime(0, ctx.currentTime, Math.max(.01, seconds / 4))
    setTimeout(() => { try { source?.stop() } catch { /* not started */ } gain.disconnect() }, seconds * 1000 + 150)
  }
  clip(ctx, 'music/' + tracks[Math.floor(Math.random() * tracks.length)]).then(buffer => {
    if (over || ctx.state === 'closed') return
    source = new AudioBufferSourceNode(ctx, { buffer, loop:true })
    source.connect(gain); source.start()
    gain.gain.setTargetAtTime(.42 * volume, ctx.currentTime, .3)
  }).catch(error => console.warn('Music unavailable', error instanceof Error ? error.message : error))
}
export function stopMusic(seconds = 1.8) { fade?.(seconds); fade = undefined }
