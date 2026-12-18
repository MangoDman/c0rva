import { StrictMode, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import { Badge, Button, Field, Icon, IconButton, Input, Menu, Modal, Segmented, Select, Slider, Switch, Tabs, TextArea, toast, Toasts } from './kit'
import { DEFAULT_URL, DEMO, native, rememberBrief, useBrain, type Mode, type State, type Step } from './brain'
import { BUILTIN, dueAutos, hue, loadAgents, loadAutos, loadFeed, loadThreads, saveAgents, saveAutos, saveFeed, saveThreads, uid, type Agent, type Automation, type Thread } from './agents'
import { Avatar, Composer, Empty, Feed } from './chat'
import { AgentEditor, AgentsPage, AutoEditor, AutosPage, Palette } from './pages'
import { copyAgent } from './agents'
import { useVoice } from './voice'
import { AboutPane, LoginRow, HistoryPage, ModelsPane, PrivacyPane, SafetyPane, ShortcutsPane, VoicePane, Welcome, welcomed } from './screens'
import type { Action } from './find'
import { Computer } from './computer'
import { Mark } from './art'
import { Companion } from './companion'
import { NoticePill } from './notice'
import { launchBrain, rememberPlan, savedPlan, type Plan } from './launch'
import { Shortcuts } from './shortcuts'
import { keep, store } from './store'
import { play, setSound, setVolume, soundOn, soundVolume } from './sounds'
import './style.css'

BUILTIN.forEach(a => rememberBrief(a.brief))
export function applyTheme(t: string) { keep('corva-theme', t); if (native) void import('@tauri-apps/api/core').then(c => c.invoke('app_theme', { theme: t })); document.documentElement.dataset.theme = t === 'system' ? (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light') : t }
const ago = (t: number) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? 'now' : s < 3600 ? `${Math.round(s / 60)}m` : s < 86400 ? `${Math.round(s / 3600)}h` : `${Math.round(s / 86400)}d` }

const ACTIONS: Action[] = [
  { id: 'new', label: 'New chat', hint: '⌘N', icon: 'plus' }, { id: 'agents', label: 'Go to Agents', icon: 'agents' }, { id: 'autos', label: 'Go to Automations', icon: 'clock' },
  { id: 'theme', label: 'Switch light or dark', icon: 'sun', words: 'theme appearance mode night day' }, { id: 'pane', label: 'Show or hide the Computer view', hint: '⌘J', icon: 'monitor', words: 'screen pane' },
  ...(native ? [{ id: 'askbar', label: 'Open the ask bar', hint: '⌥Space', icon: 'chat' as const, words: 'siri notch' }] : []),
  ...(native ? [{ id: 'dictate', label: 'Dictate a message', icon: 'mic' as const, words: 'speak talk microphone type' }, { id: 'voicemode', label: 'Start voice mode', icon: 'voice' as const, words: 'live conversation talk speak' }] : []),
  { id: 'setup', label: 'Run setup again', icon: 'sparkle', words: 'welcome first run brain permissions' },
  { id: 'settings', label: 'Settings', icon: 'settings', words: 'colour haze density sound connection' }, { id: 'keys', label: 'Keyboard shortcuts', hint: '?', icon: 'help' },
]

function App() {
  const [agents, setAgents] = useState<Agent[]>(loadAgents); const [threads, setThreads] = useState<Thread[]>(loadThreads)
  const [view, setView] = useState<'chat' | 'agents' | 'autos' | 'history' | 'settings'>('chat'); const [tid, setTid] = useState(''); const [pick, setPick] = useState('corva')
  const [side, setSide] = useState(true); const [pane, setPane] = useState(store('corva-pane', 'off') === 'on'); const [focus, setFocus] = useState('')
  const [dlg, setDlg] = useState<'' | 'settings' | 'keys' | 'search' | 'welcome'>(() => welcomed() ? '' : 'welcome'); const [edit, setEdit] = useState<Agent | null>(null); const [autos, setAutos] = useState<Automation[]>(loadAutos); const [autoEdit, setAutoEdit] = useState<Automation | null>(null)
  const [name, setName] = useState(() => store('corva-name', '')); const [url, setUrl] = useState(() => store('corva-brain', DEFAULT_URL)); const [mode, setMode] = useState<Mode>(() => store('corva-mode', 'dry-run') as Mode)
  const brain = useBrain(url, mode); const s = brain.state; const voice = useVoice(brain.send, toast)
  useEffect(() => { brain.load(loadFeed()) }, [])           // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setTimeout(() => saveFeed(s.feed.map(i => i.kind === 'plan' ? { ...i, rows: i.steps.map(id => s.steps.find(x => x.id === id)).filter((x): x is Step => !!x) } : i)), 400); return () => clearTimeout(t) }, [s.feed])
  useEffect(() => { const f = () => { setView('chat'); setDlg('welcome') }; addEventListener('corva-onboard', f); return () => removeEventListener('corva-onboard', f) }, [])
  useEffect(() => { const el = document.getElementById('intro'); if (el) { setTimeout(() => el.classList.add('gone'), 600); setTimeout(() => el.remove(), 1100) } }, [])
  useEffect(() => { const m = matchMedia('(prefers-color-scheme:dark)'); const f = () => { if (store('corva-theme', 'system') === 'system') applyTheme('system') }; m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])

  const thread = threads.find(t => t.id === tid); const agent = agents.find(a => a.id === (thread?.agent ?? pick)) ?? agents[0]
  // A new chat starts empty: stray items from before any chat existed (voice and link errors) must not fill it.
  const items = useMemo(() => tid ? s.feed.filter(i => i.thread === tid) : [], [s.feed, tid])
  const live = s.tasks.filter(t => (t.state === 'active' || t.state === 'queued') && items.some(i => i.kind === 'task' && i.task === t.id))
  const running = live.length > 0
  const newChat = () => { setTid(''); setView('chat'); setFocus(''); dispatchEvent(new Event('corva-clear')); setTimeout(() => dispatchEvent(new Event('corva-focus')), 60) }
  const send = (text: string, as: Agent = agent, into = tid, extra = '', retry = false) => {
    let id = into
    if (!id) { id = uid(); const t: Thread = { id, agent: as.id, title: text.slice(0, 60), at: Date.now() }; const all = [t, ...threads]; setThreads(all); saveThreads(all); setTid(id); setView('chat') }
    brain.say(text, id, as.id, extra ? `${as.brief}\n\n${extra}` : as.brief, retry)
  }
  const sendRef = useRef(send); sendRef.current = send
  useEffect(() => { const f = (e: Event) => { if (s.link === 'ready') sendRef.current(String((e as CustomEvent).detail ?? ''), undefined, undefined, '', true) }; addEventListener('corva-retry', f); return () => removeEventListener('corva-retry', f) }, [s.link])
  const runAuto = (a: Automation) => { const who = agents.find(x => x.id === a.agent) ?? agents[0]; const all = autos.map(x => x.id === a.id ? { ...x, last: Date.now() } : x); setAutos(all); saveAutos(all); send(a.prompt, who, ''); toast(`Running ${a.name}`) }
  const runRef = useRef(runAuto); runRef.current = runAuto
  const idle = s.link === 'ready' && !s.tasks.some(t => t.state === 'active' || t.state === 'queued')
  useEffect(() => { if (!idle) return; const tick = () => { const d = dueAutos(autos, Date.now())[0]; if (d) runRef.current(d) }; const t = setInterval(tick, 30_000); return () => clearInterval(t) }, [idle, autos])
  useEffect(() => { if (s.link === 'ready' && voice.engine && store('corva-speak', 'off') === 'on') voice.speak(true) }, [s.link, voice.engine])   // eslint-disable-line react-hooks/exhaustive-deps
  const stop = () => live.forEach(t => brain.task('dismiss', t.id))
  const mutate = (all: Agent[]) => { setAgents(all); saveAgents(all) }
  const [ren, setRen] = useState(false)
  const renameThread = (id: string, title: string) => { const all = threads.map(t => t.id === id ? { ...t, title: title.slice(0, 80) } : t); setThreads(all); saveThreads(all) }
  const copyChat = () => { const text = items.filter(i => i.kind === 'you' || i.kind === 'say').map(i => `${i.kind === 'you' ? 'You' : agent.name}: ${(i as { text: string }).text}`).join('\n\n'); void navigator.clipboard?.writeText(text).then(() => toast('Conversation copied'), () => toast('Could not copy')) }
  const pinThread = (id: string) => { const all = threads.map(t => t.id === id ? { ...t, pinned: !t.pinned } : t); setThreads(all); saveThreads(all); toast(all.find(t => t.id === id)?.pinned ? 'Pinned to the top' : 'Unpinned') }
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
  // Sounds in the main window: a need-you chime, a finish bloom, a soft low note on trouble. Only while this window is in use, so the pill is not doubled.
  const wasLive = useRef(false), wasAsking = useRef(0), errs = useRef(s.feed.filter(i => i.kind === 'error').length)
  useEffect(() => { const on = document.hasFocus(); if (on && wasLive.current && live.length === 0) play('done'); wasLive.current = live.length > 0 }, [live.length])
  useEffect(() => { if (document.hasFocus() && asking > wasAsking.current) play('notice'); wasAsking.current = asking }, [asking])
  // Corva starts its own brain (the Mac app's launcher, through the engine) and follows it to whatever port it got.
  const launch = async (p: Plan): Promise<{ ok: boolean; message?: string }> => {
    if (!native) return { ok: false, message: 'Starting the brain needs the Corva app.' }
    try {
      const r = await launchBrain(DEFAULT_URL, p)
      if (r.state === 'failed') return { ok: false, message: r.message }
      if (r.port) { const u = `ws://127.0.0.1:${r.port}/v1/session`; keep('corva-brain', u); setUrl(u) } else if (r.state === 'already-running') { keep('corva-brain', DEFAULT_URL); setUrl(DEFAULT_URL) }
      rememberPlan(p); return { ok: true }
    } catch (e) { return { ok: false, message: String(e) } }
  }
  useEffect(() => { const p = savedPlan(); if (!native || !voice.engine || !p) return; void launch(p).then(r => { if (!r.ok) toast(r.message ?? 'The brain did not start.'); else brain.reconnect() }) }, [voice.engine])   // eslint-disable-line react-hooks/exhaustive-deps
  // Messages in the little pill at the top of the screen: a permission that is not set, with a button to set it.
  const PERMS: [string, string, string, string][] = [['accessibility', 'Accessibility is not set', 'Needed to press buttons and type.', 'Accessibility'], ['screen', 'Screen Recording is not set', 'Needed to see your screen.', 'Screen Recording'], ['mic', 'Microphone is not set', 'Needed to hear you.', 'Microphone']]
  const [hideOff, setHideOff] = useState(false); const [starting, setStarting] = useState(false)
  useEffect(() => { if (s.link === 'ready') setHideOff(false) }, [s.link])
  const startBrain = async () => { const p = savedPlan(); if (native && p) { setStarting(true); const r = await launch(p); setStarting(false); if (!r.ok) toast(r.message ?? 'The brain did not start.'); else brain.reconnect() } else if (native) { setView('chat'); setDlg('welcome') } else brain.reconnect() }
  const tell = (pane: string, title: string, body: string, action = 'Set it up') => { if (native) void import('@tauri-apps/api/core').then(c => c.invoke('notice_show', { payload: JSON.stringify({ id: pane, title, body, pane, action }) })) }
  useEffect(() => {
    if (!native || !voice.engine) return
    const told = new Set<string>(); let on = true; let again = 0
    const check = () => void import('@tauri-apps/api/core').then(c => c.invoke<string>('engine_doctor')).then(t => {
      if (!on) return
      const lines = t.split('\n'); let shown = false
      for (const [pane, title, body, key] of PERMS) {
        const line = lines.find(l => l.includes(key)); if (!line) continue
        if (line.startsWith('ok')) { told.delete(pane); continue }
        if (!told.has(pane) && !shown) { told.add(pane); shown = true; tell(pane, title, body) }
      }
      if (shown) { clearTimeout(again); again = window.setTimeout(check, 20000) }
    }, () => {})
    const t0 = window.setTimeout(check, 7000); const iv = window.setInterval(check, 300000); addEventListener('corva-check-perms', check)
    return () => { on = false; clearTimeout(t0); clearTimeout(again); clearInterval(iv); removeEventListener('corva-check-perms', check) }
  }, [voice.engine])   // eslint-disable-line react-hooks/exhaustive-deps
  // An action that fails for want of a permission says so in the pill as well as in the chat.
  const told = useRef(0)
  useEffect(() => { const errs2 = s.feed.filter(i => i.kind === 'error'); const last = errs2[errs2.length - 1]; if (!last || last.at <= told.current || last.at < Date.now() - 5000) return; told.current = last.at; const t = (last as { text?: string }).text ?? ''; const hit = PERMS.find(p => new RegExp(p[3].split(' ')[0], 'i').test(t) && /allow|permission|denied|not set|access/i.test(t)); if (hit) tell(hit[0], hit[1], hit[2]) }, [s.feed])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const n = s.feed.filter(i => i.kind === 'error').length; if (document.hasFocus() && n > errs.current) play('error'); errs.current = n }, [s.feed])

  return <>{view === 'chat' && <IconButton className={`docktoggle${pane ? ' on' : ''}`} icon="dock" label={pane ? 'Hide Computer' : 'Show Computer'} aria-pressed={pane} onClick={() => setPane(p => { keep('corva-pane', p ? 'off' : 'on'); return !p })} />}
  <IconButton className="sidetoggle" icon="sidebar" label={side ? 'Hide sidebar' : 'Show sidebar'} onClick={() => setSide(v => !v)} />
  <div className={`app${side ? '' : ' closed'}${pane && view === 'chat' ? ' withpane' : ''}`}>
    <nav aria-label="Main">
      <div className="dragstrip" data-tauri-drag-region aria-hidden />
      <div className="brand"><Mark size={24} /><b>Corva</b></div>
      <Button variant="primary" className="newchat" icon="plus" onClick={newChat}>New chat<kbd className="k-kbd">⌘N</kbd></Button>
      <button type="button" className="k-btn nav" aria-current={view === 'agents' ? 'page' : undefined} onClick={() => setView('agents')}><Icon name="agents" size={16} />Agents<em>{agents.length}</em></button>
      <button type="button" className="k-btn nav" aria-current={view === 'autos' ? 'page' : undefined} onClick={() => setView('autos')}><Icon name="clock" size={16} />Automations<em>{autos.length}</em></button>
      <button type="button" className="k-btn nav" aria-current={view === 'history' ? 'page' : undefined} onClick={() => setView('history')}><Icon name="doc" size={16} />History</button>
      <button type="button" className="k-btn nav" onClick={() => setDlg('search')}><Icon name="search" size={16} />Search</button>
      {(() => {
        const row = (t: Thread) => { const a = agents.find(x => x.id === t.agent) ?? agents[0]; return <div key={t.id} className={`thread${t.id === tid && view === 'chat' ? ' on' : ''}${t.pinned ? ' ispin' : ''}`}><button type="button" className="k-btn" onClick={() => open(t.id)} title={t.title}><span className="dotc" style={{ ['--h' as string]: a.hue }} aria-hidden /><span>{t.title}</span><small>{ago(t.at)}</small></button><IconButton className="x pin" icon={t.pinned ? 'unpin' : 'pin'} size={14} label={t.pinned ? `Unpin ${t.title}` : `Pin ${t.title}`} onClick={() => pinThread(t.id)} /><IconButton className="x" icon="trash" size={15} label={`Delete ${t.title}`} onClick={() => dropThread(t.id)} /></div> }
        const pinned = threads.filter(t => t.pinned), rest = threads.filter(t => !t.pinned)
        return <>{pinned.length > 0 && <><h3>Pinned</h3><div className="recents pins">{pinned.map(row)}</div></>}
          <h3>Recents</h3>
          <div className="recents">{threads.length === 0 && <p className="muted pad">Your chats appear here.</p>}{rest.map(row)}</div></>
      })()}
      {s.link === 'offline' && !hideOff && <div className="sidenote" role="alert"><div className="hd"><i className="ic" aria-hidden><Icon name="refresh" size={13} /></i><b>Brain is offline</b><button type="button" className="x" aria-label="Dismiss" onClick={() => setHideOff(true)}><Icon name="close" size={12} /></button></div>
        <p>Corva needs a model to think with. Start it and you can carry on.</p>
        <div className="sn-acts"><Button variant="primary" loading={starting} onClick={startBrain}>{native ? (savedPlan() ? 'Start brain' : 'Set up') : 'Try again'}</Button><Button onClick={() => { keep('corva-brain', DEMO); setUrl(DEMO) }}>Use demo</Button></div></div>}
      <div className="foot"><div className="status-line"><i className={`pulse ${s.link === 'ready' ? 'on' : s.link === 'connecting' ? 'wait' : ''}`} /><span>{s.link === 'ready' ? `${s.provider || 'Brain'} · ${s.mode === 'dry-run' ? 'Practice' : s.mode}` : s.link === 'connecting' ? 'Connecting…' : 'Offline'}</span></div>
        <div className="who"><i aria-hidden>{(name || 'Y')[0].toUpperCase()}</i><span>{name || 'You'}</span><IconButton icon="help" label="Shortcuts" onClick={() => setDlg('keys')} /><IconButton icon="settings" label="Settings" onClick={() => setView('settings')} /></div></div>
    </nav>
    <main data-working={running && view === 'chat' ? '' : undefined}>
      <header className="top" data-tauri-drag-region>
        <div className="crumbs" role="navigation" aria-label="Page title">{view === 'settings' ? <b>Settings</b> : view === 'agents' ? <b>Agents</b> : view === 'history' ? <b>History</b> : view === 'autos' ? <b>Automations</b> : <><Avatar a={agent} size={18} />{thread ? (ren
          ? <input className="rename" aria-label="Chat name" autoFocus defaultValue={thread.title} onFocus={e => e.currentTarget.select()} onBlur={e => { const v = e.currentTarget.value.trim(); if (v) renameThread(thread.id, v); setRen(false) }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); else if (e.key === 'Escape') { e.currentTarget.value = thread.title; e.currentTarget.blur() } }} />
          : <Menu trigger={({ props }) => <button type="button" className="titlebtn" title="Chat options" {...props}><b>{thread.title}</b><Icon name="down" size={14} /></button>} items={[
            { label: thread.pinned ? 'Unpin' : 'Pin to the top', icon: thread.pinned ? 'unpin' : 'pin', run: () => pinThread(thread.id) },
            { label: 'Rename', icon: 'edit', run: () => setRen(true) },
            { label: 'Copy conversation', icon: 'copy', run: copyChat },
            { label: 'Delete', icon: 'trash', run: () => dropThread(thread.id) }]} />) : <b>New chat</b>}</>}</div>
        <span className="grow" />{asking > 0 && <Badge tone="warn">{asking} waiting for you</Badge>}
        
        {view === 'autos' && <Button variant="primary" icon="plus" onClick={() => setAutoEdit({ id: '', name: '', agent: 'corva', prompt: '', every: 'manual', last: Date.now() })}>New automation</Button>}
        {view === 'agents' && <Button variant="primary" icon="plus" onClick={() => setEdit({ id: '', name: '', role: '', brief: '', hue: 214 })}>New agent</Button>}</header>
      {view === 'settings' ? <Settings voice={voice} s={s} launch={launch} reconnect={brain.reconnect} close={() => setView('chat')} name={name} setName={n => { keep('corva-name', n); setName(n) }} url={url} setUrl={u => { keep('corva-brain', u); setUrl(u) }} /> : view === 'history' ? <HistoryPage feed={s.feed} open={open} /> : view === 'autos' ? <AutosPage autos={autos} agents={agents} run={runAuto} edit={setAutoEdit} ready={s.link === 'ready'} toggle={a => { const all = autos.map(x => x.id === a.id ? { ...x, on: x.on === false, last: Date.now() } : x); setAutos(all); saveAutos(all) }} remove={a => { const all = autos.filter(x => x.id !== a.id); setAutos(all); saveAutos(all); toast(`Deleted ${a.name}`) }} create={seed => setAutoEdit({ id: '', name: '', agent: 'corva', prompt: '', every: 'manual', last: Date.now(), ...seed })} /> : view === 'agents' ? <AgentsPage agents={agents} threads={threads} chat={id => { setPick(id); newChat() }} edit={setEdit} copy={a => { const c = copyAgent(a, agents); mutate([...agents, c]); setEdit(null); toast(`Made ${c.name}`) }} remove={a => { mutate(agents.filter(x => x.id !== a.id)); toast(`Removed ${a.name}`) }} create={() => setEdit({ id: '', name: '', role: '', brief: '', hue: 214 })} /> :
        <div className="chat">{items.length === 0 ? <Empty name={name} pick={t => dispatchEvent(new CustomEvent('corva-prefill', { detail: t }))} /> : <Feed items={items} s={s} agent={agent} focus={focus} setFocus={id => { setFocus(id); setPane(true) }} answer={brain.answer} stopTask={id => brain.task('dismiss', id)} running={running} />}
          <Composer label={s.label} voice={voice} agent={agent} agents={agents} setAgent={setPick} locked={!!thread} mode={mode} setMode={m => { keep('corva-mode', m); setMode(m) }} link={s.link} send={(t, a) => send(t, agent, tid, a)} running={running} stop={stop} /></div>}
    </main>
    {view === 'chat' && <Computer open={pane} close={() => { keep('corva-pane', 'off'); setPane(false) }} s={s} thread={tid} focus={focus} setFocus={setFocus} stop={stop} running={running} />}
    <Toasts />
    {dlg === 'welcome' && <Welcome close={() => setDlg('')} launch={launch} engine={voice.engine} link={s.link} provider={s.provider} setMode={m => { keep('corva-mode', m); setMode(m) }} useDemo={() => { keep('corva-brain', DEMO); setUrl(DEMO) }} openSettings={() => setTimeout(() => setView('settings'), 0)} />}
    {dlg === 'keys' && <Shortcuts close={() => setDlg('')} />}
    {dlg === 'search' && <Palette close={() => setDlg('')} data={{ agents, threads, autos, feed: s.feed, actions: ACTIONS }} go={r => { setDlg(''); const id = r.go.id
      if (r.go.kind === 'thread') open(id); else if (r.go.kind === 'agent') { setPick(id); newChat() } else if (r.go.kind === 'auto') { setView('autos'); setAutoEdit(autos.find(x => x.id === id) ?? null) }
      else if (id === 'new') newChat(); else if (id === 'agents') setView('agents'); else if (id === 'autos') setView('autos'); else if (id === 'settings') setTimeout(() => setView('settings'), 0); else if (id === 'keys') setTimeout(() => setDlg('keys'), 0)
      else if (id === 'theme') { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; applyTheme(t); toast(`${t === 'dark' ? 'Dark' : 'Light'} theme`) } else if (id === 'pane') { setView('chat'); setPane(p => { keep('corva-pane', p ? 'off' : 'on'); return !p }) }
      else if (id === 'dictate') { setView('chat'); setTimeout(() => voice.dictate(), 150) } else if (id === 'voicemode') { setView('chat'); void voice.startLive() } else if (id === 'setup') setTimeout(() => setDlg('welcome'), 0)
      else if (id === 'askbar') void import('@tauri-apps/api/core').then(c => c.invoke('companion_toggle')) }} />}
    {autoEdit && <AutoEditor a={autoEdit} agents={agents} close={() => setAutoEdit(null)} save={a => { const full = { ...a, id: a.id || uid() }; const all = autos.some(x => x.id === full.id) ? autos.map(x => x.id === full.id ? full : x) : [...autos, full]; setAutos(all); saveAutos(all); setAutoEdit(null); toast(`Saved ${full.name}`) }} remove={a => { const all = autos.filter(x => x.id !== a.id); setAutos(all); saveAutos(all); setAutoEdit(null) }} />}
    {edit && <AgentEditor agent={edit} all={agents} copy={a => { const c = copyAgent(a, agents); mutate([...agents, c]); setEdit(null); toast(`Made ${c.name}`) }} close={() => setEdit(null)} save={a => { const full = { ...a, id: a.id || uid() }; mutate(agents.some(x => x.id === full.id) ? agents.map(x => x.id === full.id ? full : x) : [...agents, full]); setEdit(null); toast(`Saved ${full.name}`) }} remove={a => { mutate(agents.filter(x => x.id !== a.id)); setEdit(null); toast(`Removed ${a.name}`) }} />}
  </div></>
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

const NICON = { general: 'settings', look: 'sun', voice: 'mic', sound: 'play', models: 'sparkle', safety: 'shield', keys: 'command', privacy: 'search', connect: 'monitor', about: 'help' } as const
const NDESC = { general: 'Your name and first-run setup.', look: 'Theme, colour and density.', voice: 'Talk to Corva and have it talk back.', sound: 'Soft sounds for the ask bar and finished tasks.', models: 'Which model plans your tasks, and who gets your data.', safety: 'When Corva asks first, and how to stop it.', keys: 'Keys that work from any app.', privacy: 'What leaves this computer, and what Corva may use.', connect: 'The Corva brain and the computer engine.', about: 'Version and licence.' } as const
function Settings({ close, name, setName, url, setUrl, voice, s, launch, reconnect }: { launch: (p: Plan) => Promise<{ ok: boolean; message?: string }>; reconnect: () => void; voice: ReturnType<typeof useVoice>; s: State; close: () => void; name: string; setName: (n: string) => void; url: string; setUrl: (u: string) => void }) {
  const [tab, setTab] = useState<'general' | 'look' | 'voice' | 'sound' | 'models' | 'safety' | 'keys' | 'privacy' | 'connect' | 'about'>('general')
  const [speak, setSpeakState] = useState(() => store('corva-speak', 'off') === 'on')
  const [theme, setTheme] = useState(() => store('corva-theme', 'system')); const [accent, setAccent] = useState(() => store('corva-accent', 'blue')); const [haze, setHaze] = useState(() => store('corva-haze', 'soft')); const [density, setDensity] = useState(() => store('corva-density', 'compact'))
  const [snd, setSnd] = useState(soundOn()); const [vol, setVol] = useState(soundVolume()); const [glass, setGlass] = useState(() => store('corva-glass', 'off') === 'on'); const [draft, setDraft] = useState(url); const [me, setMe] = useState(name)
  const GROUPS = [[['general', 'General', 'name setup startup login'], ['look', 'Appearance', 'theme colour haze density glass dark light'], ['voice', 'Voice', 'microphone speech dictate language talk'], ['sound', 'Sound', 'volume effects']], [['models', 'Models', 'brain provider keys api openai gemini ollama'], ['safety', 'Safety', 'confirm risky countdown stop drive'], ['privacy', 'Privacy', 'data screen capture private']], [['keys', 'Shortcuts', 'keyboard hotkeys'], ['connect', 'Connection', 'brain address engine permissions'], ['about', 'About', 'version update report licence']]] as const
  const [q, setQ] = useState(''); const NAV = GROUPS.flat(); const hit = (w: readonly string[]) => !q.trim() || w.slice(1).join(' ').toLowerCase().includes(q.trim().toLowerCase())
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [close])
  return <div className="sxwrap"><div className="sx" role="dialog" aria-label="Settings"><header className="sx-h"><h2>Settings</h2><IconButton icon="close" label="Close settings" onClick={close} /></header>
    <div className="sx-b"><nav className="snav sxnav" aria-label="Settings sections"><label className="sx-search"><Icon name="search" size={15} /><input type="search" placeholder="Search" aria-label="Search settings" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { const f = NAV.find(n => hit(n)); if (f) setTab(f[0]) } }} /></label>
      {GROUPS.map((g, gi) => { const items = g.filter(n => hit(n)); return items.length ? <div key={gi} className="sx-grp">{items.map(([k, l]) => <button key={k} type="button" className="k-btn nav" aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)}><span className="ni"><Icon name={NICON[k]} size={17} /></span>{l}</button>)}</div> : null })}
      {!NAV.some(n => hit(n)) && <p className="muted sx-none">Nothing matches "{q}".</p>}</nav>
    <div className="smain"><h3 className="sx-title">{NAV.find(n => n[0] === tab)?.[1]}</h3><p className="sx-sub">{NDESC[tab]}</p>
    <div className="settings-tab" key={tab}>
      {tab === 'general' && <><Field label="Your name" hint="Used in the greeting."><Input value={me} onChange={e => setMe(e.target.value)} onBlur={() => setName(me.trim())} maxLength={60} /></Field>
        <Field label="Mode" hint="Practice plans every step and posts nothing. Show me explains each step and never acts."><span className="muted">Choose it under the message box in any chat.</span></Field>
        <Field label="Setup" hint="Go through the four short first-run steps again."><Button onClick={() => dispatchEvent(new CustomEvent('corva-onboard'))}>Run setup again</Button></Field>{native && <LoginRow />}</>}
      {tab === 'look' && <>
        <Field label="Theme"><Segmented label="Theme" value={theme} onChange={t => { setTheme(t); applyTheme(t) }} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'system', label: 'Automatic' }]} /></Field>
        <Field label="Colour" hint="Changes the orb, the haze, the glows and buttons together."><div className="swatches" role="radiogroup" aria-label="Colour">{ACCENTS.map(([k, label, c]) => <button key={k} type="button" role="radio" aria-checked={accent === k} aria-label={label} title={label} className={accent === k ? 'on' : ''} style={{ ['--sw' as string]: c }} onClick={() => { setAccent(k); setLook('accent', k) }} />)}</div></Field>
        <Field label="Haze" hint="The soft light behind your conversation."><Segmented label="Haze" value={haze} onChange={h => { setHaze(h); setLook('haze', h) }} options={[{ value: 'off', label: 'Off' }, { value: 'soft', label: 'Soft' }, { value: 'rich', label: 'Rich' }]} /></Field>
        <Field label="Density" hint="Compact fits more on screen."><Segmented label="Density" value={density} onChange={d => { setDensity(d); setLook('density', d) }} options={[{ value: 'compact', label: 'Compact' }, { value: 'comfortable', label: 'Comfortable' }]} /></Field>
        <div className="row2"><div><b>Frosted glass</b><small>Soft, see-through dialogs and menus.</small></div><Switch label="Frosted glass" checked={glass} onChange={g => { setGlass(g); setLook('glass', g ? 'on' : 'off') }} /></div></>}
      {tab === 'sound' && <><div className="row2"><div><b>Sound effects</b><small>Soft sounds when the ask bar opens, asks for you, and finishes.</small></div><Switch label="Sound effects" checked={snd} onChange={v => { setSnd(v); setSound(v); if (v) play('tap') }} /></div>
        <Field label="Volume"><Slider label="Volume" value={vol} disabled={!snd} onChange={v => { setVol(v); setVolume(v) }} /></Field>
        <Button onClick={() => play('done')} disabled={!snd}>Play a sound</Button></>}
      {tab === 'voice' && <VoicePane launch={launch} reconnect={reconnect} engine={voice.engine} speak={speak} setSpeak={v => { setSpeakState(v); keep('corva-speak', v ? 'on' : 'off'); voice.speak(v) }} />}
      {tab === 'models' && <ModelsPane s={s} launch={launch} reconnect={reconnect} />}{tab === 'safety' && <SafetyPane />}{tab === 'keys' && <ShortcutsPane />}{tab === 'privacy' && <PrivacyPane s={s} engine={voice.engine} />}{tab === 'about' && <AboutPane s={s} />}
      {tab === 'connect' && <Engine />}
      {tab === 'connect' && <Field label="Brain address" hint="Start the brain with `corva serve`. Use `demo` to try things with nothing running."><Input value={draft} onChange={e => setDraft(e.target.value)} /></Field>}
    </div>
    {tab === 'connect' && <footer><span className="grow" /><Button variant="primary" disabled={draft === url} onClick={() => { setUrl(draft); toast('Brain address saved'); close() }}>Save address</Button></footer>}</div></div></div></div>
}

if (native) { document.documentElement.classList.add('native'); void import('@tauri-apps/api/core').then(c => c.invoke('app_theme', { theme: store('corva-theme', 'system') })) }
createRoot(document.getElementById('root')!).render(<StrictMode>{location.hash === '#/companion' ? <Companion /> : location.hash === '#/notice' ? <NoticePill /> : <App />}</StrictMode>)
