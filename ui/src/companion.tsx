// Corva's ask bar, in the manner of Siri on the Mac. Press Option+Space and a glass panel appears under the
// notch with a text field and a microphone. It stays until you close it (Esc), so you can keep working, and it
// grows downward to show the answer. While Corva works, the orb moves and a soft light runs around the panel's
// edge. It has its own window and its own brain session, so it never mixes with the main window's chats.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon, IconButton, toast, Toasts } from './kit'
import { DEFAULT_URL, native, useBrain, type Mode } from './brain'
import { useVoice } from './voice'
import { loadAgents } from './agents'
import { Feed } from './chat'
import { Pet, petOf, shareState, usePetId, type PetState } from './pets'
import { Orb } from './art'
import { keep, store } from './store'
import { play } from './sounds'

const THREAD = 'companion'
const call = async (cmd: string, args?: Record<string, unknown>) => { if (native) { const { invoke } = await import('@tauri-apps/api/core'); return invoke(cmd, args) } }
type Recognition = { start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; interimResults: boolean; continuous: boolean; lang: string }
const SpeechAPI = (): (new () => Recognition) | null => { const w = window as unknown as Record<string, unknown>; return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as (new () => Recognition) | null }

export function Companion() {
  const agent = useMemo(() => loadAgents()[0], [])
  const mode = store('corva-mode', 'dry-run') as Mode
  const [text, setText] = useState(''); const [hear, setHear] = useState(false)
  const root = useRef<HTMLDivElement>(null); const box = useRef<HTMLInputElement>(null); const rec = useRef<Recognition | null>(null)
  const brain = useBrain(store('corva-brain', DEFAULT_URL), mode); const s = brain.state; const voice = useVoice(brain.send, toast)
  const items = useMemo(() => s.feed.filter(i => i.thread === THREAD), [s.feed])
  const live = s.tasks.filter(t => (t.state === 'active' || t.state === 'queued') && items.some(i => i.kind === 'task' && i.task === t.id))
  const asking = items.some(i => i.kind === 'ask' && i.result === 'open')
  const state = s.link !== 'ready' ? 'off' : asking ? 'ask' : live.length ? 'busy' : 'idle'
  const [done, setDone] = useState(false); const was = useRef(false)
  useEffect(() => { if (was.current && state === 'idle') { setDone(true); play('done'); const t = setTimeout(() => setDone(false), 2500); was.current = false; return () => clearTimeout(t) } if (state === 'ask' && !was.current) play('notice'); was.current = state === 'busy' || state === 'ask' }, [state])
  const mini = petOf(usePetId())
  const heard = hear || voice.state === 'listening'; const active = heard ? 'listen' : done ? 'done' : state
  useEffect(() => { shareState((heard ? 'listen' : done ? 'done' : state === 'ask' || state === 'busy' || state === 'off' ? state : 'idle') as PetState) }, [heard, done, state])
  const hint = heard ? 'Listening…' : voice.state === 'thinking' ? 'Heard you, working it out…' : done ? 'Done' : state === 'ask' ? 'Waiting for your answer' : state === 'busy' ? s.label : state === 'off' ? (s.link === 'connecting' ? 'Connecting…' : 'Corva is not running') : 'Ask Corva…'

  // The window is exactly as tall as the panel; it follows the panel as answers arrive.
  useEffect(() => { const el = root.current; if (!el) return; const ro = new ResizeObserver(() => void call('companion_height', { height: Math.ceil(el.getBoundingClientRect().height) })); ro.observe(el); return () => ro.disconnect() }, [])
  const close = () => { rec.current?.stop(); play('retract'); void call('companion_hide') }
  useEffect(() => { document.getElementById('intro')?.remove(); document.documentElement.classList.add('companion') }, [])
  useEffect(() => { if (!native) return; let off = () => {}; void import('@tauri-apps/api/event').then(async m => { off = await m.listen('companion://summon', () => { play('open'); take(); setTimeout(() => box.current?.focus(), 60) }) }); return () => off() }, [])
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [])
  useEffect(() => { box.current?.focus(); take() }, [])
  // Follow the theme chosen in the main window (the two windows share storage).
  useEffect(() => { const f = () => { const t = store('corva-theme', 'system'); document.documentElement.dataset.theme = t === 'system' ? (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light') : t; for (const [k, d] of [['accent', 'blue'], ['haze', 'soft'], ['density', 'compact']]) document.documentElement.dataset[k] = store(`corva-${k}`, d); void call('app_theme', { theme: t }) }; f(); addEventListener('storage', f); return () => removeEventListener('storage', f) }, [])

  // The pet's compose and voice buttons leave a note in shared storage, then raise this bar.
  const [auto, setAuto] = useState<{ t: string; text?: string } | null>(null)
  const take = () => { try { const j = JSON.parse(store('corva-pet-say', 'null')); if (j) { keep('corva-pet-say', 'null'); setAuto(j) } } catch { /* ignore */ } }
  const send = () => { const v = text.trim(); if (v && s.link === 'ready') { brain.say(v, THREAD, agent.id, agent.brief); setText('') } }
  const stop = () => live.forEach(t => brain.task('dismiss', t.id))
  const talk = () => {
    if (voice.engine) { voice.toggle(); play(voice.state === 'listening' ? 'stop' : 'start'); return }
    if (hear) { rec.current?.stop(); return }
    const R = SpeechAPI(); if (!R) { toast('Voice is not available here yet'); return }
    try {
      const r = new R(); rec.current = r; r.lang = navigator.language || 'en-US'; r.interimResults = true; r.continuous = false
      r.onresult = e => setText(Array.from(e.results).map(x => x[0].transcript).join(' '))
      r.onerror = () => { setHear(false); toast('I could not hear you. Check microphone access.') }
      r.onend = () => { setHear(false); play('stop') }
      r.start(); setHear(true); play('start')
    } catch { setHear(false); toast('Voice is not available here yet') }
  }

  useEffect(() => {
    if (!auto || s.link !== 'ready') return
    if (auto.t === 'say' && auto.text) brain.say(auto.text, THREAD, agent.id, agent.brief)
    if (auto.t === 'talk') talk()
    setAuto(null)
  })
  return <div className="ask" ref={root} data-active={active} data-tauri-drag-region>
    <i className="edge" aria-hidden />
    <form className="bar" onSubmit={e => { e.preventDefault(); send() }}>
      {mini ? <Pet pet={mini} size={48} state={(active === 'ask' || active === 'busy' || active === 'listen' || active === 'done' || active === 'off' ? active : 'idle') as PetState} /> : <Orb size={30} state={active === 'busy' || active === 'listen' ? 'busy' : active === 'off' ? 'off' : 'idle'} />}
      <input ref={box} aria-label="Ask Corva" placeholder={hint} value={text} onChange={e => setText(e.target.value)} disabled={s.link !== 'ready'} />
      {heard && <span className="wave" aria-hidden style={{ ['--lv' as string]: voice.level }}>{[0, 1, 2, 3, 4].map(k => <i key={k} style={{ ['--k' as string]: k }} />)}</span>}
      {done && !text && <span className="ok" aria-hidden><Icon name="check" size={16} /></span>}
      <IconButton icon="mic" label={heard ? 'Stop listening' : 'Talk'} className={heard ? 'hearing' : ''} style={{ ['--lv' as string]: voice.level }} onClick={talk} />
      {live.length > 0 ? <IconButton icon="stop" label="Stop" onClick={stop} /> : text.trim() ? <IconButton icon="send" label="Send" variant="primary" type="submit" disabled={s.link !== 'ready'} /> : null}
    </form>
    {items.length > 0 && <div className="answers"><Feed items={items} s={s} agent={agent} focus="" setFocus={() => {}} answer={brain.answer} stopTask={id => brain.task('dismiss', id)} running={live.length > 0} /></div>}
    {s.link === 'offline' && <div className="offline" role="alert">{s.error || 'The Corva brain is not running.'}<button type="button" onClick={brain.reconnect}>Try again</button></div>}
    <Toasts />
  </div>
}
