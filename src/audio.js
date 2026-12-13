// Small sounds made with Web Audio, no files.
let ctx = null
let muted = false
export const setMuted = (m) => { muted = m }
export const isMuted = () => muted

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

function tone(f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) {
  if (muted) return
  const a = ac(), t = a.currentTime + delay
  const o = a.createOscillator(), g = a.createGain()
  o.type = type
  o.frequency.setValueAtTime(f0, t)
  o.frequency.exponentialRampToValueAtTime(f1, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(a.destination)
  o.start(t); o.stop(t + dur + 0.05)
}

export const tick = () => tone(2200, 1800, 0.035, 'triangle', 0.04)
export const pop = () => tone(520, 980, 0.12, 'sine', 0.14)
export const unpop = () => tone(800, 420, 0.12, 'sine', 0.1)
export const nope = () => { tone(240, 200, 0.1, 'square', 0.05); tone(200, 160, 0.12, 'square', 0.05, 0.11) }

export function whoosh(dur = 1.4) {
  if (muted) return
  const a = ac(), t = a.currentTime
  const buf = a.createBuffer(1, a.sampleRate * dur, a.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const src = a.createBufferSource(); src.buffer = buf
  const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2
  bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(1800, t + dur * 0.55); bp.frequency.exponentialRampToValueAtTime(400, t + dur)
  const g = a.createGain()
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(bp).connect(g).connect(a.destination)
  src.start(t)
}

// the first-day-first-show whistle
export function whistle() {
  tone(1300, 2600, 0.22, 'sine', 0.1)
  tone(1100, 2900, 0.18, 'sine', 0.1, 0.32)
  tone(2900, 1500, 0.3, 'sine', 0.09, 0.5)
}
