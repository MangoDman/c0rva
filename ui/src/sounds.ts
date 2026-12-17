// Corva's sound effects: soft bells made from scratch by scripts/make_sounds.py. Each plays at the moment its
// animation starts. A volume and an off switch live in Settings.
import { keep, store } from './store'

export type Sound = 'open' | 'retract' | 'done' | 'notice' | 'error' | 'send' | 'start' | 'stop' | 'tap' | 'hover'
export const soundOn = () => store('corva-sound', 'on') === 'on'
export const soundVolume = () => Math.min(1, Math.max(0, Number(store('corva-volume', '0.7')) || 0))
export const setSound = (on: boolean) => keep('corva-sound', on ? 'on' : 'off')
export const setVolume = (v: number) => keep('corva-volume', String(v))

const cache = new Map<Sound, HTMLAudioElement>()
export function play(name: Sound) {
  if (!soundOn() || typeof Audio === 'undefined') return
  try {
    let a = cache.get(name); if (!a) { a = new Audio(`/sounds/${name}.wav`); a.preload = 'auto'; cache.set(name, a) }
    a.volume = soundVolume(); a.currentTime = 0; void a.play().catch(() => {})
  } catch { /* no audio device: stay quiet */ }
}
export const preload = () => (['open', 'retract', 'done', 'notice', 'error', 'send', 'start', 'stop', 'tap'] as Sound[]).forEach(n => { if (!cache.has(n)) { const a = new Audio(`/sounds/${n}.wav`); a.preload = 'auto'; cache.set(n, a) } })
