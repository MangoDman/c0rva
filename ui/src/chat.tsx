import { useEffect, useRef, useState } from 'react'
import { Avatar as KitAvatar, Badge, Button, Card, Collapsible, Icon, IconButton, Menu, Segmented, type IconName, type Tone } from './kit'
import { Mark, Shader } from './art'
import type { Agent } from './agents'
import type { Item, State, Step } from './brain'

export const Avatar = ({ a, size = 28 }: { a: Agent; size?: number }) => <KitAvatar name={a.name} hue={a.hue} size={size} />
export const verdictTone = (o: Step['outcome']): Tone => o === 'allow' ? 'good' : o === 'confirm' ? 'warn' : o === 'block' ? 'bad' : 'neutral'
export const verdictWord = (o: Step['outcome']) => o === 'allow' ? 'safe' : o === 'confirm' ? 'ask first' : o === 'block' ? 'blocked' : 'checking'

const SUGGEST: [IconName, string][] = [['note', 'Open Notes and write down my to-do list'], ['mail', 'Find my newest email and tell me what it says'], ['doc', 'Check this document for mistakes before I send it'], ['bulb', 'Show me how to save a PDF from this app']]

function Plan({ ids, steps, focus, setFocus }: { ids: string[]; steps: Step[]; focus: string; setFocus: (id: string) => void }) {
  const rows = ids.map(id => steps.find(x => x.id === id)).filter((x): x is Step => !!x)
  if (!rows.length) return <Card className="muted">The steps for this plan are no longer available.</Card>
  const blocked = rows.filter(r => r.outcome === 'block').length; const asked = rows.filter(r => r.outcome === 'confirm').length
  return <Card className="plan"><Collapsible title={`Here is my plan: ${rows.length} step${rows.length === 1 ? '' : 's'}`} aside={blocked ? `${blocked} blocked` : asked ? `${asked} need your OK` : 'all checked and safe'}>
    <ol>{rows.map((r, i) => <li key={r.id}><button type="button" className={focus === r.id ? 'on' : ''} onClick={() => setFocus(r.id)}><b>{i + 1}</b><code>{r.line}</code><Badge tone={verdictTone(r.outcome)}>{verdictWord(r.outcome)}</Badge></button>{r.reason && <small>{r.reason}{r.risk !== null ? `, risk ${r.risk.toFixed(2)}` : ''}</small>}</li>)}</ol></Collapsible></Card>
}

export function Feed({ items, s, agent, focus, setFocus, answer, stopTask, running }: { items: Item[]; s: State; agent: Agent; focus: string; setFocus: (id: string) => void; answer: (id: string, ok: boolean) => void; stopTask: (id: string) => void; running: boolean }) {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'end' }) }, [items.length, running])
  return <div className="feed" role="log" aria-live="polite">{items.map(i => {
    switch (i.kind) {
      case 'you': return <div key={i.id} className="msg you">{i.text}</div>
      case 'say': return <div key={i.id} className="msg agent"><Avatar a={agent} /><p>{i.text}</p></div>
      case 'plan': return <div key={i.id} className="msg agent"><span className="gap" /><Plan ids={i.steps} steps={s.steps} focus={focus} setFocus={setFocus} /></div>
      case 'ask': return <div key={i.id} className="msg agent"><span className="gap" /><Card tone="ask" className={i.result}><div className="row"><Icon name="shield" size={18} /><b>{i.result === 'open' ? 'Can I do this?' : i.result === 'approved' ? 'You said yes' : 'You said no'}</b></div><p>{i.summary}</p>
        {i.result === 'open' ? <div className="row"><Button variant="secondary" onClick={() => answer(i.ask, false)}>Not now</Button><Button variant="primary" onClick={() => answer(i.ask, true)}>Yes, go ahead</Button><small className="muted">If you do nothing, I will not do it.</small></div> : <small className="muted">{i.result === 'approved' ? 'Okay, going ahead.' : 'Okay, I did not do it.'}</small>}</Card></div>
      case 'task': return <div key={i.id} className="status"><span className={`dot ${i.state}`} />{i.state === 'active' || i.state === 'queued' ? 'Working on it' : i.state === 'done' ? 'All done' : 'Stopped'}: {i.title}{(i.state === 'active' || i.state === 'queued') && <Button variant="ghost" icon="stop" onClick={() => stopTask(i.task)}>Stop</Button>}</div>
      case 'error': return <div key={i.id} className="notice bad" role="alert">{i.text}</div>
    }
  })}{running && <div className="msg agent"><Mark size={26} className="bob" /><p className="thinking">{s.label === 'Listening' ? 'Thinking' : s.label}…</p></div>}<div ref={end} /></div>
}

export function Empty({ name, agent, pick, stats }: { name: string; agent: Agent; pick: (t: string) => void; stats: { chats: number; agents: number; autos: number; link: string; mode: string } }) {
  const h = new Date().getHours(); const greet = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  return <div className="hello"><Shader /><Mark size={56} /><h1><span>{greet}{name ? `, ${name}` : ''}.</span> <em>What shall we do?</em></h1><p className="muted">I plan every step, check it is safe, and ask before anything risky.</p>
    <div className="suggest">{SUGGEST.map(([ic, t]) => <button key={t} type="button" onClick={() => pick(t)}><span className="emo"><Icon name={ic} size={20} /></span>{t}</button>)}</div><div className="stats"><div><b>{stats.chats}</b><small>Chats</small></div><div><b>{stats.agents}</b><small>Agents</small></div><div><b>{stats.autos}</b><small>Automations</small></div><div className="live"><b><i className={stats.link === 'ready' ? 'on' : ''} />{stats.link === 'ready' ? 'Connected' : stats.link === 'connecting' ? 'Connecting' : 'Offline'}</b><small>{stats.mode === 'dry-run' ? 'Practice mode' : stats.mode === 'guide' ? 'Show-me mode' : stats.mode}</small></div></div></div>
}

export function Composer({ agent, agents, setAgent, locked, mode, setMode, link, send, running, stop }: { agent: Agent; agents: Agent[]; setAgent: (id: string) => void; locked: boolean; mode: string; setMode: (m: 'dry-run' | 'guide') => void; link: string; send: (t: string) => void; running: boolean; stop: () => void }) {
  const [text, setText] = useState(''); const box = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { const el = box.current; if (el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 200) + 'px' } }, [text])
  useEffect(() => { const f = (e: Event) => { setText((e as CustomEvent).detail as string); box.current?.focus() }; addEventListener('corva-prefill', f); return () => removeEventListener('corva-prefill', f) }, [])
  const go = () => { if (text.trim() && link === 'ready') { send(text); setText('') } }
  return <form className="composer" onSubmit={e => { e.preventDefault(); go() }}>
    <textarea ref={box} rows={1} aria-label="Message" placeholder={link === 'ready' ? `Tell ${agent.name} what you would like done…` : 'Waking up the brain… (is it running?)'} value={text} disabled={link !== 'ready'} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); go() } }} />
    <div className="bar">
      {locked ? <span className="chip"><Avatar a={agent} size={20} />{agent.name}</span> :
        <Menu up trigger={({ props }) => <button type="button" className="chip" title="Choose an agent" {...props}><Avatar a={agent} size={20} />{agent.name}<Icon name="down" size={14} /></button>} items={agents.map(a => ({ label: a.name, hint: a.role, on: a.id === agent.id, run: () => setAgent(a.id) }))} />}
      <Segmented label="Mode" value={mode as 'dry-run' | 'guide'} onChange={setMode} options={[{ value: 'dry-run', label: 'Practice', hint: 'Plan every step, post nothing' }, { value: 'guide', label: 'Show me', hint: 'Explain each step, never act' }]} />
      <span className="grow" />
      {running ? <IconButton icon="stop" label="Stop" variant="primary" className="send" onClick={stop} /> : <IconButton icon="send" label="Send" variant="primary" type="submit" className="send" disabled={link !== 'ready' || !text.trim()} />}
    </div></form>
}
