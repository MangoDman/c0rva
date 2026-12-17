import { StrictMode, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import { Badge, Button, Field, Icon, IconButton, Input, Modal, Segmented, Select, Slider, Switch, Tabs, TextArea, toast, Toasts } from './kit'
import { DEFAULT_URL, DEMO, native, rememberBrief, useBrain, type Mode } from './brain'
import { BUILTIN, dueAutos, hue, loadAgents, loadAutos, loadFeed, loadThreads, saveAgents, saveAutos, saveFeed, saveThreads, uid, type Agent, type Automation, type Thread } from './agents'
import { Avatar, Composer, Empty, Feed } from './chat'
import { Computer } from './computer'
import { Mark } from './art'
import { Companion } from './companion'
import { Shortcuts } from './shortcuts'
import { keep, store } from './store'
import { play, setSound, setVolume, soundOn, soundVolume } from './sounds'
import './style.css'

BUILTIN.forEach(a => rememberBrief(a.brief))
export function applyTheme(t: string) { keep('corva-theme', t); if (native) void import('@tauri-apps/api/core').then(c => c.invoke('app_theme', { theme: t })); document.documentElement.dataset.theme = t === 'system' ? (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light') : t }
const ago = (t: number) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? 'now' : s < 3600 ? `${Math.round(s / 60)}m` : s < 86400 ? `${Math.round(s / 3600)}h` : `${Math.round(s / 86400)}d` }

function App() {
  const [agents, setAgents] = useState<Agent[]>(loadAgents); const [threads, setThreads] = useState<Thread[]>(loadThreads)
  const [view, setView] = useState<'chat' | 'agents' | 'autos'>('chat'); const [tid, setTid] = useState(''); const [pick, setPick] = useState('corva')
  const [side, setSide] = useState(true); const [pane, setPane] = useState(store('corva-pane', 'off') === 'on'); const [focus, setFocus] = useState('')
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
  useEffect(() => { const f = () => { const g = store('corva-goto', ''); if (g) { keep('corva-goto', ''); open(g) } }; addEventListener('focus', f); return () => removeEventListener('focus', f) }) // eslint-disable-line react-hooks/exhaustive-deps
  const asking = items.filter(i => i.kind === 'ask' && i.result === 'open').length

  return <><div className={`app${side ? '' : ' closed'}${pane && view === 'chat' ? ' withpane' : ''}`}>
    <nav aria-label="Main">
      <div className="brand"><Mark size={24} /><b>Corva</b><IconButton icon="sidebar" label="Hide sidebar" onClick={() => setSide(false)} /></div>
      <Button variant="primary" className="newchat" icon="plus" onClick={newChat}>New chat<kbd className="k-kbd">⌘N</kbd></Button>
      <button type="button" className="k-btn nav" aria-current={view === 'agents' ? 'page' : undefined} onClick={() => setView('agents')}><Icon name="agents" size={16} />Agents<em>{agents.length}</em></button>
      <button type="button" className="k-btn nav" aria-current={view === 'autos' ? 'page' : undefined} onClick={() => setView('autos')}><Icon name="clock" size={16} />Automations<em>{autos.length}</em></button>
      <button type="button" className="k-btn nav" onClick={() => setDlg('search')}><Icon name="search" size={16} />Search<kbd className="k-kbd">/</kbd></button>
      <h3>Recents</h3>
      <div className="recents">{threads.length === 0 && <p className="muted pad">Your chats appear here.</p>}
        {threads.map(t => { const a = agents.find(x => x.id === t.agent) ?? agents[0]; return <div key={t.id} className={`thread${t.id === tid && view === 'chat' ? ' on' : ''}`}><button type="button" className="k-btn" onClick={() => open(t.id)} title={t.title}><Avatar a={a} size={18} /><span>{t.title}</span><small>{ago(t.at)}</small></button><IconButton className="x" icon="trash" size={15} label={`Delete ${t.title}`} onClick={() => dropThread(t.id)} /></div> })}</div>
      <div className="foot"><div className="status-line"><i className={`pulse ${s.link === 'ready' ? 'on' : s.link === 'connecting' ? 'wait' : ''}`} />{s.link === 'ready' ? `${s.provider || 'Brain'} · ${s.mode}` : s.link === 'connecting' ? 'Connecting…' : 'Offline'}</div>
        <div className="who"><i aria-hidden>{(name || 'Y')[0].toUpperCase()}</i><span>{name || 'You'}</span><IconButton icon="help" label="Shortcuts" onClick={() => setDlg('keys')} /><IconButton icon="settings" label="Settings" onClick={() => setDlg('settings')} /></div></div>
    </nav>
    <main data-working={running && view === 'chat' ? '' : undefined}>
      <header className="top">{!side && <IconButton icon="sidebar" label="Show sidebar" onClick={() => setSide(true)} />}
        <div className="crumbs" role="navigation" aria-label="Breadcrumb"><span>Corva</span><i>/</i>{view === 'agents' ? <b>Agents</b> : view === 'autos' ? <b>Automations</b> : <><span>Chats</span><i>/</i><Avatar a={agent} size={18} /><b>{thread?.title ?? 'New chat'}</b></>}</div>
        <span className="grow" />{asking > 0 && <Badge tone="warn">{asking} waiting for you</Badge>}
        {native && <Button variant="ghost" title="Show or hide Corva (Option+Space)" onClick={() => void import('@tauri-apps/api/core').then(c => c.invoke('companion_toggle'))}><Mark size={16} />Corva</Button>}
        {view === 'chat' && <Button variant="ghost" icon="monitor" aria-pressed={pane} className={pane ? 'on' : ''} onClick={() => setPane(p => { keep('corva-pane', p ? 'off' : 'on'); return !p })}>Computer</Button>}
        {view === 'autos' && <Button variant="primary" icon="plus" onClick={() => setAutoEdit({ id: '', name: '', agent: 'corva', prompt: '', every: 'manual', last: Date.now() })}>New automation</Button>}
        {view === 'agents' && <Button variant="primary" icon="plus" onClick={() => setEdit({ id: '', name: '', role: '', brief: '', hue: Math.floor(Math.random() * 360) })}>New agent</Button>}</header>
      {s.link === 'offline' && <div className="notice bad" role="alert">{s.error || 'The Corva brain is not running.'}<span className="grow" /><Button onClick={brain.reconnect}>Try again</Button><Button onClick={() => { keep('corva-brain', DEMO); setUrl(DEMO) }}>Try the demo</Button></div>}
      {view === 'autos' ? <AutosPage autos={autos} agents={agents} run={runAuto} edit={setAutoEdit} ready={s.link === 'ready'} /> : view === 'agents' ? <AgentsPage agents={agents} threads={threads} chat={id => { setPick(id); newChat() }} edit={setEdit} /> :
        <div className="chat">{items.length === 0 ? <Empty name={name} pick={t => dispatchEvent(new CustomEvent('corva-prefill', { detail: t }))} /> : <Feed items={items} s={s} agent={agent} focus={focus} setFocus={id => { setFocus(id); setPane(true) }} answer={brain.answer} stopTask={id => brain.task('dismiss', id)} running={running} />}
          <Composer agent={agent} agents={agents} setAgent={setPick} locked={!!thread} mode={mode} setMode={m => { keep('corva-mode', m); setMode(m) }} link={s.link} send={send} running={running} stop={stop} /></div>}
    </main>
    {pane && view === 'chat' && <Computer s={s} thread={tid} focus={focus} setFocus={setFocus} stop={stop} running={running} />}
    <Toasts />
    {dlg === 'keys' && <Shortcuts close={() => setDlg('')} />}
    {dlg === 'search' && <Search close={() => setDlg('')} threads={threads} agents={agents} open={id => { open(id); setDlg('') }} chat={id => { setPick(id); newChat(); setDlg('') }} />}
    {dlg === 'settings' && <Settings close={() => setDlg('')} name={name} setName={n => { keep('corva-name', n); setName(n) }} url={url} setUrl={u => { keep('corva-brain', u); setUrl(u) }} />}
    {autoEdit && <AutoEditor a={autoEdit} agents={agents} close={() => setAutoEdit(null)} save={a => { const full = { ...a, id: a.id || uid() }; const all = autos.some(x => x.id === full.id) ? autos.map(x => x.id === full.id ? full : x) : [...autos, full]; setAutos(all); saveAutos(all); setAutoEdit(null); toast(`Saved ${full.name}`) }} remove={a => { const all = autos.filter(x => x.id !== a.id); setAutos(all); saveAutos(all); setAutoEdit(null) }} />}
    {edit && <Editor agent={edit} close={() => setEdit(null)} save={a => { const full = { ...a, id: a.id || uid() }; mutate(agents.some(x => x.id === full.id) ? agents.map(x => x.id === full.id ? full : x) : [...agents, full]); setEdit(null); toast(`Saved ${full.name}`) }} remove={a => { mutate(agents.filter(x => x.id !== a.id)); setEdit(null); toast(`Removed ${a.name}`) }} />}
  </div></>
}

function AutosPage({ autos, agents, run, edit, ready }: { autos: Automation[]; agents: Agent[]; run: (a: Automation) => void; edit: (a: Automation) => void; ready: boolean }) {
  return <div className="autos"><header className="page"><div><h2>Automations</h2><p>Requests you save once and run again.</p></div></header><p className="muted lead">Automations are requests you save once and run again: whenever you like, or every hour or day while Corva is open. They follow the current mode, so each step is still planned and checked, and risky ones ask you first.</p>
    {autos.length === 0 ? <div className="k-empty"><Icon name="clock" size={30} /><b>No automations yet</b><p>Save a request you do often, like a morning check of your inbox.</p></div> :
      <div className="autolist">{autos.map(a => { const who = agents.find(x => x.id === a.agent) ?? agents[0]; return <div key={a.id} className="auto"><Avatar a={who} size={34} /><div><b>{a.name}</b><p>{a.prompt}</p></div><Badge>{a.every === 'manual' ? 'Whenever you like' : `Every ${a.every === 'hourly' ? 'hour' : 'day'}`}</Badge><Button onClick={() => edit(a)}>Edit</Button><Button variant="primary" disabled={!ready} onClick={() => run(a)}>Run now</Button></div> })}</div>}</div>
}

function AutoEditor({ a: start, agents, close, save, remove }: { a: Automation; agents: Agent[]; close: () => void; save: (a: Automation) => void; remove: (a: Automation) => void }) {
  const [a, setA] = useState(start)
  return <Modal title={start.id ? 'Edit automation' : 'New automation'} onClose={close}><form onSubmit={e => { e.preventDefault(); if (a.name.trim() && a.prompt.trim()) save({ ...a, name: a.name.trim(), prompt: a.prompt.trim() }) }}>
    <Field label="Name"><Input autoFocus value={a.name} maxLength={60} onChange={e => setA({ ...a, name: e.target.value })} /></Field>
    <Field label="Agent"><Select value={a.agent} onChange={e => setA({ ...a, agent: e.target.value })}>{agents.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
    <Field label="What should it do?"><TextArea rows={4} value={a.prompt} onChange={e => setA({ ...a, prompt: e.target.value })} placeholder="Describe it like you would to a friend" /></Field>
    <Field label="How often?" hint="Timed runs only happen while Corva is open and the brain is connected."><Segmented label="How often" value={a.every} onChange={v => setA({ ...a, every: v, last: Date.now() })} options={[{ value: 'manual', label: 'Whenever' }, { value: 'hourly', label: 'Hourly' }, { value: 'daily', label: 'Daily' }]} /></Field>
    <footer>{start.id && <Button variant="danger" onClick={() => remove(start)}>Delete</Button>}<span className="grow" /><Button variant="primary" type="submit" disabled={!a.name.trim() || !a.prompt.trim()}>Save</Button></footer></form></Modal>
}

function AgentsPage({ agents, threads, chat, edit }: { agents: Agent[]; threads: Thread[]; chat: (id: string) => void; edit: (a: Agent) => void }) {
  return <div className="agents"><header className="page"><div><h2>Agents</h2><p>Helpers Corva can be, each with its own brief.</p></div></header><p className="muted lead">Agents are helpers Corva can be. Each has a short brief that shapes how it plans, and its own chats. They all share one brain, and every action still passes the safety check.</p>
    <div className="grid">{agents.map(a => <article key={a.id} className="agentcard"><header><Avatar a={a} size={40} /><div><h2>{a.name}</h2><p className="muted">{a.role || 'Custom agent'}</p></div></header><p className="brief">{a.brief || 'No brief yet.'}</p>
      <div className="tags"><Badge>{a.builtin ? 'Built in' : 'Custom'}</Badge><Badge tone="good">Safety checked</Badge></div><footer><span className="muted">{threads.filter(t => t.agent === a.id).length} chats</span><span className="grow" /><Button onClick={() => edit(a)}>{a.builtin ? 'View' : 'Edit'}</Button><Button variant="primary" onClick={() => chat(a.id)}>Chat</Button></footer></article>)}</div></div>
}

function Editor({ agent, close, save, remove }: { agent: Agent; close: () => void; save: (a: Agent) => void; remove: (a: Agent) => void }) {
  const [a, setA] = useState(agent); const ro = !!agent.builtin
  return <Modal title={ro ? agent.name : agent.id ? 'Edit agent' : 'New agent'} onClose={close}><form onSubmit={e => { e.preventDefault(); if (a.name.trim() && !ro) save({ ...a, name: a.name.trim() }) }}>
    <Field label="Name"><Input value={a.name} readOnly={ro} autoFocus onChange={e => setA({ ...a, name: e.target.value })} maxLength={32} /></Field>
    <Field label="What it does"><Input value={a.role} readOnly={ro} onChange={e => setA({ ...a, role: e.target.value })} maxLength={80} placeholder="One line shown on its card" /></Field>
    <Field label="Brief" hint={ro ? 'Built-in agents cannot be changed.' : 'Keep it short. It cannot override the safety check.'}><TextArea rows={6} value={a.brief} readOnly={ro} onChange={e => setA({ ...a, brief: e.target.value })} placeholder="How it should behave. This is sent ahead of every request." /></Field>
    {!ro && <Field label="Colour"><input type="range" min="0" max="360" value={a.hue} onChange={e => setA({ ...a, hue: Number(e.target.value) })} /></Field>}
    <footer>{!ro && agent.id && <Button variant="danger" onClick={() => remove(agent)}>Delete</Button>}<span className="grow" />{!ro && <Button variant="primary" type="submit" disabled={!a.name.trim()}>Save</Button>}</footer></form></Modal>
}

function Search({ close, threads, agents, open, chat }: { close: () => void; threads: Thread[]; agents: Agent[]; open: (id: string) => void; chat: (id: string) => void }) {
  const [q, setQ] = useState(''); const [at, setAt] = useState(0); const w = q.toLowerCase()
  const rows = [...agents.filter(a => a.name.toLowerCase().includes(w)).map(a => ({ k: 'a' + a.id, text: `Chat with ${a.name}`, note: 'Agent', run: () => chat(a.id) })), ...threads.filter(t => t.title.toLowerCase().includes(w)).slice(0, 8).map(t => ({ k: t.id, text: t.title, note: 'Chat', run: () => open(t.id) }))]
  const n = Math.max(rows.length, 1)
  return <Modal title="Search" bare onClose={close}><div className="cmd"><Icon name="search" size={18} /><input autoFocus aria-label="Search chats and agents" placeholder="Search chats and agents" value={q} onChange={e => { setQ(e.target.value); setAt(0) }} onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt((at + 1) % n) } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((at + n - 1) % n) } else if (e.key === 'Enter') { e.preventDefault(); rows[at]?.run() } }} /></div>
    <div className="cmdlist">{rows.map((r, i) => <button key={r.k} type="button" className={i === at ? 'on' : ''} onMouseEnter={() => setAt(i)} onClick={r.run}><span>{r.text}</span><small>{r.note}</small></button>)}{!rows.length && <p className="muted pad">Nothing matches.</p>}</div></Modal>
}

const ACCENTS: [string, string, string][] = [['blue', 'Blue', '#0a84ff'], ['teal', 'Teal', '#12b5a6'], ['green', 'Green', '#30b455'], ['orange', 'Orange', '#ff7a1a'], ['rose', 'Rose', '#ff375f'], ['graphite', 'Graphite', '#6e6e73']]
/** Apply and remember a look setting on this window; other windows pick it up from storage. */
export function setLook(key: 'accent' | 'haze' | 'density' | 'glass', v: string) { keep(`corva-${key}`, v); document.documentElement.dataset[key] = v }

/** Whether the computer engine (screen, mouse, keyboard, accessibility) is part of this app, and what it may use. */
function Engine() {
  const [st, setSt] = useState<{ found: boolean } | null>(null); const [report, setReport] = useState(''); const [busy, setBusy] = useState(false)
  useEffect(() => { if (native) void import('@tauri-apps/api/core').then(c => c.invoke<{ found: boolean }>('engine_status')).then(setSt, () => setSt({ found: false })) }, [])
  if (!native) return <p className="muted">The computer engine runs in the Corva app. This page only shows chat.</p>
  const check = async () => { setBusy(true); try { const c = await import('@tauri-apps/api/core'); setReport(await c.invoke<string>('engine_doctor')) } catch (e) { setReport(String(e)) } finally { setBusy(false) } }
  return <Field label="Computer engine" hint="Lets Corva see the screen and use the mouse and keyboard, with the same safety checks as the Corva Mac app.">
    <div className="row2"><span>{st == null ? 'Looking…' : st.found ? 'Installed' : 'Not installed. Chat and plans work; nothing acts on your computer.'}</span>{st?.found && <Button onClick={() => void check()} disabled={busy}>{busy ? 'Checking…' : 'Check permissions'}</Button>}</div>
    {report && <pre className="report">{report}</pre>}</Field>
}

function Settings({ close, name, setName, url, setUrl }: { close: () => void; name: string; setName: (n: string) => void; url: string; setUrl: (u: string) => void }) {
  const [tab, setTab] = useState<'general' | 'look' | 'sound' | 'connect'>('general')
  const [theme, setTheme] = useState(() => store('corva-theme', 'system')); const [accent, setAccent] = useState(() => store('corva-accent', 'blue')); const [haze, setHaze] = useState(() => store('corva-haze', 'soft')); const [density, setDensity] = useState(() => store('corva-density', 'compact'))
  const [snd, setSnd] = useState(soundOn()); const [vol, setVol] = useState(soundVolume()); const [glass, setGlass] = useState(() => store('corva-glass', 'off') === 'on'); const [draft, setDraft] = useState(url); const [me, setMe] = useState(name)
  return <Modal title="Settings" onClose={close}>
    <Tabs label="Settings sections" value={tab} onChange={setTab} tabs={[{ value: 'general', label: 'General' }, { value: 'look', label: 'Appearance' }, { value: 'sound', label: 'Sound' }, { value: 'connect', label: 'Connection' }]} />
    <div className="settings-tab">
      {tab === 'general' && <><Field label="Your name" hint="Used in the greeting."><Input value={me} onChange={e => setMe(e.target.value)} onBlur={() => setName(me.trim())} maxLength={60} /></Field>
        <Field label="Mode" hint="Practice plans every step and posts nothing. Show me explains each step and never acts."><span className="muted">Choose it under the message box in any chat.</span></Field></>}
      {tab === 'look' && <>
        <Field label="Theme"><Segmented label="Theme" value={theme} onChange={t => { setTheme(t); applyTheme(t) }} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'Automatic' }]} /></Field>
        <Field label="Colour" hint="Changes the orb, the haze, the glows and buttons together."><div className="swatches" role="radiogroup" aria-label="Colour">{ACCENTS.map(([k, label, c]) => <button key={k} type="button" role="radio" aria-checked={accent === k} aria-label={label} title={label} className={accent === k ? 'on' : ''} style={{ ['--sw' as string]: c }} onClick={() => { setAccent(k); setLook('accent', k) }} />)}</div></Field>
        <Field label="Haze" hint="The soft light behind your conversation."><Segmented label="Haze" value={haze} onChange={h => { setHaze(h); setLook('haze', h) }} options={[{ value: 'off', label: 'Off' }, { value: 'soft', label: 'Soft' }, { value: 'rich', label: 'Rich' }]} /></Field>
        <Field label="Density" hint="Compact fits more on screen."><Segmented label="Density" value={density} onChange={d => { setDensity(d); setLook('density', d) }} options={[{ value: 'compact', label: 'Compact' }, { value: 'comfortable', label: 'Comfortable' }]} /></Field>
        <div className="row2"><div><b>Frosted glass</b><small>Soft, see-through dialogs and menus.</small></div><Switch label="Frosted glass" checked={glass} onChange={g => { setGlass(g); setLook('glass', g ? 'on' : 'off') }} /></div></>}
      {tab === 'sound' && <><div className="row2"><div><b>Sound effects</b><small>Soft sounds when the ask bar opens, asks for you, and finishes.</small></div><Switch label="Sound effects" checked={snd} onChange={v => { setSnd(v); setSound(v); if (v) play('tap') }} /></div>
        <Field label="Volume"><Slider label="Volume" value={vol} disabled={!snd} onChange={v => { setVol(v); setVolume(v) }} /></Field>
        <Button onClick={() => play('done')} disabled={!snd}>Play a sound</Button></>}
      {tab === 'connect' && <Engine />}
      {tab === 'connect' && <Field label="Brain address" hint="Start the brain with `corva serve`. Use `demo` to try things with nothing running."><Input value={draft} onChange={e => setDraft(e.target.value)} /></Field>}
    </div>
    {tab === 'connect' && <footer><span className="grow" /><Button variant="primary" disabled={draft === url} onClick={() => { setUrl(draft); toast('Brain address saved'); close() }}>Save address</Button></footer>}</Modal>
}

if (native) { document.documentElement.classList.add('native'); void import('@tauri-apps/api/core').then(c => c.invoke('app_theme', { theme: store('corva-theme', 'system') })) }
createRoot(document.getElementById('root')!).render(<StrictMode>{location.hash === '#/companion' ? <Companion /> : <App />}</StrictMode>)
