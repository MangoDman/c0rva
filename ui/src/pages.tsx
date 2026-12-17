// The Agents page, the Automations page, their dialogs, and the Cmd+K palette.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Badge, Button, Field, Icon, IconButton, Input, Menu, Modal, Segmented, Select, Switch, TextArea, toast } from './kit'
import { Avatar } from './chat'
import { AgentOrb } from './art'
import { BRIEF_MAX, EVERY_LABEL, STARTERS, copyAgent, nameTaken, nextRun, until, uid, type Agent, type Automation, type Thread } from './agents'
import { search, type Data, type Row, type Scope } from './find'

const ago = (t: number) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)}m ago` : s < 86400 ? `${Math.round(s / 3600)}h ago` : `${Math.round(s / 86400)}d ago` }
const HUES: [number, string][] = [[214, 'Blue'], [178, 'Teal'], [148, 'Green'], [38, 'Amber'], [350, 'Rose'], [230, 'Indigo']]

/** A small "are you sure" dialog for anything that cannot be undone. */
export function Confirm({ title, children, action, danger = true, onYes, onNo }: { title: string; children: ReactNode; action: string; danger?: boolean; onYes: () => void; onNo: () => void }) {
  return <Modal title={title} onClose={onNo}><div className="confirm"><p>{children}</p><footer><span className="grow" /><Button onClick={onNo} autoFocus>Cancel</Button><Button variant={danger ? 'danger' : 'primary'} onClick={onYes}>{action}</Button></footer></div></Modal>
}

function PageHead({ title, sub, q, setQ, placeholder, extra }: { title: string; sub: string; q: string; setQ: (v: string) => void; placeholder: string; extra?: ReactNode }) {
  return <header className="page"><div><h2>{title}</h2><p>{sub}</p></div><span className="grow" /><label className="finder"><Icon name="search" size={15} /><input aria-label={placeholder} placeholder={placeholder} value={q} onChange={e => setQ(e.target.value)} />{q && <IconButton icon="close" size={14} label="Clear" onClick={() => setQ('')} />}</label>{extra}</header>
}

/* ---------------- Agents ---------------- */
export function AgentsPage({ agents, threads, chat, edit, copy, remove, create }: { agents: Agent[]; threads: Thread[]; chat: (id: string) => void; edit: (a: Agent) => void; copy: (a: Agent) => void; remove: (a: Agent) => void; create: () => void }) {
  const [q, setQ] = useState(''); const [f, setF] = useState<'all' | 'built' | 'mine'>('all'); const [ask, setAsk] = useState<Agent | null>(null)
  const w = q.trim().toLowerCase()
  const shown = agents.filter(a => (f === 'all' || (f === 'built') === !!a.builtin) && (!w || `${a.name} ${a.role} ${a.brief}`.toLowerCase().includes(w)))
  const mine = agents.filter(a => !a.builtin).length
  return <div className="agents"><PageHead title="Agents" sub="Helpers Corva can be. Each has its own look, brief and chats." q={q} setQ={setQ} placeholder="Find an agent" extra={<Segmented label="Show" value={f} onChange={setF} options={[{ value: 'all', label: `All ${agents.length}` }, { value: 'built', label: 'Built in' }, { value: 'mine', label: `Yours ${mine}` }]} />} />
    <div className="grid">{shown.map(a => { const n = threads.filter(t => t.agent === a.id); const last = n[0]?.at
      return <article key={a.id} className="agentcard"><header><Avatar a={a} size={44} /><div><h3>{a.name}</h3><p className="muted">{a.role || 'Custom agent'}</p></div>
        <Menu align="right" trigger={({ props }) => <IconButton icon="more" label={`More for ${a.name}`} {...props} />} items={[{ label: a.builtin ? 'View brief' : 'Edit', icon: 'edit', run: () => edit(a) }, { label: 'Make a copy', icon: 'copy', run: () => copy(a) }, ...(a.builtin ? [] : [{ label: 'Delete', icon: 'trash' as const, run: () => setAsk(a) }])]} /></header>
        <p className="brief">{a.brief || 'No brief yet.'}</p>
        <div className="tags"><Badge>{a.builtin ? 'Built in' : 'Yours'}</Badge><Badge tone="good">Safety checked</Badge></div>
        <footer><span className="muted">{n.length === 0 ? 'No chats yet' : `${n.length} chat${n.length === 1 ? '' : 's'} · ${ago(last)}`}</span><span className="grow" /><Button onClick={() => edit(a)}>{a.builtin ? 'View' : 'Edit'}</Button><Button variant="primary" onClick={() => chat(a.id)}>Chat</Button></footer></article> })}
      {f !== 'built' && !w && <button type="button" className="agentcard new" onClick={create}><Icon name="plus" size={22} /><b>New agent</b><span className="muted">Give Corva a new role</span></button>}</div>
    {shown.length === 0 && <div className="k-empty"><Icon name="search" size={28} /><b>No agents match</b><p>{f === 'mine' && !w ? 'You have not made any agents yet.' : 'Try another word.'}</p>{f === 'mine' && !w && <Button variant="primary" icon="plus" onClick={create}>New agent</Button>}</div>}
    {ask && <Confirm title={`Delete ${ask.name}?`} action="Delete" onNo={() => setAsk(null)} onYes={() => { remove(ask); setAsk(null) }}>Its chats stay in your list and move to Corva. This cannot be undone.</Confirm>}</div>
}

export function AgentEditor({ agent, all, close, save, remove, copy }: { agent: Agent; all: Agent[]; close: () => void; save: (a: Agent) => void; remove: (a: Agent) => void; copy: (a: Agent) => void }) {
  const [a, setA] = useState(agent); const ro = !!agent.builtin; const [ask, setAsk] = useState(false)
  const name = a.name.trim(); const taken = nameTaken(all, name, agent.id); const err = !name ? 'Give it a name.' : taken ? 'Another agent already has this name.' : ''
  const dirty = JSON.stringify(a) !== JSON.stringify(agent)
  const tryClose = () => { if (dirty && !ro) setAsk(true); else close() }
  if (ask) return <Confirm title="Discard your changes?" action="Discard" onNo={() => setAsk(false)} onYes={close}>You have unsaved changes to this agent.</Confirm>
  return <Modal title={ro ? agent.name : agent.id ? 'Edit agent' : 'New agent'} onClose={tryClose}><form onSubmit={e => { e.preventDefault(); if (!err && !ro) save({ ...a, name }) }}>
    <div className="preview"><AgentOrb id={a.id} name={name || 'New'} hue={a.hue} size={56} /><div><b>{name || 'New agent'}</b><p className="muted">{a.role || 'What it does'}</p></div></div>
    {!ro && !agent.id && <Field label="Start from"><div className="chips">{STARTERS.map(s => <button key={s.name} type="button" className="k-chip pick" onClick={() => setA({ ...a, ...s })}>{s.name}</button>)}</div></Field>}
    <Field label="Name" error={err && a.name !== '' ? err : undefined}><Input value={a.name} readOnly={ro} autoFocus onChange={e => setA({ ...a, name: e.target.value })} maxLength={32} /></Field>
    <Field label="What it does"><Input value={a.role} readOnly={ro} onChange={e => setA({ ...a, role: e.target.value })} maxLength={80} placeholder="One line shown on its card" /></Field>
    <Field label="Brief" hint={ro ? 'Built-in agents cannot be changed. Make a copy to adjust one.' : `Sent ahead of every request. It cannot override the safety check. ${a.brief.length}/${BRIEF_MAX}`}><TextArea rows={6} value={a.brief} readOnly={ro} maxLength={BRIEF_MAX} onChange={e => setA({ ...a, brief: e.target.value })} placeholder="How it should behave." /></Field>
    {!ro && <Field label="Colour"><div className="swatches" role="radiogroup" aria-label="Colour">{HUES.map(([h, label]) => <button key={h} type="button" role="radio" aria-checked={a.hue === h} aria-label={label} title={label} className={a.hue === h ? 'on' : ''} style={{ ['--sw' as string]: `hsl(${h} 90% 52%)` }} onClick={() => setA({ ...a, hue: h })} />)}</div></Field>}
    <footer>{!ro && agent.id && <Button variant="danger" onClick={() => remove(agent)}>Delete</Button>}{ro && <Button onClick={() => copy(agent)}>Make a copy</Button>}<span className="grow" />{!ro && <Button variant="primary" type="submit" disabled={!!err}>Save</Button>}</footer></form></Modal>
}

/* ---------------- Automations ---------------- */
const IDEAS: { name: string; prompt: string; every: Automation['every'] }[] = [
  { name: 'Morning inbox check', prompt: 'Open my email and tell me about anything new that needs a reply. Do not reply or delete anything.', every: 'daily' },
  { name: 'Tidy my desktop', prompt: 'Look at my desktop and suggest how to group the files into folders. Do not move anything.', every: 'weekly' },
  { name: 'Read the news', prompt: 'Open my news app and summarise the top five stories in plain words.', every: 'daily' },
]

export function AutosPage({ autos, agents, run, edit, toggle, remove, create, ready }: { autos: Automation[]; agents: Agent[]; run: (a: Automation) => void; edit: (a: Automation) => void; toggle: (a: Automation) => void; remove: (a: Automation) => void; create: (seed?: Partial<Automation>) => void; ready: boolean }) {
  const [q, setQ] = useState(''); const [ask, setAsk] = useState<Automation | null>(null); const w = q.trim().toLowerCase()
  const shown = autos.filter(a => !w || `${a.name} ${a.prompt}`.toLowerCase().includes(w))
  return <div className="autos"><PageHead title="Automations" sub="Requests you save once and run again, on demand or on a timer while Corva is open." q={q} setQ={setQ} placeholder="Find an automation" />
    {autos.length === 0 ? <div className="k-empty"><Icon name="clock" size={30} /><b>No automations yet</b><p>Save a request you do often. Each run is still planned and checked, and risky steps ask you first.</p>
      <div className="ideas">{IDEAS.map(i => <button key={i.name} type="button" className="idea" onClick={() => create(i)}><b>{i.name}</b><span>{EVERY_LABEL[i.every]}</span></button>)}</div><Button variant="primary" icon="plus" onClick={() => create()}>New automation</Button></div> :
      <div className="autolist">{shown.map(a => { const who = agents.find(x => x.id === a.agent) ?? agents[0]; const nx = nextRun(a); const off = a.on === false
        return <div key={a.id} className={`auto${off ? ' off' : ''}`}><Avatar a={who} size={36} /><div className="autotxt"><b>{a.name}</b><p>{a.prompt}</p><small className="muted">{who.name} · {EVERY_LABEL[a.every]}{off ? ' · paused' : nx ? ` · next run ${until(nx)}` : ''} · {a.last && a.every === 'manual' ? `last run ${ago(a.last)}` : a.every !== 'manual' ? `last ${ago(a.last)}` : 'not run yet'}</small></div>
          {a.every !== 'manual' && <Switch label={off ? `Resume ${a.name}` : `Pause ${a.name}`} checked={!off} onChange={() => toggle(a)} />}
          <Button onClick={() => edit(a)}>Edit</Button><Button variant="primary" disabled={!ready} title={ready ? undefined : 'Connect the brain first'} onClick={() => run(a)}>Run now</Button>
          <Menu align="right" trigger={({ props }) => <IconButton icon="more" label={`More for ${a.name}`} {...props} />} items={[{ label: 'Delete', icon: 'trash', run: () => setAsk(a) }]} /></div> })}
        {shown.length === 0 && <div className="k-empty"><Icon name="search" size={28} /><b>No automations match</b></div>}</div>}
    {ask && <Confirm title={`Delete ${ask.name}?`} action="Delete" onNo={() => setAsk(null)} onYes={() => { remove(ask); setAsk(null) }}>It will stop running. This cannot be undone.</Confirm>}</div>
}

export function AutoEditor({ a: start, agents, close, save, remove }: { a: Automation; agents: Agent[]; close: () => void; save: (a: Automation) => void; remove: (a: Automation) => void }) {
  const [a, setA] = useState(start); const [ask, setAsk] = useState(false); const ok = a.name.trim() && a.prompt.trim()
  if (ask) return <Confirm title={`Delete ${start.name}?`} action="Delete" onNo={() => setAsk(false)} onYes={() => remove(start)}>It will stop running. This cannot be undone.</Confirm>
  return <Modal title={start.id ? 'Edit automation' : 'New automation'} onClose={close}><form onSubmit={e => { e.preventDefault(); if (ok) save({ ...a, name: a.name.trim(), prompt: a.prompt.trim() }) }}>
    <Field label="Name"><Input autoFocus value={a.name} maxLength={60} onChange={e => setA({ ...a, name: e.target.value })} /></Field>
    <Field label="Agent"><Select value={a.agent} onChange={e => setA({ ...a, agent: e.target.value })}>{agents.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
    <Field label="What should it do?" hint="Say it like you would to a friend. Say what it must not do too."><TextArea rows={4} value={a.prompt} onChange={e => setA({ ...a, prompt: e.target.value })} placeholder="Open my email and tell me what is new" /></Field>
    <Field label="How often?" hint="Timed runs only happen while Corva is open and the brain is connected."><Segmented label="How often" value={a.every} onChange={v => setA({ ...a, every: v, last: Date.now() })} options={[{ value: 'manual', label: 'Whenever' }, { value: 'hourly', label: 'Hourly' }, { value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }]} /></Field>
    <footer>{start.id && <Button variant="danger" onClick={() => setAsk(true)}>Delete</Button>}<span className="grow" /><Button variant="primary" type="submit" disabled={!ok}>Save</Button></footer></form></Modal>
}

/* ---------------- Cmd+K palette ---------------- */
const SCOPES: [Scope, string][] = [['all', 'All'], ['chats', 'Chats'], ['agents', 'Agents'], ['automations', 'Automations'], ['actions', 'Actions']]
function Hl({ text, at }: { text: string; at: number[] }) {
  if (!at.length) return <>{text}</>
  const on = new Set(at); const out: ReactNode[] = []; let run = ''; let mark = false
  const flush = () => { if (run) out.push(mark ? <mark key={out.length}>{run}</mark> : run); run = '' }
  for (let i = 0; i < text.length; i++) { const m = on.has(i); if (m !== mark) { flush(); mark = m } run += text[i] } flush()
  return <>{out}</>
}

export function Palette({ close, data, go }: { close: () => void; data: Data; go: (r: Row) => void }) {
  const [q, setQ] = useState(''); const [scope, setScope] = useState<Scope>('all'); const [at, setAt] = useState(0); const list = useRef<HTMLDivElement>(null)
  const rows = useMemo(() => search(q, scope, data), [q, scope, data])
  useEffect(() => { setAt(0) }, [q, scope])
  useEffect(() => { list.current?.querySelector<HTMLElement>('.on')?.scrollIntoView?.({ block: 'nearest' }) }, [at, rows])
  const n = Math.max(rows.length, 1)
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt((at + 1) % n) } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((at + n - 1) % n) }
    else if (e.key === 'Enter') { e.preventDefault(); if (rows[at]) go(rows[at]) }
    else if (e.key === 'Tab' && !e.shiftKey && !e.metaKey) { e.preventDefault(); const i = SCOPES.findIndex(s => s[0] === scope); setScope(SCOPES[(i + 1) % SCOPES.length][0]) }
  }
  let last = ''
  return <Modal title="Search" bare onClose={close}><div className="cmd"><Icon name="search" size={18} /><input autoFocus role="combobox" aria-expanded aria-controls="cmd-list" aria-label="Search chats, agents, automations and actions" placeholder="Search, or type > for actions and @ for agents" value={q} onChange={e => setQ(e.target.value)} onKeyDown={key} /></div>
    <div className="scopes" role="tablist" aria-label="Narrow the search">{SCOPES.map(([v, l]) => <button key={v} type="button" role="tab" aria-selected={scope === v} className={scope === v ? 'on' : ''} onClick={() => setScope(v)}>{l}</button>)}</div>
    <div className="cmdlist" id="cmd-list" role="listbox" ref={list}>{rows.map((r, i) => { const head = r.group !== last; last = r.group
      return <div key={r.key}>{head && <div className="grp">{r.group}</div>}<button type="button" role="option" aria-selected={i === at} className={i === at ? 'on' : ''} onMouseMove={() => setAt(i)} onClick={() => go(r)}>
        <span className="ico">{r.agent && r.group !== 'Actions' ? <Avatar a={r.agent} size={22} /> : <Icon name={r.icon ?? 'chat'} size={17} />}</span>
        <span className="txt"><span className="t"><Hl text={r.title} at={r.at} /></span>{r.snippet && <span className="s"><Hl text={r.snippet.text} at={r.snippet.at} /></span>}</span>
        {r.note && <small>{r.note}</small>}{i === at && <kbd className="k-kbd">⏎</kbd>}</button></div> })}
      {!rows.length && <div className="none"><b>Nothing found{q ? ` for "${q.trim()}"` : ''}</b><p className="muted">Try fewer words, or press Tab to search everything.</p></div>}</div>
    <footer className="cmdfoot"><span><kbd className="k-kbd">↑↓</kbd> move</span><span><kbd className="k-kbd">⏎</kbd> open</span><span><kbd className="k-kbd">Tab</kbd> narrow</span><span><kbd className="k-kbd">Esc</kbd> close</span></footer></Modal>
}
export { uid, toast, copyAgent }
