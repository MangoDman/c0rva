import { StrictMode, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import { Activity, CheckSquare, ChevronDown, Compass03, Grid01, HelpCircle, LayoutLeft, MessageChatCircle, SearchLg, Send01, Settings01, ShieldTick, Zap } from '@untitledui/icons'
import { DEFAULT_URL, DEMO, useBrain, type Mode, type State, type Step, type Task } from './brain'
import { Dock, Facts, keep, Nothing, Panel, Ring, Skeleton, Spark, store, Table, toast, Toasts, type Col } from './ui'
import { Shortcuts } from './shortcuts'
import './style.css'

const PAGES = ['Dashboard', 'Assistant', 'Tasks', 'Activity', 'Settings'] as const
type Page = typeof PAGES[number]
type Icon = ComponentType<{ size?: number; strokeWidth?: number }>
const ICON: Record<Page, Icon> = { Dashboard: Grid01, Assistant: MessageChatCircle, Tasks: CheckSquare, Activity, Settings: Settings01 }
const GROUPS: [string, Page[]][] = [['Work', ['Dashboard', 'Assistant', 'Tasks']], ['Records', ['Activity', 'Settings']]]
const ago = (t: number) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? `${s}s ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago` }

export function applyTheme(t: string) { keep('corva-theme', t); document.documentElement.dataset.theme = t === 'system' ? (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light') : t }

function App() {
  const [page, setPage] = useState<Page>(() => PAGES.includes(store('corva-page', '') as Page) ? store('corva-page', '') as Page : 'Dashboard')
  const [welcomed, setWelcomed] = useState(() => store('corva-name', '') !== ''); const [name, setName] = useState(() => store('corva-name', '')); const [keys, setKeys] = useState(false); const [next, setNext] = useState(false); const [side, setSide] = useState(true); const [shut, setShut] = useState<string[]>([]); const [quick, setQuick] = useState(false)
  const [url, setUrl] = useState(() => store('corva-brain', DEFAULT_URL)); const [mode, setMode] = useState<Mode>(() => store('corva-mode', 'dry-run') as Mode)
  const brain = useBrain(url, mode); const s = brain.state
  const go = (p: Page) => { setPage(p); keep('corva-page', p) }
  useEffect(() => {
    let g = 0
    const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if (/INPUT|TEXTAREA/.test(t.tagName)) return
      if (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); setQuick(true) }
      else if (e.key === '?') { e.preventDefault(); setKeys(true) }
      else if (e.key === 'g') g = Date.now()
      else if (e.key === 'd' && Date.now() - g < 900) { g = 0; setPage('Dashboard'); keep('corva-page', 'Dashboard') } }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [])
  useEffect(() => { const el = document.getElementById('intro'); if (el) { setTimeout(() => el.classList.add('gone'), 700); setTimeout(() => el.remove(), 1200) } }, [])
  useEffect(() => { const m = matchMedia('(prefers-color-scheme:dark)'); const f = () => { if (store('corva-theme', 'system') === 'system') applyTheme('system') }; m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  const open = s.tasks.filter(t => t.state === 'active' || t.state === 'queued').length
  const ask = s.asks[0]
  const badge = (p: Page) => p === 'Tasks' && open > 0 ? <em className={s.tasks.some(t => t.state === 'active') ? 'hot' : ''}>{open}</em> : p === 'Activity' && s.steps.length > 0 ? <em>{s.steps.length}</em> : null
  return <div className={`app${side ? '' : ' closed'}`}>
    <nav aria-label="Main">
      <div className="brand"><button className="biz" aria-label="Corva workspace" onClick={() => go('Dashboard')}><img src="/corva-icon.svg" alt="" /><span><b>Corva</b><small>{s.link === 'ready' ? s.provider || 'Local brain' : 'Not connected'}</small></span></button><button className="icon" aria-label="Hide sidebar" onClick={() => setSide(false)}><LayoutLeft size={16} strokeWidth={1.75} /></button></div>
      <button className="quick" aria-label="Quick actions" onClick={() => setQuick(true)}><Zap size={15} strokeWidth={1.75} /><span>Quick actions</span><kbd>/</kbd></button>
      <div className="links"><button className="nav" aria-label="Next up" onClick={() => setNext(true)}><Compass03 size={16} strokeWidth={1.75} /><span>Next up</span>{open + s.asks.length > 0 && <em className="hot">{open + s.asks.length}</em>}</button>
        {GROUPS.map(([g, ps]) => <div key={g} role="group" aria-label={g}><button className="fold" aria-expanded={!shut.includes(g)} onClick={() => setShut(x => x.includes(g) ? x.filter(y => y !== g) : [...x, g])}><ChevronDown size={13} />{g}</button>
          {!shut.includes(g) && ps.map(p => { const I = ICON[p]; return <button key={p} className="nav" aria-current={page === p ? 'page' : undefined} onClick={() => go(p)}><I size={16} strokeWidth={1.75} /><span>{p}</span>{badge(p)}</button> })}</div>)}</div>
      <div className="status"><i className={`pulse ${s.link === 'ready' ? 'on' : s.link === 'connecting' ? 'wait' : ''}`} />{s.link === 'ready' ? `Connected, ${s.mode} mode` : s.link === 'connecting' ? 'Connecting…' : 'Offline'}</div>
      <div className="who"><div><i aria-hidden>{(name || 'T')[0].toUpperCase()}</i><span>{name || 'Tofu'}<small>Tofu: {s.label}</small></span><button className="icon" aria-label="Keyboard shortcuts" onClick={() => setKeys(true)}><HelpCircle size={15} strokeWidth={1.75} /></button></div></div>
    </nav>
    <main className={welcomed ? undefined : 'welcome'}>
      {!welcomed ? <Welcome save={n => { keep('corva-name', n); setName(n); setWelcomed(true); toast(`Welcome, ${n}`) }} /> : <>
      {!side && <div className="top"><button className="icon" aria-label="Show sidebar" onClick={() => setSide(true)}><LayoutLeft size={16} strokeWidth={1.75} /></button></div>}
      {s.link === 'offline' && <div className="notice bad" role="alert">{s.error || 'The Corva brain is not running.'} <button onClick={brain.reconnect} style={{ height: 26, marginLeft: 8 }}>Retry</button><button onClick={() => setUrl(DEMO)} style={{ height: 26, marginLeft: 4 }}>Try the demo</button></div>}
      <div className="view" key={page} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
        {page === 'Dashboard' && (s.link === 'connecting' ? <><Header title="Dashboard" /><Skeleton rows={6} /></> : <Dashboard s={s} go={go} />)}
        {page === 'Assistant' && <Assistant s={s} say={brain.say} />}
        {page === 'Tasks' && <Tasks s={s} act={brain.task} go={go} />}
        {page === 'Activity' && <Log steps={s.steps} />}
        {page === 'Settings' && <SettingsPage url={url} setUrl={u => { keep('corva-brain', u); setUrl(u) }} mode={mode} setMode={m => { keep('corva-mode', m); setMode(m) }} />}
      </div></>}
    </main>
    <Toasts />
    {keys && <Shortcuts close={() => setKeys(false)} />}
    {next && <NextUp s={s} close={() => setNext(false)} go={p => { go(p); setNext(false) }} answer={brain.answer} />}
    {quick && <Quick close={() => setQuick(false)} go={p => { go(p); setQuick(false) }} say={t => { brain.say(t); go('Assistant'); setQuick(false) }} />}
    {ask && <dialog ref={d => { if (d && !d.open) d.showModal() }} onCancel={e => { e.preventDefault(); brain.answer(ask.id, false) }}>
      <header><h2><ShieldTick size={18} strokeWidth={1.75} />Approve this action?</h2></header>
      <p>{ask.summary}</p><p className="muted">Nothing runs unless you approve. It is refused on its own after {Math.round(ask.seconds)} seconds.</p>
      <footer><button className="danger" onClick={() => brain.answer(ask.id, false)}>Refuse</button><button className="primary" onClick={() => brain.answer(ask.id, true)}>Approve</button></footer></dialog>}
  </div>
}

const Header = ({ title, children }: { title: string; children?: ReactNode }) => <div className="top"><h1>{title}</h1><div className="row">{children}</div></div>
const tone = (o: Step['outcome']) => o === 'allow' ? 'ok' : o === 'confirm' ? 'warn' : o === 'block' ? 'bad' : ''

function Dashboard({ s, go }: { s: State; go: (p: Page) => void }) {
  const done = s.tasks.filter(t => t.state === 'done').length; const cur = s.tasks.find(t => t.state === 'active')
  const c = { allow: s.steps.filter(x => x.outcome === 'allow').length, confirm: s.steps.filter(x => x.outcome === 'confirm').length, block: s.steps.filter(x => x.outcome === 'block').length }
  const trend = s.tasks.slice().reverse().map(t => t.notes.length)
  return <>
    <Header title="Dashboard"><button onClick={() => go('Activity')}>Activity</button><button className="primary" onClick={() => go('Assistant')}>New task</button></Header>
    <div className="band">
      <div className="stat"><p>Brain</p><b>{s.link === 'ready' ? 'Connected' : s.link === 'connecting' ? 'Connecting' : 'Offline'}</b><small>{s.brain || 'corva serve'}</small></div>
      <div className="stat"><p>Mode</p><b>{s.mode}</b><small>{s.mode === 'dry-run' ? 'Plans only, nothing is posted' : 'Set in Settings'}</small></div>
      <div className="stat"><p>Tasks done</p><b>{done}</b><small>{s.tasks.length} in this session</small><Spark values={trend} label="Notes per task" /></div>
      <div className="stat"><p>Actions checked</p><b>{s.steps.length}</b><small>{c.block} blocked, {c.confirm} asked</small></div>
    </div>
    <div className="widgets">
      <section className="w"><header><h2>Current task</h2></header>{cur ? <><p>{cur.title}</p><ul className="list">{cur.notes.slice(-4).map((n, i) => <li key={i}><span>{n}</span></li>)}</ul></> : <p className="muted">Nothing is running. {s.label}.</p>}<div className="foot"><span>{s.label}</span><button onClick={() => go('Tasks')}>All tasks</button></div></section>
      <section className="w"><header><h2>Safety</h2></header>
        <div className="ringrow"><Ring label="checked" value={s.steps.length} parts={[[c.allow, 'var(--good)'], [c.confirm, '#e2a21d'], [c.block, 'var(--bad)']]} />
          <ul className="key"><li><i style={{ background: 'var(--good)' }} /><span>Allowed</span><b>{c.allow}</b></li><li><i style={{ background: '#e2a21d' }} /><span>Asked you first</span><b>{c.confirm}</b></li><li><i style={{ background: 'var(--bad)' }} /><span>Blocked</span><b>{c.block}</b></li></ul></div>
        <div className="foot"><span>Every action is checked before it runs.</span></div></section>
      <section className="w"><header><h2>Recent activity</h2></header>{s.steps.length ? <ul className="list">{s.steps.slice(0, 5).map(x => <li key={x.id}><span><code>{x.line}</code></span><span className={`loz ${tone(x.outcome)}`}>{x.outcome}</span></li>)}</ul> : <p className="muted">Planned actions appear here.</p>}<div className="foot"><button onClick={() => go('Activity')}>View all</button></div></section>
      <section className="w"><header><h2>Conversation</h2></header>{s.lines.length ? <ul className="list">{s.lines.slice(-4).reverse().map(l => <li key={l.id}><span>{l.text}</span><time>{ago(l.at)}</time></li>)}</ul> : <p className="muted">Ask Corva to do something to get started.</p>}<div className="foot"><button onClick={() => go('Assistant')}>Open assistant</button></div></section>
    </div></>
}

function Assistant({ s, say }: { s: State; say: (t: string) => void }) {
  const [text, setText] = useState(''); const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [s.lines.length])
  const submit = () => { say(text); setText('') }
  return <><Header title="Assistant"><span className="loz">{s.label}</span></Header>
    <div className="chat">{s.lines.length === 0 && <Nothing icon={MessageChatCircle} title="Tell Corva what to do" text="Type a request. In dry-run mode Corva plans every step and posts nothing." />}
      {s.lines.map(l => <div key={l.id} className={`msg ${l.kind}`}>{l.text}</div>)}<div ref={end} /></div>
    <form className="compose" onSubmit={e => { e.preventDefault(); submit() }}><input aria-label="Request" placeholder="Ask Corva to do something" value={text} onChange={e => setText(e.target.value)} disabled={s.link !== 'ready'} /><button className="primary" type="submit" disabled={s.link !== 'ready' || !text.trim()}><Send01 size={15} strokeWidth={1.75} />Send</button></form></>
}

function Tasks({ s, act, go }: { s: State; act: (v: 'activate' | 'dismiss' | 'finish', id: string) => void; go: (p: Page) => void }) {
  const [q, setQ] = useState(''); const [ticked, setTicked] = useState<string[]>([]); const [peek, setPeek] = useState<string | null>(null)
  const rows = useMemo(() => s.tasks.filter(t => t.title.toLowerCase().includes(q.toLowerCase())), [s.tasks, q])
  const word = (t: Task) => t.state === 'done' ? 'ok' : t.state === 'stopped' ? 'bad' : t.state === 'active' ? 'warn' : ''
  const live = (t: Task) => t.state === 'active' || t.state === 'queued'
  const cols: Col<Task>[] = [
    { id: 'task', name: 'Task', fixed: true, sort: (a, b) => a.title.localeCompare(b.title), cell: t => <>{t.title}<div className="muted">{t.notes.at(-1)}</div></> },
    { id: 'state', name: 'Status', sort: (a, b) => a.state.localeCompare(b.state), cell: t => <span className={`loz ${word(t)}`}>{t.state}</span> },
    { id: 'source', name: 'Source', sort: (a, b) => a.origin.localeCompare(b.origin), cell: t => <span className="muted">{t.origin === 'user' ? 'You' : 'Corva'}</span> },
    { id: 'when', name: 'Updated', sort: (a, b) => a.at - b.at, cell: t => <span className="muted">{ago(t.at)}</span> },
  ]
  const one = s.tasks.find(t => t.id === peek)
  const stop = () => { ticked.forEach(id => { const t = s.tasks.find(x => x.id === id); if (t && live(t)) act('dismiss', id) }); toast(`Stopped ${ticked.filter(id => { const t = s.tasks.find(x => x.id === id); return t && live(t) }).length} tasks`); setTicked([]) }
  return <><Header title={`Tasks${s.tasks.length ? ` (${s.tasks.length})` : ''}`}><button className="primary" onClick={() => go('Assistant')}>New task</button></Header>
    <div className="tools"><SearchLg size={16} strokeWidth={1.75} /><input aria-label="Search tasks" placeholder="Search tasks" value={q} onChange={e => setQ(e.target.value)} /></div>
    {rows.length === 0 ? <Nothing icon={CheckSquare} title={q ? 'No tasks match' : 'No tasks yet'} text={q ? `Nothing matches “${q}”.` : 'Tasks you start appear here, with what Corva did on each.'} action={q ? <button onClick={() => setQ('')}>Clear search</button> : undefined} /> :
      <Table id="tasks" noun="task" rows={rows} cols={cols} rowId={t => t.id} open={t => setPeek(t.id)} openId={peek ?? undefined} ticked={ticked} tick={setTicked} />}
    <Dock count={ticked.length} noun="task" clear={() => setTicked([])}><button onClick={stop}>Stop</button></Dock>
    {one && <Panel title="Task" onClose={() => setPeek(null)}><h2>{one.title}</h2><Facts rows={[['Status', <span className={`loz ${word(one)}`}>{one.state}</span>], ['Source', one.origin === 'user' ? 'You' : 'Corva'], ['Updated', ago(one.at)], ['Notes', one.notes.join('\n') || 'None yet']]} />{live(one) && <button className="danger" onClick={() => { act('dismiss', one.id); toast('Task stopped') }}>Stop this task</button>}</Panel>}</>
}

function Log({ steps }: { steps: Step[] }) {
  const [peek, setPeek] = useState<string | null>(null); const [ticked, setTicked] = useState<string[]>([])
  const cols: Col<Step>[] = [
    { id: 'line', name: 'Action', fixed: true, sort: (a, b) => a.line.localeCompare(b.line), cell: x => <code>{x.line}</code> },
    { id: 'verdict', name: 'Verdict', sort: (a, b) => a.outcome.localeCompare(b.outcome), cell: x => <span className={`loz ${tone(x.outcome)}`}>{x.outcome}</span> },
    { id: 'risk', name: 'Risk', sort: (a, b) => (a.risk ?? -1) - (b.risk ?? -1), cell: x => <span className="muted">{x.risk === null ? '' : x.risk.toFixed(2)}</span> },
    { id: 'reason', name: 'Reason', cell: x => <span className="muted">{x.reason}</span> },
  ]
  const one = steps.find(x => x.id === peek)
  const copy = () => { const rows = steps.filter(x => ticked.includes(x.id)).map(x => `${x.line}\t${x.outcome}\t${x.risk ?? ''}\t${x.reason}`).join('\n'); void navigator.clipboard?.writeText(rows).then(() => toast(`Copied ${ticked.length} actions`)); setTicked([]) }
  return <><Header title={`Activity${steps.length ? ` (${steps.length})` : ''}`} />
    {steps.length === 0 ? <Nothing icon={Activity} title="No actions yet" text="Each action Corva plans shows here with the safety verdict it received." /> :
      <Table id="activity" noun="action" rows={steps} cols={cols} rowId={x => x.id} open={x => setPeek(x.id)} openId={peek ?? undefined} ticked={ticked} tick={setTicked} />}
    <Dock count={ticked.length} noun="action" clear={() => setTicked([])}><button onClick={copy}>Copy</button></Dock>
    {one && <Panel title="Action" onClose={() => setPeek(null)}><h2><code>{one.line}</code></h2><Facts rows={[['Verdict', <span className={`loz ${tone(one.outcome)}`}>{one.outcome}</span>], ['Risk', one.risk === null ? 'Not scored' : one.risk.toFixed(2)], ['Reason', one.reason || 'None given'], ['Mode', one.mode || 'dry-run'], ['Planned', ago(one.at)]]} /></Panel>}</>
}

function Welcome({ save }: { save: (name: string) => void }) {
  const [n, setN] = useState('')
  return <form className="setup" onSubmit={e => { e.preventDefault(); if (n.trim()) save(n.trim()) }}><img src="/corva-icon.svg" alt="" /><h1>Welcome to Corva</h1><p className="muted">Your computer, working with you. Corva plans first and asks before anything risky.</p>
    <label className="field"><span>Your name</span><input autoFocus value={n} onChange={e => setN(e.target.value)} maxLength={60} /></label><button className="primary" type="submit" disabled={!n.trim()}>Get started</button></form>
}

function NextUp({ s, close, go, answer }: { s: State; close: () => void; go: (p: Page) => void; answer: (id: string, ok: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null); useEffect(() => { ref.current?.showModal() }, [])
  const live = s.tasks.filter(t => t.state === 'active' || t.state === 'queued'); const blocked = s.steps.filter(x => x.outcome === 'block').slice(0, 3)
  const none = !s.asks.length && !live.length && !blocked.length
  return <dialog ref={ref} onClose={close}><header><h2><Compass03 size={18} strokeWidth={1.75} />Next up</h2><button onClick={close}>Close</button></header>
    {none ? <p className="muted">Nothing needs you. {s.link === 'ready' ? 'Corva is listening.' : 'The brain is not connected.'}</p> : <ul className="nextup">
      {s.asks.map(a => <li key={a.id}><ShieldTick size={16} strokeWidth={1.75} /><span>Approve: {a.summary}</span><button className="danger" onClick={() => answer(a.id, false)}>Refuse</button><button className="primary" onClick={() => answer(a.id, true)}>Approve</button></li>)}
      {live.map(t => <li key={t.id}><CheckSquare size={16} strokeWidth={1.75} /><span>{t.title}</span><button onClick={() => go('Tasks')}>Open</button></li>)}
      {blocked.map(x => <li key={x.id}><Activity size={16} strokeWidth={1.75} /><span>Blocked: <code>{x.line}</code></span><button onClick={() => go('Activity')}>Review</button></li>)}</ul>}</dialog>
}

function SettingsPage({ url, setUrl, mode, setMode }: { url: string; setUrl: (u: string) => void; mode: Mode; setMode: (m: Mode) => void }) {
  const [glass, setGlass] = useState(() => store('corva-glass', 'off') === 'on')
  const [theme, setTheme] = useState(() => store('corva-theme', 'system')); const [pal, setPal] = useState(() => store('corva-palette', 'violet')); const [draft, setDraft] = useState(url)
  const COL: Record<string, string> = { violet: '#5b4df0', ocean: '#1f78d1', ember: '#d4531b', graphite: '#17181b' }
  return <><Header title="Settings" /><div className="pad">
    <section><h2>Appearance</h2>
      <div className="field"><span>Theme</span><div className="seg" role="group" aria-label="Theme">{['light', 'dark', 'system'].map(t => <button key={t} aria-pressed={theme === t} onClick={() => { setTheme(t); applyTheme(t) }}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div></div>
      <div className="field"><span>Glass</span><div className="seg" role="group" aria-label="Glass">{['off', 'on'].map(g => <button key={g} aria-pressed={glass === (g === 'on')} onClick={() => { setGlass(g === 'on'); keep('corva-glass', g); document.documentElement.dataset.glass = g }}>{g === 'on' ? 'On' : 'Off'}</button>)}</div><small>Frosted dialogs, menus and panels.</small></div>
      <div className="field"><span>Accent</span><div className="swatches" role="group" aria-label="Accent">{Object.entries(COL).map(([k, c]) => <button key={k} aria-label={k} aria-pressed={pal === k} style={{ background: c }} onClick={() => { setPal(k); keep('corva-palette', k); document.documentElement.dataset.palette = k }} />)}</div></div></section>
    <section><h2>Brain</h2>
      <label className="field"><span>Address</span><input value={draft} onChange={e => setDraft(e.target.value)} /><small>Start the brain with <code>corva serve</code>. It listens on this machine only. Use <code>demo</code> to explore with no brain running.</small></label>
      <div className="field"><span>Mode</span><div className="seg" role="group" aria-label="Mode">{(['dry-run', 'guide'] as Mode[]).map(m => <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>{m}</button>)}</div><small>This window never clicks or types for you. Dry-run plans every step; guide explains each one.</small></div>
      <button className="primary" disabled={draft === url} onClick={() => { setUrl(draft); toast('Brain address saved') }}>Save address</button></section></div></>
}

function Quick({ close, go, say }: { close: () => void; go: (p: Page) => void; say: (t: string) => void }) {
  const [q, setQ] = useState(''); const [at, setAt] = useState(0); const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  const rows = [...PAGES.filter(p => p.toLowerCase().includes(q.toLowerCase())).map(p => ({ k: p, text: `Go to ${p}`, note: 'Page', run: () => go(p) })), ...(q.trim() ? [{ k: 'ask', text: `Ask Corva: ${q}`, note: 'Task', run: () => say(q) }] : [])]
  return <dialog ref={ref} className="bare" onClose={close}><div className="cmd"><SearchLg size={17} strokeWidth={1.75} /><input autoFocus aria-label="Search pages and actions" placeholder="Search pages, or type a request for Corva" value={q} onChange={e => { setQ(e.target.value); setAt(0) }} onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt((at + 1) % rows.length) } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((at + rows.length - 1) % rows.length) } else if (e.key === 'Enter') { e.preventDefault(); rows[at]?.run() } }} /></div>
    <div className="cmdlist">{rows.map((r, i) => <button key={r.k} className={i === at ? 'on' : ''} onMouseEnter={() => setAt(i)} onClick={r.run}><span>{r.text}</span><small>{r.note}</small></button>)}{!rows.length && <p className="muted" style={{ padding: 10 }}>Nothing matches.</p>}</div></dialog>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
