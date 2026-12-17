// Corva's drop: a shape that hangs from the top edge of the screen like the notch, drops down into a
// pill when there is something to tell you, and opens into a panel where you can type, talk, search
// and pick an agent. It is its own always-on-top window with its own brain session, so it never mixes
// with the main window's chats. Option+Space shows it from any app. The liquid join between the knob and
// the pill, the springs and the blue light follow the overlay on faceunlock.app.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Icon, IconButton, Menu, Segmented, toast, Toasts } from './kit'
import { DEFAULT_URL, native, useBrain, type Mode } from './brain'
import { loadAgents, loadThreads, type Agent } from './agents'
import { Avatar, Feed } from './chat'
import { Mark } from './art'
import { store, keep } from './store'
import { play } from './sounds'
import { POSES, Spring, WINDOW, WIDTH, mix, floatTo, ease, type Pose } from './drop'

const THREAD = 'companion'
const call = async (cmd: string, args?: Record<string, unknown>) => { if (native) { const { invoke } = await import('@tauri-apps/api/core'); return invoke(cmd, args) } }
type Recognition = { start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; interimResults: boolean; continuous: boolean; lang: string }
const SpeechAPI = (): (new () => Recognition) | null => { const w = window as unknown as Record<string, unknown>; return (w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null) as (new () => Recognition) | null }
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Companion() {
  const agents = useMemo(loadAgents, []); const [agentId, setAgentId] = useState(() => store('corva-companion-agent', agents[0].id)); const agent = agents.find(a => a.id === agentId) ?? agents[0]
  const [mode, setMode] = useState<Mode>(() => store('corva-mode', 'dry-run') as Mode)
  const [open, setOpen] = useState(false); const [tab, setTab] = useState<'chat' | 'search'>('chat'); const [text, setText] = useState(''); const [hear, setHear] = useState(false)
  const box = useRef<HTMLInputElement>(null); const rec = useRef<Recognition | null>(null)
  const brain = useBrain(store('corva-brain', DEFAULT_URL), mode); const s = brain.state
  const items = useMemo(() => s.feed.filter(i => i.thread === THREAD), [s.feed])
  const live = s.tasks.filter(t => (t.state === 'active' || t.state === 'queued') && items.some(i => i.kind === 'task' && i.task === t.id))
  const asking = items.some(i => i.kind === 'ask' && i.result === 'open')
  const state = s.link !== 'ready' ? 'off' : asking ? 'ask' : live.length ? 'busy' : 'idle'
  const at = useRef({ cx: 0, top: 0 }); const tween = useRef(0)
  const [done, setDone] = useState(false); const was = useRef(false)
  useEffect(() => { if (was.current && state === 'idle') { setDone(true); const t = setTimeout(() => setDone(false), 2200); was.current = false; return () => clearTimeout(t) } was.current = state === 'busy' || state === 'ask' }, [state])
  const phase = done ? 'done' : hear ? 'listen' : state === 'busy' ? 'look' : state
  const [away, setAway] = useState(false)
  const prevPhase = useRef(phase); const prevPose = useRef<Pose>('knob')
  const pose: Pose = open ? 'open' : away ? 'float' : phase === 'idle' || phase === 'off' ? 'knob' : 'drop'
  useEffect(() => { const was = prevPhase.current; prevPhase.current = phase
    if (phase === was) return
    if (phase === 'look' && was !== 'ask') play('open'); else if (phase === 'ask') play('notice'); else if (phase === 'done') play('unlock'); else if (phase === 'off' && was !== 'off') play('failure'); else if (phase === 'listen') play('on'); else if (was === 'listen') play('off') }, [phase])
  useEffect(() => { if (prevPose.current !== pose) { if (pose === 'open') play('open'); else if (pose === 'knob' && prevPose.current !== 'knob') play('retract'); prevPose.current = pose } }, [pose])
  const working = phase === 'look' || phase === 'listen' || phase === 'ask'
  const lit = phase === 'idle' ? 0 : phase === 'off' ? 0 : phase === 'ask' ? 1 : 0.8

  // ---- the shape: springs drive an SVG goo filter, the glow and the content frame ----
  const spring = useRef(new Spring(POSES.knob)); const raf = useRef(0); const last = useRef(0)
  const blob = useRef<SVGRectElement>(null); const halo = useRef<HTMLDivElement>(null); const frame = useRef<HTMLDivElement>(null)
  const paint = useCallback(() => {
    const v = spring.current.value
    blob.current?.setAttribute('x', String(v.x)); blob.current?.setAttribute('y', String(v.y)); blob.current?.setAttribute('width', String(Math.max(0, v.w))); blob.current?.setAttribute('height', String(Math.max(0, v.h))); blob.current?.setAttribute('rx', String(Math.max(0, v.r)))
    const hl = halo.current; if (hl) { hl.style.cssText += `;left:${v.x}px;top:${v.y}px;width:${v.w}px;height:${v.h}px;border-radius:${v.r}px` }
    const f = frame.current; if (f) { f.style.left = `${v.x}px`; f.style.top = `${v.y}px`; f.style.width = `${v.w}px`; f.style.height = `${v.h}px`; f.style.borderRadius = `${v.r}px` }
  }, [])
  const tick = useCallback((now: number) => { const dt = last.current ? (now - last.current) / 1000 : 1 / 60; last.current = now; const moving = spring.current.step(dt); paint(); if (moving) raf.current = requestAnimationFrame(tick); else last.current = 0 }, [paint])
  useEffect(() => {
    spring.current.to(POSES[pose]); if (still()) { spring.current.snap(POSES[pose]); paint(); return }
    cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf.current)
  }, [pose, tick, paint])
  const sendBox = useCallback((p: Pose) => { const g = POSES[p]; const cx = at.current.cx || screen.width / 2; void call('glow_box', { x: cx - WIDTH / 2 + g.x, y: at.current.top + g.y, w: g.w, h: g.h, r: g.r }) }, [])
  const poseRef = useRef<Pose>('knob')
  useEffect(() => { void call('companion_pose', { pose }); poseRef.current = pose; sendBox(pose) }, [pose]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the screen glow while an agent works, and the pill following the work around the screen ----
  useEffect(() => { void call('glow_set', { on: working || done }); return () => { void call('glow_set', { on: false }) } }, [working, done])
  const spot = useMemo(() => { const l = s.steps.find(x => x.thread === THREAD && x.x !== undefined && x.y !== undefined); return l ? { fx: l.x! / 1280, fy: l.y! / 800 } : null }, [s.steps])
    const glide = useCallback((cx: number, top: number, ms = 800) => {
    cancelAnimationFrame(tween.current); const from = { ...at.current }; const t0 = performance.now()
    const run = (now: number) => { const k = ease(Math.min(1, (now - t0) / ms)); at.current = { cx: from.cx + (cx - from.cx) * k, top: from.top + (top - from.top) * k }; void call('companion_move', at.current); sendBox(poseRef.current); if (k < 1) tween.current = requestAnimationFrame(run) }
    if (still()) { at.current = { cx, top }; void call('companion_move', at.current) } else tween.current = requestAnimationFrame(run)
  }, [sendBox])
  useEffect(() => { at.current = { cx: screen.width / 2, top: 0 } }, [])
  useEffect(() => {
    if (!native || open) return
    const sw = screen.width, sh = screen.height
    if (state === 'busy' && spot) { setAway(true); const p = floatTo(spot.fx, spot.fy, { w: sw, h: sh }); glide(p.cx, p.top) }
    else if (away && state !== 'busy' && !asking) { glide(sw / 2, 0, 700); const t = setTimeout(() => setAway(false), 720); return () => clearTimeout(t) }
  }, [state, spot, open, asking]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open && away) { setAway(false); at.current = { cx: screen.width / 2, top: 0 }; void call('companion_move', at.current) } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const expand = useCallback((v: boolean) => { setOpen(v); if (v) setTimeout(() => box.current?.focus(), 260) }, [])
  useEffect(() => { document.getElementById('intro')?.remove(); document.documentElement.classList.add('companion') }, [])
  useEffect(() => { if (!native) return; let off = () => {}; void import('@tauri-apps/api/event').then(async m => { off = await m.listen('companion://summon', () => expand(true)) }); return () => off() }, [expand])
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (hear) rec.current?.stop(); else expand(false) } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [expand, hear])

  const send = (t = text) => { const v = t.trim(); if (v && s.link === 'ready') { brain.say(v, THREAD, agent.id, agent.brief); setText(''); setTab('chat') } }
  const stop = () => live.forEach(t => brain.task('dismiss', t.id))
  const talk = () => {
    if (hear) { rec.current?.stop(); return }
    const R = SpeechAPI(); if (!R) { toast('Voice is not available in this window yet'); return }
    try {
      const r = new R(); rec.current = r; r.lang = navigator.language || 'en-US'; r.interimResults = true; r.continuous = false
      r.onresult = e => { const out = Array.from(e.results).map(x => x[0].transcript).join(' '); setText(out) }
      r.onerror = () => { setHear(false); toast('I could not hear you. Check microphone access.') }
      r.onend = () => { setHear(false) }
      r.start(); setHear(true); setTab('chat')
    } catch { setHear(false); toast('Voice is not available in this window yet') }
  }
  const chooseAgent = (id: string) => { setAgentId(id); keep('corva-companion-agent', id) }

  const q = text.trim().toLowerCase()
  const found = useMemo(() => tab !== 'search' ? [] : [
    ...agents.filter(a => a.name.toLowerCase().includes(q)).map(a => ({ k: 'a' + a.id, label: `Ask ${a.name}`, note: a.role || 'Agent', run: () => { chooseAgent(a.id); setTab('chat'); setText('') } })),
    ...loadThreads().filter(t => t.title.toLowerCase().includes(q)).slice(0, 6).map(t => ({ k: t.id, label: t.title, note: 'Open in Corva', run: () => { keep('corva-goto', t.id); void call('companion_open_main') } })),
  ], [tab, q, agents])  // eslint-disable-line react-hooks/exhaustive-deps

  const said = phase === 'done' ? 'All done' : phase === 'listen' ? 'Listening…' : state === 'busy' ? s.label : state === 'ask' ? 'Can I do this?' : state === 'off' ? 'Resting' : 'Corva'
  const face = <span className="face" aria-hidden><svg className="arcs" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" pathLength="100" /></svg><svg className="tick" viewBox="0 0 32 32"><path d="M9.5 16.5l4.5 4.5 8.5-9.5" pathLength="100" /></svg><Mark size={20} /></span>

  return <div className="co" data-phase={phase} data-pose={pose} style={{ ['--glow' as string]: mix(lit), width: WIDTH, height: WINDOW[pose][1] }}>
    <div className="halo" ref={halo} aria-hidden />
    <svg className="goo" width={WIDTH} height={WINDOW.open[1]} viewBox={`0 0 ${WIDTH} ${WINDOW.open[1]}`} aria-hidden>
      <defs><filter id="goo" x="-30%" y="-30%" width="160%" height="180%" colorInterpolationFilters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b" /><feColorMatrix in="b" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 24 -11.5" /></filter></defs>
      <g filter="url(#goo)"><rect className="src" x={POSES.knob.x} y={POSES.knob.y} width={POSES.knob.w} height={POSES.knob.h} rx={POSES.knob.r} fill="#000" /><rect ref={blob} x={POSES.knob.x} y={POSES.knob.y} width={POSES.knob.w} height={POSES.knob.h} rx={POSES.knob.r} fill="#000" /></g>
    </svg>

    {/* the knob: a mark one side of the camera, the status ring the other */}
    <button className="knob" data-tauri-drag-region aria-label="Open Corva" title="Corva · Option+Space" onMouseEnter={() => play('hover')} onClick={() => { play('tap'); expand(true) }} hidden={open}>
      <span className="side"><Mark size={18} /></span><span className="side">{pose === 'knob' ? face : null}</span></button>

    <div className="frame" ref={frame}>
      {(pose === 'drop' || pose === 'float') && <button className="pilltext" data-tauri-drag-region onClick={() => expand(true)}>{face}<span className="said"><b>{said}</b>{state === 'ask' && <small>Waiting for you</small>}</span>
        {state === 'busy' && <span className="stop"><IconButton icon="stop" label="Stop" onClick={e => { e.stopPropagation(); stop() }} /></span>}</button>}
      {pose === 'open' && <section className="panel" aria-label="Corva">
        <header data-tauri-drag-region>{face}
          <div className="who" data-tauri-drag-region><b>{said}</b><small>{s.link === 'ready' ? `${agent.name} · ${mode === 'dry-run' ? 'Practice' : 'Show me'}` : s.link === 'connecting' ? 'Connecting…' : 'Offline'}</small></div><span className="grow" />
          <Menu align="right" trigger={({ props }) => <button type="button" className="chip" title="Choose an agent" {...props}><Avatar a={agent} size={18} />{agent.name}<Icon name="down" size={13} /></button>} items={agents.map((a: Agent) => ({ label: a.name, hint: a.role, on: a.id === agent.id, run: () => chooseAgent(a.id) }))} />
          <IconButton icon="expand" label="Open Corva" onClick={() => void call('companion_open_main')} /><IconButton icon="down" label="Collapse (Esc)" onClick={() => expand(false)} /></header>
        <div className="tabs"><Segmented label="View" value={tab} onChange={v => { setTab(v); setText(''); setTimeout(() => box.current?.focus(), 0) }} options={[{ value: 'chat', label: 'Chat' }, { value: 'search', label: 'Search' }]} />
          <Segmented label="Mode" value={mode as 'dry-run' | 'guide'} onChange={m => { keep('corva-mode', m); setMode(m) }} options={[{ value: 'dry-run', label: 'Practice', hint: 'Plan every step, post nothing' }, { value: 'guide', label: 'Show me', hint: 'Explain each step, never act' }]} /></div>
        {s.link === 'offline' && <div className="notice bad" role="alert">{s.error || 'The brain is not running.'}<span className="grow" /><button type="button" className="k-btn" onClick={brain.reconnect}>Try again</button></div>}
        <div className="cbody">{tab === 'search' ? <div className="results">{found.map(r => <button key={r.k} type="button" onClick={r.run}><span>{r.label}</span><small>{r.note}</small></button>)}{found.length === 0 && <p className="muted pad">{q ? 'Nothing matches.' : 'Type to search your chats and agents.'}</p>}</div>
          : items.length === 0 ? <div className="chello"><b>What can I help with?</b><span className="muted">Type, or press the microphone and talk. I plan first and ask before anything risky.</span></div>
          : <Feed items={items} s={s} agent={agent} focus="" setFocus={() => {}} answer={brain.answer} stopTask={id => brain.task('dismiss', id)} running={live.length > 0} />}</div>
        <form className="cinput" onSubmit={e => { e.preventDefault(); if (tab === 'search') found[0]?.run(); else send() }}>
          <IconButton icon="mic" label={hear ? 'Stop listening' : 'Talk'} className={hear ? 'hearing' : ''} onClick={talk} />
          <input ref={box} aria-label={tab === 'search' ? 'Search chats and agents' : `Message ${agent.name}`} placeholder={tab === 'search' ? 'Search chats and agents…' : `Ask ${agent.name}…`} value={text} disabled={tab === 'chat' && s.link !== 'ready'} onChange={e => setText(e.target.value)} />
          {tab === 'chat' && live.length > 0 ? <IconButton icon="stop" label="Stop" variant="primary" onClick={stop} /> : <IconButton icon={tab === 'search' ? 'search' : 'send'} label={tab === 'search' ? 'Open first result' : 'Send'} variant="primary" type="submit" disabled={tab === 'chat' ? s.link !== 'ready' || !text.trim() : !found.length} />}</form>
      </section>}
    </div>
    <Toasts />
  </div>
}
