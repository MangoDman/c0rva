import { StrictMode, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import { Clock, HelpCircle, LayoutLeft, Monitor01, Plus, SearchLg, Settings01, Trash01, Users01, X } from '@untitledui/icons'
import { DEFAULT_URL, DEMO, useBrain, type Mode } from './brain'
import { dueAutos, hue, loadAgents, loadAutos, loadFeed, loadThreads, saveAgents, saveAutos, saveFeed, saveThreads, uid, type Agent, type Automation, type Thread } from './agents'
import { Avatar, Composer, Empty, Feed } from './chat'
import { Computer } from './computer'
import { Shortcuts } from './shortcuts'
import { keep, store, toast, Toasts } from './ui'
import './style.css'

export function applyTheme(t: string) { keep('corva-theme', t); document.documentElement.dataset.theme = t === 'system' ? (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light') : t }
const ago = (t: number) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? 'now' : s < 3600 ? `${Math.round(s / 60)}m` : s < 86400 ? `${Math.round(s / 3600)}h` : `${Math.round(s / 86400)}d` }

function App() {
  const [agents, setAgents] = useState<Agent[]>(loadAgents); const [threads, setThreads] = useState<Thread[]>(loadThreads)
  const [view, setView] = useState<'chat' | 'agents' | 'autos'>('chat'); const [tid, setTid] = useState(''); const [pick, setPick] = useState('tofu')
  const [side, setSide] = useState(true); const [pane, setPane] = useState(store('corva-pane', 'on') === 'on'); const [focus, setFocus] = useState('')
  const [dlg, setDlg] = useState<'' | 'settings' | 'keys' | 'search'>(''); const [edit, setEdit] = useState<Agent | null>(null); const [autos, setAutos] = useState<Automation[]>(loadAutos); const [autoEdit, setAutoEdit] = useState<Automation | null>(null)
  const [name, setName] = useState(() => store('corva-name', '')); const [url, setUrl] = useState(() => store('corva-brain', DEFAULT_URL)); const [mode, setMode] = useState<Mode>(() => store('corva-mode', 'dry-run') as Mode)
  const brain = useBrain(url, mode); const s = brain.state
  useEffect(() => { brain.load(loadFeed()) }, [])           // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setTimeout(() => saveFeed(s.feed), 400); return () => clearTimeout(t) }, [s.feed])
  useEffect(() => { const el = document.getElementById('intro'); if (el) { setTimeout(() => el.classList.add('gone'), 600); setTimeout(() => el.remove(), 1100) } }, [])
  useEffect(() => { const m = matchMedia('(prefers-color-scheme:dark)'); const f = () => { if (store('corva-theme', 'system') === 'system') applyTheme('system') }; m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])

  const thread = threads.find(t => t.id === tid); const agent = agents.find(a => a.id === (thread?.agent ?? pick)) ?? agents[0]
  const items = useMemo(() => s.feed.filter(i => i.thread === tid), [s.feed, tid])
  const live = s.tasks.filter(t => (t.state === 'active' || t.state === 'queued') && items.some(i => i.kind === 'task' && i.task === t.id))
  const running = live.length > 0
  const newChat = () => { setTid(''); setView('chat'); setFocus('') }
  const send = (text: string, as: Agent = agent, into = tid) => {
    let id = into
    if (!id) { id = uid(); const t: Thread = { id, agent: as.id, title: text.slice(0, 60), at: Date.now() }; const all = [t, ...threads]; setThreads(all); saveThreads(all); setTid(id); setView('chat') }
    brain.say(text, id, as.id, as.brief)
  }
  const runAuto = (a: Automation) => { const who = agents.find(x => x.id === a.agent) ?? agents[0]; const all = autos.map(x => x.id === a.id ? { ...x, last: Date.now() } : x); setAutos(all); saveAutos(all); send(a.prompt, who, ''); toast(`Running ${a.name}`) }
  const runRef = useRef(runAuto); runRef.current = runAuto
  const idle = s.link === 'ready' && !s.tasks.some(t => t.state === 'active' || t.state === 'queued')
  useEffect(() => { if (!idle) return; const tick = () => { const d = dueAutos(autos, Date.now())[0]; if (d) runRef.current(d) }; const t = setInterval(tick, 30_000); return () => clearInterval(t) }, [idle, autos])
  const stop = () => live.forEach(t => brain.task('dismiss', t.id))
  const mutate = (all: Agent[]) => { setAgents(all); saveAgents(all) }
  const dropThread = (id: string) => { const all = threads.filter(t => t.id !== id); setThreads(all); saveThreads(all); if (tid === id) setTid('') }
  const stopRef = useRef(stop); stopRef.current = stop

  useEffect(() => {
    const k = (e: KeyboardEvent) => { const mod = e.metaKey || e.ctrlKey; const typing = /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setDlg('search') } else if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); newChat() }
      else if (mod && e.key.toLowerCase() === 'j') { e.preventDefault(); setPane(p => { keep('corva-pane', p ? 'off' : 'on'); return !p }) } else if (mod && e.key === '.') { e.preventDefault(); stopRef.current() }
      else if (!typing && e.key === '/') { e.preventDefault(); setDlg('search') } else if (!typing && e.key === '?') { e.preventDefault(); setDlg('keys') } }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })

  const open = (id: string) => { setTid(id); setView('chat'); setFocus('') }
  const asking = items.filter(i => i.kind === 'ask' && i.result === 'open').length

  return <div className={`app${side ? '' : ' closed'}${pane && view === 'chat' ? ' withpane' : ''}`}>
    <nav aria-label="Main">
      <div className="brand"><img src="/corva-icon.svg" alt="" /><b>Corva</b><button className="icon" aria-label="Hide sidebar" onClick={() => setSide(false)}><LayoutLeft size={16} strokeWidth={1.75} /></button></div>
      <button className="newchat" onClick={newChat}><Plus size={16} strokeWidth={1.75} />New chat<kbd>⌘N</kbd></button>
      <button className="nav" aria-current={view === 'agents' ? 'page' : undefined} onClick={() => setView('agents')}><Users01 size={16} strokeWidth={1.75} />Agents<em>{agents.length}</em></button>
      <button className="nav" aria-current={view === 'autos' ? 'page' : undefined} onClick={() => setView('autos')}><Clock size={16} strokeWidth={1.75} />Automations<em>{autos.length}</em></button>
      <button className="nav" onClick={() => setDlg('search')}><SearchLg size={16} strokeWidth={1.75} />Search<kbd>/</kbd></button>
      <h3>Recents</h3>
      <div className="recents">{threads.length === 0 && <p className="muted pad">Your chats appear here.</p>}
        {threads.map(t => { const a = agents.find(x => x.id === t.agent) ?? agents[0]; return <div key={t.id} className={`thread${t.id === tid && view === 'chat' ? ' on' : ''}`}><button onClick={() => open(t.id)} title={t.title}><Avatar a={a} size={18} /><span>{t.title}</span><small>{ago(t.at)}</small></button><button className="icon x" aria-label={`Delete ${t.title}`} onClick={() => dropThread(t.id)}><Trash01 size={13} strokeWidth={1.75} /></button></div> })}</div>
      <div className="foot"><div className="status-line"><i className={`pulse ${s.link === 'ready' ? 'on' : s.link === 'connecting' ? 'wait' : ''}`} />{s.link === 'ready' ? `${s.provider || 'Brain'} · ${s.mode}` : s.link === 'connecting' ? 'Connecting…' : 'Offline'}</div>
        <div className="who"><i aria-hidden>{(name || 'Y')[0].toUpperCase()}</i><span>{name || 'You'}</span><button className="icon" aria-label="Shortcuts" onClick={() => setDlg('keys')}><HelpCircle size={15} strokeWidth={1.75} /></button><button className="icon" aria-label="Settings" onClick={() => setDlg('settings')}><Settings01 size={15} strokeWidth={1.75} /></button></div></div>
    </nav>
    <main>
      <header className="top">{!side && <button className="icon" aria-label="Show sidebar" onClick={() => setSide(true)}><LayoutLeft size={16} strokeWidth={1.75} /></button>}
        <h1>{view === 'agents' ? 'Agents' : view === 'autos' ? 'Automations' : <><Avatar a={agent} size={22} /><span className="title">{thread?.title ?? 'New chat'}</span><span className="muted">with {agent.name}</span></>}</h1>
        <span className="grow" />{asking > 0 && <span className="loz warn">{asking} waiting for you</span>}
        {view === 'chat' && <button className={`ghost${pane ? ' on' : ''}`} aria-pressed={pane} onClick={() => setPane(p => { keep('corva-pane', p ? 'off' : 'on'); return !p })}><Monitor01 size={16} strokeWidth={1.75} />Computer</button>}
        {view === 'autos' && <button className="primary" onClick={() => setAutoEdit({ id: '', name: '', agent: 'tofu', prompt: '', every: 'manual', last: Date.now() })}><Plus size={15} strokeWidth={1.75} />New automation</button>}
        {view === 'agents' && <button className="primary" onClick={() => setEdit({ id: '', name: '', role: '', brief: '', hue: Math.floor(Math.random() * 360) })}><Plus size={15} strokeWidth={1.75} />New agent</button>}</header>
      {s.link === 'offline' && <div className="notice bad" role="alert">{s.error || 'The Corva brain is not running.'}<span className="grow" /><button onClick={brain.reconnect}>Retry</button><button onClick={() => { keep('corva-brain', DEMO); setUrl(DEMO) }}>Try the demo</button></div>}
      {view === 'autos' ? <AutosPage autos={autos} agents={agents} run={runAuto} edit={setAutoEdit} ready={s.link === 'ready'} /> : view === 'agents' ? <AgentsPage agents={agents} threads={threads} chat={id => { setPick(id); newChat() }} edit={setEdit} /> :
        <div className="chat">{items.length === 0 ? <Empty name={name} agent={agent} pick={t => dispatchEvent(new CustomEvent('corva-prefill', { detail: t }))} /> : <Feed items={items} s={s} agent={agent} focus={focus} setFocus={id => { setFocus(id); setPane(true) }} answer={brain.answer} stopTask={id => brain.task('dismiss', id)} running={running} />}
          <Composer agent={agent} agents={agents} setAgent={setPick} locked={!!thread} mode={mode} setMode={m => { keep('corva-mode', m); setMode(m) }} link={s.link} send={send} running={running} stop={stop} /></div>}
    </main>
    {pane && view === 'chat' && <Computer s={s} thread={tid} focus={focus} setFocus={setFocus} stop={stop} running={running} />}
    <Toasts />
    {dlg === 'keys' && <Shortcuts close={() => setDlg('')} />}
    {dlg === 'search' && <Search close={() => setDlg('')} threads={threads} agents={agents} open={id => { open(id); setDlg('') }} chat={id => { setPick(id); newChat(); setDlg('') }} />}
    {dlg === 'settings' && <Settings close={() => setDlg('')} name={name} setName={n => { keep('corva-name', n); setName(n) }} url={url} setUrl={u => { keep('corva-brain', u); setUrl(u) }} />}
    {autoEdit && <AutoEditor a={autoEdit} agents={agents} close={() => setAutoEdit(null)} save={a => { const full = { ...a, id: a.id || uid() }; const all = autos.some(x => x.id === full.id) ? autos.map(x => x.id === full.id ? full : x) : [...autos, full]; setAutos(all); saveAutos(all); setAutoEdit(null); toast(`Saved ${full.name}`) }} remove={a => { const all = autos.filter(x => x.id !== a.id); setAutos(all); saveAutos(all); setAutoEdit(null) }} />}
    {edit && <Editor agent={edit} close={() => setEdit(null)} save={a => { const full = { ...a, id: a.id || uid() }; mutate(agents.some(x => x.id === full.id) ? agents.map(x => x.id === full.id ? full : x) : [...agents, full]); setEdit(null); toast(`Saved ${full.name}`) }} remove={a => { mutate(agents.filter(x => x.id !== a.id)); setEdit(null); toast(`Removed ${a.name}`) }} />}
  </div>
}

function AutosPage({ autos, agents, run, edit, ready }: { autos: Automation[]; agents: Agent[]; run: (a: Automation) => void; edit: (a: Automation) => void; ready: boolean }) {
  return <div className="autos"><p className="muted lead">Automations are requests you save once and run again: on demand, or every hour or day while Corva is open. They follow the current mode, so each step is still planned and checked, and risky ones ask you first.</p>
    {autos.length === 0 ? <div className="empty"><Clock size={28} strokeWidth={1.5} /><b>No automations yet</b><p className="muted">Save a request you do often, like a morning check of your inbox.</p></div> :
      <div className="autolist">{autos.map(a => { const who = agents.find(x => x.id === a.agent) ?? agents[0]; return <div key={a.id} className="auto"><Avatar a={who} size={32} /><div><b>{a.name}</b><p>{a.prompt}</p></div><span className="loz">{a.every === 'manual' ? 'On demand' : `Every ${a.every === 'hourly' ? 'hour' : 'day'}`}</span><button onClick={() => edit(a)}>Edit</button><button className="primary" disabled={!ready} onClick={() => run(a)}>Run now</button></div> })}</div>}</div>
}

function AutoEditor({ a: start, agents, close, save, remove }: { a: Automation; agents: Agent[]; close: () => void; save: (a: Automation) => void; remove: (a: Automation) => void }) {
  const [a, setA] = useState(start)
  return <Modal title={start.id ? 'Edit automation' : 'New automation'} close={close}><form onSubmit={e => { e.preventDefault(); if (a.name.trim() && a.prompt.trim()) save({ ...a, name: a.name.trim(), prompt: a.prompt.trim() }) }}>
    <label className="field"><span>Name</span><input autoFocus value={a.name} maxLength={60} onChange={e => setA({ ...a, name: e.target.value })} /></label>
    <label className="field"><span>Agent</span><select value={a.agent} onChange={e => setA({ ...a, agent: e.target.value })}>{agents.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
    <label className="field"><span>Request</span><textarea rows={4} value={a.prompt} onChange={e => setA({ ...a, prompt: e.target.value })} placeholder="What should the agent do?" /></label>
    <div className="field"><span>Runs</span><div className="seg" role="group" aria-label="Runs">{(['manual', 'hourly', 'daily'] as const).map(v => <button type="button" key={v} aria-pressed={a.every === v} onClick={() => setA({ ...a, every: v, last: Date.now() })}>{v === 'manual' ? 'On demand' : v === 'hourly' ? 'Hourly' : 'Daily'}</button>)}</div><small>Timed runs only happen while Corva is open and the brain is connected.</small></div>
    <footer>{start.id && <button type="button" className="danger" onClick={() => remove(start)}>Delete</button>}<span className="grow" /><button className="primary" type="submit" disabled={!a.name.trim() || !a.prompt.trim()}>Save</button></footer></form></Modal>
}

function AgentsPage({ agents, threads, chat, edit }: { agents: Agent[]; threads: Thread[]; chat: (id: string) => void; edit: (a: Agent) => void }) {
  return <div className="agents"><p className="muted lead">Agents are roles Corva can take. Each one has a brief that shapes how it plans, and its own chats. They all use the same brain, and every action still passes the safety check.</p>
    <div className="grid">{agents.map(a => <article key={a.id} className="agentcard"><header><Avatar a={a} size={36} /><div><h2>{a.name}</h2><p className="muted">{a.role || 'Custom agent'}</p></div></header><p className="brief">{a.brief || 'No brief yet.'}</p>
      <footer><span className="muted">{threads.filter(t => t.agent === a.id).length} chats</span><span className="grow" /><button onClick={() => edit(a)}>{a.builtin ? 'View' : 'Edit'}</button><button className="primary" onClick={() => chat(a.id)}>Chat</button></footer></article>)}</div></div>
}

function Modal({ title, close, children, wide }: { title: string; close: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null); useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} className={wide ? 'wide' : ''} onClose={close} onClick={e => { if (e.target === ref.current) close() }}><header><h2>{title}</h2><button className="icon" aria-label="Close" onClick={close}><X size={16} strokeWidth={1.75} /></button></header>{children}</dialog>
}

function Editor({ agent, close, save, remove }: { agent: Agent; close: () => void; save: (a: Agent) => void; remove: (a: Agent) => void }) {
  const [a, setA] = useState(agent); const ro = !!agent.builtin
  return <Modal title={ro ? agent.name : agent.id ? 'Edit agent' : 'New agent'} close={close}><form onSubmit={e => { e.preventDefault(); if (a.name.trim() && !ro) save({ ...a, name: a.name.trim() }) }}>
    <label className="field"><span>Name</span><input value={a.name} readOnly={ro} autoFocus onChange={e => setA({ ...a, name: e.target.value })} maxLength={32} /></label>
    <label className="field"><span>What it does</span><input value={a.role} readOnly={ro} onChange={e => setA({ ...a, role: e.target.value })} maxLength={80} placeholder="One line shown on its card" /></label>
    <label className="field"><span>Brief</span><textarea rows={6} value={a.brief} readOnly={ro} onChange={e => setA({ ...a, brief: e.target.value })} placeholder="How it should behave. This is sent ahead of every request." /><small>{ro ? 'Built-in agents cannot be changed.' : 'Keep it short. It cannot override the safety check.'}</small></label>
    {!ro && <label className="field"><span>Colour</span><input type="range" min="0" max="360" value={a.hue} onChange={e => setA({ ...a, hue: Number(e.target.value) })} style={{ accentColor: hue(a) }} /></label>}
    <footer>{!ro && agent.id && <button type="button" className="danger" onClick={() => remove(agent)}>Delete</button>}<span className="grow" />{!ro && <button className="primary" type="submit" disabled={!a.name.trim()}>Save</button>}</footer></form></Modal>
}

function Search({ close, threads, agents, open, chat }: { close: () => void; threads: Thread[]; agents: Agent[]; open: (id: string) => void; chat: (id: string) => void }) {
  const [q, setQ] = useState(''); const [at, setAt] = useState(0); const w = q.toLowerCase()
  const rows = [...agents.filter(a => a.name.toLowerCase().includes(w)).map(a => ({ k: 'a' + a.id, text: `Chat with ${a.name}`, note: 'Agent', run: () => chat(a.id) })), ...threads.filter(t => t.title.toLowerCase().includes(w)).slice(0, 8).map(t => ({ k: t.id, text: t.title, note: 'Chat', run: () => open(t.id) }))]
  const ref = useRef<HTMLDialogElement>(null); useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} className="bare" onClose={close} onClick={e => { if (e.target === ref.current) close() }}><div className="cmd"><SearchLg size={17} strokeWidth={1.75} /><input autoFocus aria-label="Search" placeholder="Search chats and agents" value={q} onChange={e => { setQ(e.target.value); setAt(0) }} onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt((at + 1) % Math.max(rows.length, 1)) } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((at + rows.length - 1) % Math.max(rows.length, 1)) } else if (e.key === 'Enter') { e.preventDefault(); rows[at]?.run() } }} /></div>
    <div className="cmdlist">{rows.map((r, i) => <button key={r.k} className={i === at ? 'on' : ''} onMouseEnter={() => setAt(i)} onClick={r.run}><span>{r.text}</span><small>{r.note}</small></button>)}{!rows.length && <p className="muted pad">Nothing matches.</p>}</div></dialog>
}

function Settings({ close, name, setName, url, setUrl }: { close: () => void; name: string; setName: (n: string) => void; url: string; setUrl: (u: string) => void }) {
  const [theme, setTheme] = useState(() => store('corva-theme', 'system')); const [pal, setPal] = useState(() => store('corva-palette', 'violet')); const [glass, setGlass] = useState(() => store('corva-glass', 'off') === 'on'); const [draft, setDraft] = useState(url); const [me, setMe] = useState(name)
  const COL: Record<string, string> = { violet: '#5b4df0', ocean: '#1f78d1', ember: '#d4531b', graphite: '#3a3935' }
  return <Modal title="Settings" close={close}>
    <label className="field"><span>Your name</span><input value={me} onChange={e => setMe(e.target.value)} onBlur={() => setName(me.trim())} maxLength={60} /></label>
    <div className="field"><span>Theme</span><div className="seg" role="group" aria-label="Theme">{['light', 'dark', 'system'].map(t => <button key={t} aria-pressed={theme === t} onClick={() => { setTheme(t); applyTheme(t) }}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div></div>
    <div className="field"><span>Accent</span><div className="swatches" role="group" aria-label="Accent">{Object.entries(COL).map(([k, c]) => <button key={k} aria-label={k} aria-pressed={pal === k} style={{ background: c }} onClick={() => { setPal(k); keep('corva-palette', k); document.documentElement.dataset.palette = k }} />)}</div></div>
    <div className="field"><span>Glass</span><div className="seg" role="group" aria-label="Glass">{['off', 'on'].map(g => <button key={g} aria-pressed={glass === (g === 'on')} onClick={() => { setGlass(g === 'on'); keep('corva-glass', g); document.documentElement.dataset.glass = g }}>{g === 'on' ? 'On' : 'Off'}</button>)}</div><small>Frosted dialogs and menus.</small></div>
    <label className="field"><span>Brain address</span><input value={draft} onChange={e => setDraft(e.target.value)} /><small>Start the brain with <code>corva serve</code>. Use <code>demo</code> to explore with nothing running.</small></label>
    <footer><span className="grow" /><button className="primary" disabled={draft === url} onClick={() => { setUrl(draft); toast('Brain address saved'); close() }}>Save address</button></footer></Modal>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
