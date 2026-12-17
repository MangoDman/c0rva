// Push to talk through the computer engine (the same pipeline as the Corva Mac app): the engine opens the microphone,
// streams it to the brain, and the brain turns it into text and starts the task. Outside the Corva app, or without the
// engine, there is no microphone path, so callers fall back to the browser's own speech recognition when it exists.
import { useCallback, useEffect, useRef, useState } from 'react'
import { native } from './brain'

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'denied' | 'error'
/** Reads one `engine.voice` frame: its state, mic level 0..1 and a plain note, or null for any other frame. */
export function readVoice(payload: string): { state: VoiceState; level: number; note: string } | null {
  try {
    const m = JSON.parse(payload) as { type?: string; data?: { state?: string; level?: number; note?: string } }
    if (m.type !== 'engine.voice' || !m.data) return null
    const s = m.data.state; const state: VoiceState = s === 'listening' || s === 'thinking' || s === 'denied' || s === 'error' ? s : 'idle'
    return { state, level: Math.min(1, Math.max(0, Number(m.data.level) || 0)), note: String(m.data.note ?? '') }
  } catch { return null }
}

export function useVoice(send: (type: string, data: Record<string, unknown>) => void, say: (m: string) => void) {
  const [state, setState] = useState<VoiceState>('idle'); const [level, setLevel] = useState(0); const [engine, setEngine] = useState(false); const t = useRef(0)
  useEffect(() => {
    if (!native) return; let off = () => {}; let gone = false
    void import('@tauri-apps/api/core').then(c => c.invoke<{ found: boolean }>('engine_status')).then(r => { if (!gone) setEngine(!!r.found) }, () => {})
    void import('@tauri-apps/api/event').then(e => e.listen<string>('brain://message', ev => {
      const v = readVoice(ev.payload); if (!v) return
      setState(v.state); setLevel(v.level); if (v.note) say(v.note)
      clearTimeout(t.current); if (v.state === 'thinking') t.current = window.setTimeout(() => setState('idle'), 8000)
    })).then(u => { if (gone) u(); else off = u })
    return () => { gone = true; off(); clearTimeout(t.current) }
  }, [say])
  const toggle = useCallback(() => { if (state === 'listening') send('voice.stop', {}); else { setState('listening'); send('voice.start', {}) } }, [send, state])
  /** Read replies aloud with the Mac's voice. */
  const speak = useCallback((on: boolean) => send('speech.set', { on, engine: 'system' }), [send])
  return { state, level, engine, toggle, speak, stop: () => send('speech.stop', {}) }
}
