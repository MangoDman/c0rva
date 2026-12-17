// Push to talk through the computer engine (the same pipeline as the Corva Mac app): the engine opens the microphone,
// streams it to the brain, and the brain turns it into text and starts the task. Outside the Corva app, or without the
// engine, there is no microphone path, so callers fall back to the browser's own speech recognition when it exists.
import { useCallback, useEffect, useRef, useState } from 'react'
import { native } from './brain'
import { hasKey } from './launch'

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

export type DictState = 'idle' | 'listening' | 'transcribing'
export interface LiveLine { role: 'user' | 'agent'; text: string }
/** Reads one `engine.dictation` frame. */
export function readDictation(payload: string): { state: string; text: string; level: number; note: string } | null {
  try {
    const m = JSON.parse(payload) as { type?: string; data?: { state?: string; text?: string; level?: number; note?: string } }
    if (m.type !== 'engine.dictation' || !m.data) return null
    return { state: String(m.data.state ?? ''), text: String(m.data.text ?? ''), level: Math.min(1, Math.max(0, Number(m.data.level) || 0)), note: String(m.data.note ?? '') }
  } catch { return null }
}

export function useVoice(send: (type: string, data: Record<string, unknown>) => void, say: (m: string) => void) {
  const [state, setState] = useState<VoiceState>('idle'); const [level, setLevel] = useState(0); const [engine, setEngine] = useState(false); const t = useRef(0)
  const [dict, setDict] = useState<DictState>('idle'); const [dictLevel, setDictLevel] = useState(0)
  const [live, setLive] = useState<'off' | 'starting' | 'on'>('off'); const [liveLine, setLiveLine] = useState<LiveLine | null>(null); const [talking, setTalking] = useState<'user' | 'agent' | ''>('')
  useEffect(() => {
    if (!native) return; let off = () => {}; let gone = false
    void import('@tauri-apps/api/core').then(c => c.invoke<{ found: boolean }>('engine_status')).then(r => { if (!gone) setEngine(!!r.found) }, () => {})
    void import('@tauri-apps/api/event').then(e => e.listen<string>('brain://message', ev => {
      const v = readVoice(ev.payload)
      if (v) { setState(v.state); setLevel(v.level); if (v.note) say(v.note); clearTimeout(t.current); if (v.state === 'thinking') t.current = window.setTimeout(() => setState('idle'), 8000); return }
      const d = readDictation(ev.payload)
      if (d) {
        if (d.state === 'listening') { setDict('listening'); setDictLevel(d.level) }
        else if (d.state === 'transcribing') setDict('transcribing')
        else { setDict('idle'); setDictLevel(0); if (d.note) say(d.note); else if (d.state === 'done') { if (d.text.trim()) dispatchEvent(new CustomEvent('corva-dictated', { detail: d.text.trim() })); else say('Corva did not hear anything. Try again.') } }
        return
      }
      try {
        const m = JSON.parse(ev.payload) as { type?: string; data?: { on?: boolean; error?: string; role?: 'user' | 'agent'; text?: string; who?: 'user' | 'agent'; active?: boolean } }
        if (m.type === 'live.state' && m.data) { if (m.data.error) say(m.data.error); setLive(m.data.on ? 'on' : 'off'); if (!m.data.on) { setLiveLine(null); setTalking('') } }
        else if (m.type === 'live.transcript' && m.data?.text) setLiveLine({ role: m.data.role === 'agent' ? 'agent' : 'user', text: m.data.text })
        else if (m.type === 'live.activity' && m.data) setTalking(m.data.active ? (m.data.who ?? '') : '')
      } catch { /* not a frame for us */ }
    })).then(u => { if (gone) u(); else off = u })
    return () => { gone = true; off(); clearTimeout(t.current) }
  }, [say])
  const toggle = useCallback(() => { if (state === 'listening') send('voice.stop', {}); else { setState('listening'); send('voice.start', {}) } }, [send, state])
  /** Dictation: speak, and the words land in the message box. Nothing is sent. */
  const dictate = useCallback(() => { if (dict === 'listening') send('dictate.stop', {}); else if (dict === 'idle') { setDict('listening'); send('dictate.start', {}) } }, [send, dict])
  /** Voice mode: a live conversation with the brain's live model (needs a Gemini or OpenAI key). */
  const startLive = useCallback(async () => {
    if (live !== 'off') return
    setLive('starting')
    const provider = (await hasKey('GEMINI_API_KEY')) ? 'gemini-live:gemini-live-1' : (await hasKey('OPENAI_API_KEY')) ? 'openai-realtime:gpt-realtime-2.1' : ''
    if (!provider) { setLive('off'); say('Voice mode needs a Gemini or OpenAI key. Add one in Settings, Voice.'); return }
    send('live.start', { provider, speak: true })
    window.setTimeout(() => setLive(l => (l === 'starting' ? 'off' : l)), 12000)
  }, [send, live, say])
  const stopLive = useCallback(() => { send('live.stop', {}); setLive('off'); setLiveLine(null); setTalking('') }, [send])
  /** Read replies aloud with the Mac's voice. */
  const speak = useCallback((on: boolean) => send('speech.set', { on, engine: 'system' }), [send])
  return { state, level, engine, toggle, speak, stop: () => send('speech.stop', {}), dict, dictLevel, dictate, live, liveLine, talking, startLive, stopLive }
}
