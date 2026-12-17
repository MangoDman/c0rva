// Corva's pill: a small black shape hanging from the top edge of the screen, like the notch. It says what is
// happening in a word, and opens into a simple panel to type or talk. It has its own window and its own brain
// session, so it never mixes with the main window's chats. Option+Space shows it from any app.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Icon, IconButton, toast, Toasts } from './kit'
import { DEFAULT_URL, native, useBrain, type Mode } from './brain'
import { loadAgents } from './agents'
import { Feed } from './chat'
import { Mark } from './art'
import { store } from './store'
import { play } from './sounds'

const THREAD = 'companion'
const call = async (cmd: string, args?: Record<string, unknown>) => { if (native) { const { invoke } = await import('@tauri-apps/api/core'); return invoke(cmd, args) } }
type Recognition = { start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; interimResults: boolean; continuous: boolean; lang: string }
const SpeechAPI = (): (new () => Recognition) | null => { const w = window as unknown as Record<string, unknown>; return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as (new () => Recognition) | null }

export function Companion() {
  const agent = useMemo(() => loadAgents()[0], [])
  const mode = store('corva-mode', 'dry-run') as Mode
  const [open, setOpen] = useState(false); const [shown, setShown] = useState(false)
  const [text, setText] = useState(''); const [hear, setHear] = useState(false)
  const box = useRef<HTMLInputElement>(null); const rec = useRef<Recognition | null>(null)
  const brain = useBrain(store('corva-brain', DEFAULT_URL), mode); const s = brain.state
  const items = useMemo(() => s.feed.filter(i => i.thread === THREAD), [s.feed])
  const live = s.tasks.filter(t => (t.state === 'active' || t.state === 'queued') && items.some(i => i.kind === 'task' && i.task === t.id))
  const asking = items.some(i => i.kind === 'ask' && i.result === 'open')
  const state = s.link !== 'ready' ? 'off' : asking ? 'ask' : live.length ? 'busy' : 'idle'
  const [done, setDone] = useState(false); const was = useRef(false)
  useEffect(() => { if (was.current && state === 'idle') { setDone(true); play('unlock'); const t = setTimeout(() => setDone(false), 2000); was.current = false; return () => clearTimeout(t) } if (state === 'ask' && !was.current) play('notice'); was.current = state === 'busy' || state === 'ask' }, [state])
  const word = done ? 'Done' : hear ? 'Listening' : state === 'ask' ? 'Needs you' : state === 'busy' ? 'Working' : ''

  // The window grows first, then the panel; on the way back the panel closes, then the window shrinks.
  const expand = useCallback((v: boolean) => {
    if (v) { play('open'); void call('companion_pose', { pose: 'open' }); setOpen(true); requestAnimationFrame(() => requestAnimationFrame(() => setShown(true))); setTimeout(() => box.current?.focus(), 200) }
    else { play('retract'); setShown(false); rec.current?.stop(); setTimeout(() => { setOpen(false); void call('companion_pose', { pose: 'pill' }) }, 260) }
  }, [])
  useEffect(() => { document.getElementById('intro')?.remove(); document.documentElement.classList.add('companion') }, [])
  useEffect(() => { if (!native) return; let off = () => {}; void import('@tauri-apps/api/event').then(async m => { off = await m.listen('companion://summon', () => expand(true)) }); return () => off() }, [expand])
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') expand(false) }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [expand])

  const send = () => { const v = text.trim(); if (v && s.link === 'ready') { brain.say(v, THREAD, agent.id, agent.brief); setText('') } }
  const stop = () => live.forEach(t => brain.task('dismiss', t.id))
  const talk = () => {
    if (hear) { rec.current?.stop(); return }
    const R = SpeechAPI(); if (!R) { toast('Voice is not available here yet'); return }
    try {
      const r = new R(); rec.current = r; r.lang = navigator.language || 'en-US'; r.interimResults = true; r.continuous = false
      r.onresult = e => setText(Array.from(e.results).map(x => x[0].transcript).join(' '))
      r.onerror = () => { setHear(false); toast('I could not hear you. Check microphone access.') }
      r.onend = () => setHear(false)
      r.start(); setHear(true)
    } catch { setHear(false); toast('Voice is not available here yet') }
  }

  return <div className={`co${shown ? ' open' : ''}`} data-state={done ? 'done' : state}>
    <button type="button" className="pill" data-tauri-drag-region aria-label="Open Corva" title="Corva · Option+Space" onClick={() => expand(!open)}>
      <Mark size={16} />{word && <span>{word}</span>}{(state === 'busy' || hear) && <i className="spin" aria-hidden />}{done && <Icon name="check" size={14} />}
    </button>
    {open && <section className="card" aria-label="Corva">
      <div className="cbody">{items.length === 0 ? <p className="chello">{s.link === 'ready' ? 'What can I help with?' : s.link === 'connecting' ? 'Connecting…' : 'Corva is not running.'}</p>
        : <Feed items={items} s={s} agent={agent} focus="" setFocus={() => {}} answer={brain.answer} stopTask={id => brain.task('dismiss', id)} running={live.length > 0} />}</div>
      <form className="cinput" onSubmit={e => { e.preventDefault(); send() }}>
        <IconButton icon="mic" label={hear ? 'Stop listening' : 'Talk'} className={hear ? 'hearing' : ''} onClick={talk} />
        <input ref={box} aria-label="Message Corva" placeholder="Ask Corva…" value={text} disabled={s.link !== 'ready'} onChange={e => setText(e.target.value)} />
        {live.length > 0 ? <IconButton icon="stop" label="Stop" variant="primary" onClick={stop} /> : <IconButton icon="send" label="Send" variant="primary" type="submit" disabled={s.link !== 'ready' || !text.trim()} />}
      </form>
    </section>}
    <Toasts />
  </div>
}
