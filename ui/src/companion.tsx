// Tofu, the floating companion. In the desktop app this is its own small always-on-top window
// that follows you across desktops: a calm orb that expands into a mini chat. Option+Space calls
// it from any app. It has its own brain session, so it never mixes with the main window's chats.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button, Icon, IconButton } from './kit'
import { DEFAULT_URL, native, useBrain, type Mode } from './brain'
import { BUILTIN } from './agents'
import { Avatar, Feed } from './chat'
import { Mark } from './art'
import { store } from './store'

const TOFU = BUILTIN[0]; const THREAD = 'companion'
const call = async (cmd: string, args?: Record<string, unknown>) => { if (native) { const { invoke } = await import('@tauri-apps/api/core'); return invoke(cmd, args) } }

export function Companion() {
  const [open, setOpen] = useState(false); const [text, setText] = useState(''); const box = useRef<HTMLInputElement>(null)
  const brain = useBrain(store('corva-brain', DEFAULT_URL), store('corva-mode', 'dry-run') as Mode); const s = brain.state
  const items = useMemo(() => s.feed.filter(i => i.thread === THREAD), [s.feed])
  const live = s.tasks.filter(t => (t.state === 'active' || t.state === 'queued') && items.some(i => i.kind === 'task' && i.task === t.id))
  const asking = items.some(i => i.kind === 'ask' && i.result === 'open')
  const state = s.link !== 'ready' ? 'off' : asking ? 'ask' : live.length ? 'busy' : 'idle'
  const [done, setDone] = useState(false); const was = useRef(false)
  useEffect(() => { if (was.current && state === 'idle') { setDone(true); const t = setTimeout(() => setDone(false), 1900); was.current = false; return () => clearTimeout(t) } was.current = state === 'busy' || state === 'ask' }, [state])
  const phase = done ? 'done' : state === 'busy' ? 'look' : state
  const expand = useCallback((v: boolean) => { setOpen(v); void call('companion_size', { expanded: v }); if (v) setTimeout(() => box.current?.focus(), 80) }, [])
  useEffect(() => { document.getElementById('intro')?.remove(); document.documentElement.classList.add('companion') }, [])
  useEffect(() => { if (!native) return; let off = () => {}; void import('@tauri-apps/api/event').then(async m => { off = await m.listen('companion://summon', () => expand(true)) }); return () => off() }, [expand])
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') expand(false) }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [expand])
  const send = () => { const t = text.trim(); if (t && s.link === 'ready') { brain.say(t, THREAD, TOFU.id, TOFU.brief); setText('') } }
  const stop = () => live.forEach(t => brain.task('dismiss', t.id))

  return <div className={`co ${open ? 'open' : ''}`} data-state={state}>
    {open && <section className="cpanel" aria-label="Tofu">
      <header data-tauri-drag-region><Avatar a={TOFU} size={28} />
        <div data-tauri-drag-region><b>Tofu</b><small>{s.link === 'ready' ? s.label : s.link === 'connecting' ? 'Connecting…' : 'Offline'}</small></div><span className="grow" />
        <IconButton icon="expand" label="Open Corva" onClick={() => void call('companion_open_main')} />
        <IconButton icon="down" label="Collapse (Esc)" onClick={() => expand(false)} />
        <IconButton icon="close" label="Hide (Option+Space brings it back)" onClick={() => void call('companion_toggle')} /></header>
      {s.link === 'offline' && <div className="notice bad" role="alert">{s.error || 'The brain is not running.'}<span className="grow" /><Button onClick={brain.reconnect}>Try again</Button></div>}
      <div className="cbody">{items.length === 0 ? <div className="chello"><p><b>What can I help with?</b></p><p className="muted">I plan first and ask before anything risky. Option+Space calls me from any app.</p></div> :
        <Feed items={items} s={s} agent={TOFU} focus="" setFocus={() => {}} answer={brain.answer} stopTask={id => brain.task('dismiss', id)} running={live.length > 0} />}</div>
      <form className="cinput" onSubmit={e => { e.preventDefault(); send() }}><input ref={box} aria-label="Message Tofu" placeholder="Ask Tofu…" value={text} disabled={s.link !== 'ready'} onChange={e => setText(e.target.value)} />
        {live.length > 0 ? <IconButton icon="stop" label="Stop" variant="primary" className="send" onClick={stop} /> : <IconButton icon="send" label="Send" variant="primary" type="submit" className="send" disabled={s.link !== 'ready' || !text.trim()} />}</form></section>}
    {!open && <button className="island" data-tauri-drag-region data-phase={phase} aria-label="Open Tofu" title="Tofu · Option+Space" onClick={() => expand(true)}>
      <i className="spill" aria-hidden />
      <span className="face" aria-hidden><svg className="arcs" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" pathLength="100" /></svg><svg className="tick" viewBox="0 0 32 32"><path d="M9.5 16.5l4.5 4.5 8.5-9.5" pathLength="100" /></svg><Mark size={20} /></span>
      <span className="said"><b>{phase === 'done' ? 'All done' : state === 'busy' ? s.label : state === 'ask' ? 'Can I do this?' : state === 'off' ? 'Resting' : 'Tofu'}</b>{state === 'ask' && <small>Waiting for you</small>}</span></button>}
  </div>
}
