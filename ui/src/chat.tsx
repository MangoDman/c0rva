import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronRight, Send01, ShieldTick, StopCircle } from '@untitledui/icons'
import type { Item, State, Step } from './brain'
import type { Agent } from './agents'
import { hue } from './agents'
import { tone } from './computer'

export const Avatar = ({ a, size = 28 }: { a: Agent; size?: number }) => <span className="avatar" aria-hidden style={{ width: size, height: size, background: hue(a), fontSize: size * 0.46 }}>{a.name[0].toUpperCase()}</span>

const SUGGEST = ['Open Notes and write down my to-do list', 'Find the newest email from my bank and summarise it', 'Check this document for mistakes before I send it', 'Show me how to export a PDF from this app']

function Plan({ ids, steps, focus, setFocus }: { ids: string[]; steps: Step[]; focus: string; setFocus: (id: string) => void }) {
  const [open, setOpen] = useState(true); const rows = ids.map(id => steps.find(x => x.id === id)).filter((x): x is Step => !!x)
  if (!rows.length) return <div className="card muted">Planned actions are no longer available.</div>
  const blocked = rows.filter(r => r.outcome === 'block').length; const asked = rows.filter(r => r.outcome === 'confirm').length
  return <div className="card plan"><button className="ghost fold" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}Planned {rows.length} action{rows.length === 1 ? '' : 's'}<span className="muted">{blocked ? `${blocked} blocked` : asked ? `${asked} need approval` : 'all checked'}</span></button>
    {open && <ol>{rows.map((r, i) => <li key={r.id}><button className={focus === r.id ? 'on' : ''} onClick={() => setFocus(r.id)}><b>{i + 1}</b><code>{r.line}</code><span className={`loz ${tone(r.outcome)}`}>{r.outcome}</span></button>{r.reason && <small className="muted">{r.reason}{r.risk !== null ? `, risk ${r.risk.toFixed(2)}` : ''}</small>}</li>)}</ol>}</div>
}

export function Feed({ items, s, agent, focus, setFocus, answer, stopTask, running }: { items: Item[]; s: State; agent: Agent; focus: string; setFocus: (id: string) => void; answer: (id: string, ok: boolean) => void; stopTask: (id: string) => void; running: boolean }) {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [items.length, running])
  return <div className="feed" role="log" aria-live="polite">{items.map(i => {
    switch (i.kind) {
      case 'you': return <div key={i.id} className="msg you">{i.text}</div>
      case 'say': return <div key={i.id} className="msg agent"><Avatar a={agent} /><p>{i.text}</p></div>
      case 'plan': return <div key={i.id} className="msg agent"><span className="gap" /><Plan ids={i.steps} steps={s.steps} focus={focus} setFocus={setFocus} /></div>
      case 'ask': return <div key={i.id} className="msg agent"><span className="gap" /><div className={`card ask ${i.result}`}><div className="row"><ShieldTick size={17} strokeWidth={1.75} /><b>{i.result === 'open' ? 'Approve this action?' : i.result === 'approved' ? 'Approved' : 'Refused'}</b></div><p>{i.summary}</p>
        {i.result === 'open' ? <div className="row"><button className="danger" onClick={() => answer(i.ask, false)}>Refuse</button><button className="primary" onClick={() => answer(i.ask, true)}>Approve</button><small className="muted">Refused on its own after {Math.round(i.seconds)} s.</small></div> : <small className="muted">{i.result === 'approved' ? <><Check size={13} /> You approved it.</> : 'Nothing ran.'}</small>}</div></div>
      case 'task': return <div key={i.id} className="status"><span className={`dot ${i.state}`} />{i.state === 'active' || i.state === 'queued' ? 'Working' : i.state === 'done' ? 'Finished' : 'Stopped'}: {i.title}{(i.state === 'active' || i.state === 'queued') && <button className="ghost" onClick={() => stopTask(i.task)}><StopCircle size={14} strokeWidth={1.75} />Stop</button>}</div>
      case 'error': return <div key={i.id} className="notice bad" role="alert">{i.text}</div>
    }
  })}{running && <div className="msg agent"><Avatar a={agent} /><p className="thinking"><i /><i /><i /><span className="sr">{s.label}</span></p></div>}<div ref={end} /></div>
}

export function Empty({ name, agent, pick }: { name: string; agent: Agent; pick: (t: string) => void }) {
  const h = new Date().getHours(); const greet = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  return <div className="hello"><Avatar a={agent} size={44} /><h1>{greet}{name ? `, ${name}` : ''}</h1><p className="muted">{agent.name} is ready. {agent.role}.</p>
    <div className="suggest">{SUGGEST.map(t => <button key={t} onClick={() => pick(t)}>{t}</button>)}</div></div>
}

export function Composer({ agent, agents, setAgent, locked, mode, setMode, link, send, running, stop }: { agent: Agent; agents: Agent[]; setAgent: (id: string) => void; locked: boolean; mode: string; setMode: (m: 'dry-run' | 'guide') => void; link: string; send: (t: string) => void; running: boolean; stop: () => void }) {
  const [text, setText] = useState(''); const [menu, setMenu] = useState(false); const box = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { const el = box.current; if (el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 200) + 'px' } }, [text])
  useEffect(() => { const f = (e: Event) => { setText((e as CustomEvent).detail as string); box.current?.focus() }; addEventListener('corva-prefill', f); return () => removeEventListener('corva-prefill', f) }, [])
  const go = () => { if (text.trim() && link === 'ready') { send(text); setText('') } }
  return <form className="composer" onSubmit={e => { e.preventDefault(); go() }}>
    <textarea ref={box} rows={1} aria-label="Message" placeholder={link === 'ready' ? `Ask ${agent.name} to do something on your computer` : 'Connect the brain to start'} value={text} disabled={link !== 'ready'} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); go() } }} />
    <div className="bar">
      <div className="pop-host"><button type="button" className="chip" disabled={locked} aria-expanded={menu} title={locked ? 'This chat belongs to one agent' : 'Choose an agent'} onClick={() => setMenu(!menu)}><Avatar a={agent} size={18} />{agent.name}{!locked && <ChevronDown size={13} />}</button>
        {menu && <div className="menu up" role="menu" onMouseLeave={() => setMenu(false)}>{agents.map(a => <button type="button" key={a.id} className="ghost" onClick={() => { setAgent(a.id); setMenu(false) }}><Avatar a={a} size={20} /><span>{a.name}<small>{a.role}</small></span>{a.id === agent.id && <Check size={14} />}</button>)}</div>}</div>
      <div className="seg" role="group" aria-label="Mode">{(['dry-run', 'guide'] as const).map(m => <button type="button" key={m} aria-pressed={mode === m} title={m === 'dry-run' ? 'Plan every step, post nothing' : 'Explain each step, never act'} onClick={() => setMode(m)}>{m}</button>)}</div>
      <span className="grow" />
      {running ? <button type="button" className="send stop" aria-label="Stop" onClick={stop}><StopCircle size={18} strokeWidth={1.75} /></button> : <button type="submit" className="send" aria-label="Send" disabled={link !== 'ready' || !text.trim()}><Send01 size={17} strokeWidth={1.75} /></button>}
    </div></form>
}
