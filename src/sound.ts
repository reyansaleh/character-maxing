// Sounds are made in code, so nothing is downloaded and it all works offline.
let ctx: AudioContext | null = null
let muted = false

export const setMuted = (m: boolean) => {
  muted = m
}

function ac(): AudioContext | null {
  if (muted) return null
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    ctx ??= new AC()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function tone(c: AudioContext, freq: number, at: number, dur: number, type: OscillatorType, vol: number) {
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.value = freq
  const t = c.currentTime + at
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(c.destination)
  o.start(t)
  o.stop(t + dur + 0.05)
}

/** Short two-note ding for a finished quest. */
export function ding() {
  const c = ac()
  if (!c) return
  tone(c, 880, 0, 0.16, 'sine', 0.16)
  tone(c, 1318.5, 0.07, 0.28, 'sine', 0.14)
}

/** Rising run for a level up. */
export function levelUpSound() {
  const c = ac()
  if (!c) return
  ;[523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(c, f, i * 0.09, 0.4, 'triangle', 0.15))
  tone(c, 130.8, 0, 0.9, 'sine', 0.18)
}

/** Bigger, longer fanfare for a rank up. */
export function rankUpSound() {
  const c = ac()
  if (!c) return
  const run = [392, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1568]
  run.forEach((f, i) => tone(c, f, i * 0.11, 0.55, 'triangle', 0.15))
  ;[261.6, 329.6, 392].forEach((f) => tone(c, f, 0.8, 1.6, 'sawtooth', 0.05))
  tone(c, 98, 0, 1.8, 'sine', 0.22)
  tone(c, 2093, 0.9, 1.2, 'sine', 0.08)
}
