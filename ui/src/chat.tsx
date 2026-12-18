import type { useVoice } from './voice'
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { applyVersions } from './versions'
import { Avatar as KitAvatar, Badge, Skeleton, toast, Button, Card, Collapsible, Icon, IconButton, Menu, Segmented, type IconName, type Tone } from './kit'
import { AgentOrb, Orb } from './art'
import type { Agent } from './agents'
import { Markdown } from './md'
import { keep, store } from './store'
import { play } from './sounds'
import { stripBrief, type Item, type Mode, type State, type Step } from './brain'

export const Avatar = ({ a, size = 28 }: { a: Agent; size?: number }) => <AgentOrb id={a.id} name={a.name} hue={a.hue} size={size} />
export const verdictTone = (o: Step['outcome']): Tone => o === 'allow' ? 'good' : o === 'confirm' ? 'warn' : o === 'block' ? 'bad' : 'neutral'
export const verdictWord = (o: Step['outcome']) => o === 'allow' ? 'safe' : o === 'confirm' ? 'ask first' : o === 'block' ? 'blocked' : 'checking'

const SUGGEST: [IconName, string][] = [['note', 'Open Notes and write down my to-do list'], ['mail', 'Find my newest email and tell me what it says'], ['doc', 'Check this document for mistakes before I send it'], ['bulb', 'Show me how to save a PDF from this app']]

const rated = (): Record<string, number> => { try { return JSON.parse(store('corva-rate', '{}')) } catch { return {} } }
function copyText(t: string) { void navigator.clipboard?.writeText(t).then(() => toast('Copied'), () => toast('Could not copy')) }
/** Quiet actions under an answer: copy, and say if it helped. They appear on hover or focus. */
function Actions({ id, text, you = false, again }: { id: number; text: string; you?: boolean; again?: string }) {
  const [r, setR] = useState(() => rated()[id] ?? 0); const [copied, setCopied] = useState(false)
  const rate = (v: number) => { const next = r === v ? 0 : v; setR(next); const all = rated(); if (next) all[id] = next; else delete all[id]; keep('corva-rate', JSON.stringify(all)); if (next) toast(next > 0 ? 'Thanks, noted' : 'Thanks, I will try to do better') }
  return <div className={`acts${you ? ' you' : ''}`}><IconButton icon={copied ? 'check' : 'copy'} label={copied ? 'Copied' : 'Copy'} size={15} onClick={() => { copyText(text); setCopied(true); setTimeout(() => setCopied(false), 1400) }} />
    {you && <IconButton icon="edit" label="Edit and resend" size={15} onClick={() => dispatchEvent(new CustomEvent('corva-prefill', { detail: text }))} />}
    {!you && again && <IconButton icon="refresh" label="Try again" size={15} onClick={() => dispatchEvent(new CustomEvent('corva-retry', { detail: again }))} />}
    {!you && <><IconButton icon="thumbup" label="Helpful" size={15} aria-pressed={r > 0} className={r > 0 ? 'on' : ''} onClick={() => rate(1)} /><IconButton icon="thumbdown" label="Not helpful" size={15} aria-pressed={r < 0} className={r < 0 ? 'on' : ''} onClick={() => rate(-1)} /></>}</div>
}

function Plan({ ids, steps, saved, focus, setFocus }: { ids: string[]; steps: Step[]; saved?: Step[]; focus: string; setFocus: (id: string) => void }) {
  const live = ids.map(id => steps.find(x => x.id === id && x.thread)).filter((x): x is Step => !!x)
  const rows = live.length === ids.length || !saved?.length ? live : saved
  if (!rows.length) return <Card className="muted">The steps for this plan are no longer available.</Card>
  const blocked = rows.filter(r => r.outcome === 'block').length; const asked = rows.filter(r => r.outcome === 'confirm').length
  return <Card className="plan"><Collapsible title={`Here is my plan: ${rows.length} step${rows.length === 1 ? '' : 's'}`} aside={blocked ? `${blocked} blocked` : asked ? `${asked} need your OK` : 'all checked and safe'}>
    <ol>{rows.map((r, i) => <li key={r.id}><button type="button" className={focus === r.id ? 'on' : ''} onClick={() => setFocus(r.id)}><b>{i + 1}</b><code>{r.line}</code><Badge tone={verdictTone(r.outcome)}>{verdictWord(r.outcome)}</Badge></button>{r.reason && <small>{r.reason}{r.risk !== null ? `, risk ${r.risk.toFixed(2)}` : ''}</small>}</li>)}</ol></Collapsible></Card>
}

// Replies appear as they are written, a few words at a time, with a soft caret: like Claude. History and reduced-motion show at once.
function Stream({ text, live }: { text: string; live: boolean }) {
  const words = useMemo(() => text.split(/(\s+)/), [text])
  const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const [n, setN] = useState(live && !calm ? 0 : words.length)
  useEffect(() => { if (n >= words.length) return; const t = setTimeout(() => setN(k => Math.min(words.length, k + 3)), 30); return () => clearTimeout(t) }, [n, words.length])
  return <div className={n < words.length ? 'streaming' : undefined}><Markdown text={n >= words.length ? text : words.slice(0, n).join('')} /></div>
}

export function Feed({ items, s, agent, focus, setFocus, answer, stopTask, running }: { items: Item[]; s: State; agent: Agent; focus: string; setFocus: (id: string) => void; answer: (id: string, ok: boolean) => void; stopTask: (id: string) => void; running: boolean }) {
  const mountedAt = useRef(Date.now()); const end = useRef<HTMLDivElement>(null); const box = useRef<HTMLDivElement>(null); const [away, setAway] = useState(false)
  useEffect(() => { if (!away) end.current?.scrollIntoView?.({ block: 'end' }) }, [items.length, running, away])
  const onScroll = () => { const el = box.current; if (el) setAway(el.scrollHeight - el.scrollTop - el.clientHeight > 160) }
  const [picked, setPicked] = useState<Record<number, number>>({}); const { shown: vis, info } = applyVersions(items, picked)
  let lastYou = ''
  const shown = vis.reduce<{ i: Item; n: number; again: string }[]>((acc, i) => { if (i.kind === 'you') lastYou = i.text; const prev = acc.at(-1); if (i.kind === 'error' && prev && prev.i.kind === 'error' && prev.i.text === i.text) { prev.n++; return acc } acc.push({ i, n: 1, again: lastYou }); return acc }, [])
  return <div className="feedwrap"><div className="feed" ref={box} onScroll={onScroll} role="log" aria-live="polite">{shown.map(({ i, n, again }) => {
    const node = ((): ReactNode => { switch (i.kind) {
      case 'you': return <div key={i.id} className="turn you"><div className="msg you">{i.text}</div><Actions id={i.id} text={i.text} you /></div>
      case 'say': return <div key={i.id} className="msg agent"><Orb size={26} /><div className="body"><Stream text={i.text} live={i.at > mountedAt.current} /><Actions id={i.id} text={i.text} again={again} /></div></div>
      case 'plan': return <div key={i.id} className="msg agent"><span className="gap" /><Plan ids={i.steps} saved={i.rows} steps={s.steps} focus={focus} setFocus={setFocus} /></div>
      case 'ask': return <div key={i.id} className="msg agent"><span className="gap" /><Card tone="ask" className={i.result}>{i.result === 'open' && <i className="countdown" style={{ ['--sec' as string]: `${i.seconds || 10}s` }} aria-hidden />}<div className="row"><Icon name="shield" size={18} /><b>{i.result === 'open' ? 'Can I do this?' : i.result === 'approved' ? 'You said yes' : 'You said no'}</b></div><p>{i.summary}</p>
        {i.result === 'open' ? <div className="row"><Button variant="secondary" onClick={() => answer(i.ask, false)}>Not now</Button><Button variant="primary" onClick={() => answer(i.ask, true)}>Yes, go ahead</Button><small className="muted">If you do nothing, I will not do it.</small></div> : <small className="muted">{i.result === 'approved' ? 'Okay, going ahead.' : 'Okay, I did not do it.'}</small>}</Card></div>
      case 'task': return <div key={i.id} className="status"><span className={`dot ${i.state}`} />{i.state === 'active' || i.state === 'queued' ? 'Working on it' : i.state === 'done' ? 'All done' : 'Stopped'}: {stripBrief(i.title)}{(i.state === 'active' || i.state === 'queued') && <Button variant="ghost" icon="stop" onClick={() => stopTask(i.task)}>Stop</Button>}</div>
      case 'error': return <div key={i.id} className="notice bad" role="alert"><span>{i.text}</span>{n > 1 && <b className="times">×{n}</b>}</div>
    } })()
    const v = info.get(i.id)
    return v ? <Fragment key={i.id}>{node}<div className="vers" role="group" aria-label="Versions of this reply"><button type="button" aria-label="Earlier version" disabled={v.index === 0} onClick={() => setPicked(p => ({ ...p, [v.key]: v.index - 1 }))}><Icon name="left" size={14} /></button><span>{v.index + 1} / {v.count}</span><button type="button" aria-label="Later version" disabled={v.index === v.count - 1} onClick={() => setPicked(p => ({ ...p, [v.key]: v.index + 1 }))}><Icon name="right" size={14} /></button></div></Fragment> : node
  })}{running && <div className="msg agent"><Orb size={26} state="busy" /><div className="body"><p className="thinking">{s.label === 'Listening' ? 'Thinking' : s.label}…</p></div></div>}<div ref={end} /></div>{away && <button type="button" className="jump" onClick={() => { setAway(false); end.current?.scrollIntoView?.({ block: 'end', behavior: 'smooth' }) }}><Icon name="arrowdown" size={14} />Latest</button>}</div>
}

export function Empty({ name, pick }: { name: string; pick: (t: string) => void }) {
  const h = new Date().getHours(); const greet = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
  return <div className="hello"><Orb size={72} /><h1>{greet}{name ? `, ${name}` : ''}</h1><p className="muted">What would you like done?</p>
    <div className="suggest">{SUGGEST.slice(0, 3).map(([, t]) => <button key={t} type="button" onClick={() => pick(t)}>{t}</button>)}</div></div>
}

export function Composer({ voice, agent, agents, setAgent, locked, mode, setMode, link, send, running, stop, label }: { agent: Agent; agents: Agent[]; setAgent: (id: string) => void; voice?: ReturnType<typeof useVoice>; locked: boolean; mode: string; setMode: (m: Mode) => void; link: string; send: (t: string, attached?: string) => void; running: boolean; stop: () => void; label?: string }) {
  const [text, setText] = useState(''); const box = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { const el = box.current; if (el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 200) + 'px' } }, [text])
  useEffect(() => { const f = (e: Event) => { setText((e as CustomEvent).detail as string); box.current?.focus() }; addEventListener('corva-prefill', f); return () => removeEventListener('corva-prefill', f) }, [])
  // Like Claude: the box is ready the moment a chat opens, typing anywhere lands in it, and coming back to the window puts the cursor back.
  useEffect(() => { if (link === 'ready') box.current?.focus() }, [link, locked])
  useEffect(() => { const f = () => setTimeout(() => box.current?.focus(), 30); addEventListener('corva-focus', f); const c = () => setText(''); addEventListener('corva-clear', c); return () => { removeEventListener('corva-focus', f); removeEventListener('corva-clear', c) } }, [])
  useEffect(() => {
    const idle = () => { const a = document.activeElement; return !a || a === document.body || a.tagName === 'MAIN' || a.tagName === 'DIV' }
    const key = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1 || !idle() || document.querySelector('dialog[open],[role=dialog]')) return; const el = box.current; if (el && !el.disabled) el.focus() }
    const win = () => { if (idle() && !document.querySelector('dialog[open],[role=dialog]')) box.current?.focus() }
    document.addEventListener('keydown', key); addEventListener('focus', win); return () => { document.removeEventListener('keydown', key); removeEventListener('focus', win) }
  }, [])
  // The same feedback as the ask bar: a "Done" moment when work finishes, and state words in the box while it works or listens.
  const [done, setDone] = useState(false); const was = useRef(false)
  useEffect(() => { if (was.current && !running) { setDone(true); const t = setTimeout(() => setDone(false), 2500); was.current = false; return () => clearTimeout(t) } was.current = running }, [running])
  const dictating = voice?.dict === 'listening'; const turning = voice?.dict === 'transcribing'
  const hearing = voice?.state === 'listening' || dictating
  const lvl = dictating ? voice?.dictLevel ?? 0 : voice?.level ?? 0
  const liveOn = voice?.live === 'on'
  useEffect(() => { const f = (e: Event) => { const t = String((e as CustomEvent).detail ?? ''); if (!t) return; setText(v => (v.trim() ? v.replace(/\s+$/, '') + ' ' : '') + t); setTimeout(() => box.current?.focus(), 0) }; addEventListener('corva-dictated', f); return () => removeEventListener('corva-dictated', f) }, [])
  const [heard, setHeard] = useState(false)
  useEffect(() => { if (hearing) setHeard(true); else if (heard) { const t = setTimeout(() => setHeard(false), 8000); return () => clearTimeout(t) } }, [hearing, heard])
  const hint = link !== 'ready' ? 'Waking up the brain… (is it running?)' : turning ? 'Turning your words into text…' : hearing ? 'Listening…' : (voice?.state === 'thinking' && heard) ? 'Heard you, working it out…' : running ? (label && label !== 'Listening' ? `${label}…` : 'Working on it…') : done ? 'Done' : `Tell ${agent.name} what you would like done…`
  const [rel, setRel] = useState(false); const wasHear = useRef(false)
  useEffect(() => { if (wasHear.current && !hearing) { setRel(true); const t = setTimeout(() => setRel(false), 750); wasHear.current = false; return () => clearTimeout(t) } wasHear.current = hearing }, [hearing])
  const talk = () => { if (!voice || turning) return; play(dictating ? 'stop' : 'start'); voice.dictate() }
  const chat = () => { if (!voice) return; play(liveOn ? 'stop' : 'start'); if (liveOn) voice.stopLive(); else void voice.startLive() }
  const [files, setFiles] = useState<{ name: string; text: string }[]>([]); const pick = useRef<HTMLInputElement>(null); const [over, setOver] = useState(false)
  const take = async (list: FileList | File[]) => {
    const add: { name: string; text: string }[] = []
    for (const f of Array.from(list)) {
      if (f.size > 200_000) { toast(`${f.name} is too big (200 KB at most)`); continue }
      const t = await f.text().catch(() => '')
      if (!t || /\u0000/.test(t.slice(0, 2000))) { toast(`${f.name} is not a text file. Corva reads text files only.`); continue }
      add.push({ name: f.name, text: t })
    }
    if (add.length) setFiles(v => [...v, ...add].slice(0, 5))
  }
  const typed = !!text.trim() || files.length > 0
  const go = () => { if (typed && link === 'ready') { play('send'); const att = files.map(f => `Attached file ${f.name}:\n${f.text}`).join('\n\n'); send(text.trim() || `Look at ${files.map(f => f.name).join(', ')}.`, att); setText(''); setFiles([]) } }
  return <form className={`composer${running ? ' working' : ''}${hearing ? ' listening' : ''}${over ? ' dropping' : ''}`} onSubmit={e => { e.preventDefault(); go() }} onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true) } }} onDragLeave={() => setOver(false)} onDrop={e => { if (e.dataTransfer.files.length) { e.preventDefault(); setOver(false); void take(e.dataTransfer.files) } }}>
    {liveOn && <div className={`livebar${voice?.talking ? ' ' + voice.talking : ''}`} role="status" aria-live="polite"><span className="wave" aria-hidden>{[0, 1, 2, 3, 4].map(k => <i key={k} style={{ ['--k' as string]: k }} />)}</span><span className="lt"><b>{voice?.talking === 'agent' ? 'Corva is speaking' : voice?.talking === 'user' ? 'Listening to you' : 'Voice mode is on'}</b><em>{voice?.liveLine ? voice.liveLine.text : 'Just talk. Corva hears you and answers.'}</em></span><Button onClick={chat}>End</Button></div>}
    {files.length > 0 && <div className="chips" aria-label="Attached files">{files.map((f, i) => <span key={f.name + i} className="fchip"><Icon name="doc" size={14} /><span>{f.name}</span><button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles(v => v.filter((_, j) => j !== i))}><Icon name="close" size={12} /></button></span>)}</div>}
    <div className={`pill${hearing ? ' hear' : ''}${rel ? ' rel' : ''}`}>{rel && <i className="burst" aria-hidden />}<Orb size={26} state={running ? 'busy' : link === 'ready' ? 'idle' : 'off'} className="in-orb" /><i className="edge" aria-hidden />
    <textarea ref={box} rows={1} aria-label="Message" onPaste={e => { if ([...e.clipboardData.files].some(f => f.type.startsWith('image/')) && !e.clipboardData.getData('text')) { e.preventDefault(); toast('Corva cannot read pasted images yet. It looks at your screen itself, so put what you want it to see on screen.'); return } const t = e.clipboardData.getData('text'); if (t.length > 3000 && files.length < 5) { e.preventDefault(); const k = t.length >= 10000 ? `${Math.round(t.length / 1000)},000` : t.length.toLocaleString(); setFiles(v => [...v, { name: `Pasted text · about ${k} characters`, text: t.slice(0, 200000) }]); toast('Long text kept as an attachment. It goes with your message.') } }} placeholder={hint} value={text} disabled={link !== 'ready'} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); go() } else if (e.key === 'Escape' && running) { e.preventDefault(); stop() } }} />
    <span className={`wave${hearing ? ' on' : ''}`} aria-hidden style={{ ['--lv' as string]: lvl }}>{[0, 1, 2, 3, 4].map(k => <i key={k} style={{ ['--k' as string]: k }} />)}</span>
    <div className="end">
      {done && !typed && !running && <span className="ok" aria-hidden><Icon name="check" size={16} /></span>}
      {running ? <IconButton icon="stop" label="Stop" variant="primary" className="send" onClick={stop} /> : <>
        <input ref={pick} type="file" multiple hidden accept="text/*,.md,.json,.csv,.log,.js,.ts,.tsx,.py,.swift,.rs,.go,.java,.html,.css,.yml,.yaml,.toml,.sh,.xml" onChange={e => { if (e.target.files) void take(e.target.files); e.target.value = '' }} />
        <IconButton icon="clip" label="Attach a text file" className="clipbtn" disabled={link !== 'ready' || files.length >= 5} onClick={() => pick.current?.click()} />
        {voice?.engine && <IconButton icon="mic" label={dictating ? 'Stop dictating' : 'Dictate'} className={`talkbtn${dictating ? ' hearing' : ''}`} style={{ ['--lv' as string]: lvl }} disabled={link !== 'ready' || turning || liveOn} onClick={talk} />}
        {voice?.engine && <IconButton icon="voice" label={liveOn ? 'End voice mode' : 'Use voice mode'} className={`livebtn${liveOn ? ' on' : ''}`} disabled={link !== 'ready' || voice.live === 'starting' || dictating} onClick={chat} />}
        <span className={`sendslot${typed ? ' typed' : ''}`}><IconButton icon="send" label="Send" type="submit" className="sendbtn" disabled={link !== 'ready' || !typed} tabIndex={typed ? 0 : -1} /></span></>}
    </div></div>
    <div className="meta"><span className="enterhint" aria-hidden>↵ send · ⇧↵ new line</span>
      {locked ? <span className="chip">{agent.name}</span> :
        <Menu up trigger={({ props }) => <button type="button" className="chip" title="Choose an agent" {...props}>{agent.name}<Icon name="down" size={14} /></button>} items={agents.map(a => ({ label: a.name, hint: a.role, on: a.id === agent.id, run: () => setAgent(a.id) }))} />}
      {(() => { const opts = [{ value: 'dry-run', label: 'Practice', hint: 'Plan every step, post nothing', icon: 'shield' as const }, { value: 'guide', label: 'Show me', hint: 'Explain each step, never act', icon: 'bulb' as const }, ...(voice?.engine ? [{ value: 'background', label: 'Background', hint: 'Works inside the target app. Your pointer stays put.', icon: 'monitor' as const }, ...(store('corva-drive', 'off') === 'on' ? [{ value: 'drive', label: 'Drive', hint: 'Uses your real mouse and keyboard. Esc twice stops.', icon: 'cursor' as const }] : [])] : [])]; const cur = opts.find(o => o.value === mode) ?? opts[0]
        return <Menu up trigger={({ props }) => <button type="button" className="chip modechip" title="How Corva works with you" {...props}><Icon name={cur.icon} size={15} />{cur.label}<Icon name="down" size={14} /></button>} items={opts.map(o => ({ label: o.label, hint: o.hint, on: o.value === mode, run: () => setMode(o.value as Mode) }))} /> })()}
    </div></form>
}
