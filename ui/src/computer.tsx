// The Computer pane: what the agent is doing on the machine. It draws the planned actions on a
// map of the screen, in order, with the safety verdict on each. (Live frames come from the macOS,
// Windows or Linux client; this pane works from the actions the brain plans.)
import { useEffect, useMemo, useState } from 'react'
import { Badge, Button, Icon, IconButton } from './kit'
import { verdictTone, verdictWord } from './chat'
import { AgentCursor } from './art'
import type { State, Step } from './brain'

const colour = (o: Step['outcome']) => o === 'allow' ? 'var(--good)' : o === 'confirm' ? 'var(--warn-dot)' : o === 'block' ? 'var(--bad)' : 'var(--muted)'

export function Computer({ open, close, s, thread, focus, setFocus, stop, running }: { open: boolean; close: () => void; s: State; thread: string; focus: string; setFocus: (id: string) => void; stop: () => void; running: boolean }) {
  const steps = useMemo(() => s.steps.filter(x => x.thread === thread).slice().reverse(), [s.steps, thread])
  const placed = steps.filter(x => x.x !== undefined && x.y !== undefined)
  const W = Math.max(1280, Math.ceil(Math.max(0, ...placed.map(x => x.x!)) * 1.05)); const H = Math.max(800, Math.ceil(Math.max(0, ...placed.map(x => x.y!)) * 1.05))
  const last = steps.at(-1)
  return <aside className={`computer${open ? '' : ' shut'}`} aria-label="Computer" aria-hidden={!open} inert={!open}>
    <header data-tauri-drag-region><h2><Icon name="monitor" size={16} />Computer</h2><Badge tone={running ? 'warn' : 'neutral'}>{running ? s.label : s.link === 'ready' ? 'Resting' : 'Offline'}</Badge></header>
    <section className="env"><h3>Environment</h3>
      <div><Icon name="shield" size={16} />Mode<span>{s.mode === 'dry-run' ? 'Practice' : s.mode === 'guide' ? 'Show me' : s.mode}</span></div>
      <div><Icon name="sparkle" size={16} />Brain<span>{s.link === 'ready' ? (s.provider || 'Connected') : 'Offline'}</span></div>
      <div><Icon name="monitor" size={16} />Screen<span>{steps.length ? 'In use' : 'Idle'}</span></div></section>
    <h3 className="sec">Preview</h3>
    <figure className={`screen${placed.length === 0 ? ' empty' : ''}`} aria-label="Planned actions on the screen">
      {placed.length === 0 ? <div className="blank"><Icon name="monitor" size={22} /><p>{s.link === 'ready' ? 'Pointer actions appear here as Corva plans them.' : 'Connect the brain to see actions.'}</p></div> : <>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${placed.length} planned pointer actions`}>
        <rect width={W} height={H} className="wall" /><rect width={W} height="30" className="bar" />
        <circle cx="18" cy="15" r="5" className="dot" /><rect x="38" y="10" width="70" height="10" rx="5" className="dot" /><rect x={W - 110} y="10" width="86" height="10" rx="5" className="dot" />
        <rect x={W * 0.12} y={H * 0.16} width={W * 0.76} height={H * 0.66} rx="14" className="win" /><rect x={W * 0.12} y={H * 0.16} width={W * 0.76} height="44" rx="14" className="winbar" />
        {[0, 1, 2].map(i => <circle key={i} cx={W * 0.12 + 24 + i * 20} cy={H * 0.16 + 22} r="6" className="dot" />)}
        {placed.length > 1 && <polyline className="path" points={placed.map(p => `${p.x},${p.y}`).join(' ')} />}
        {placed.map((p, i) => <g key={p.id} className={`mark${focus === p.id ? ' on' : ''}`} transform={`translate(${p.x} ${p.y})`} onClick={() => setFocus(p.id)}>
          <circle r={focus === p.id ? 30 : 22} fill={colour(p.outcome)} opacity=".18" /><circle r="14" fill={colour(p.outcome)} /><text y="5" textAnchor="middle">{i + 1}</text></g>)}
      </svg>
      {(() => { const at = placed.find(p => p.id === focus) ?? placed.at(-1); return at ? <AgentCursor x={`${(at.x! / W) * 100}%`} y={`${(at.y! / H) * 100}%`} clicking={running} /> : null })()}
      </>}
    </figure>
    <h3 className="sec">Actions</h3>
    <div className="cmeta"><span>{steps.length} action{steps.length === 1 ? '' : 's'}</span><span className="muted">{last ? <code>{last.line}</code> : s.mode}</span>{running && <Button variant="danger" icon="stop" onClick={stop}>Stop</Button>}</div>
    <Now steps={steps.slice().reverse()} running={running} stop={stop} focus={focus} setFocus={setFocus} />
    <p className="foot muted">{s.mode === 'dry-run' ? 'Dry run: every step is planned and checked, nothing is posted.' : s.mode === 'guide' ? 'Guide: Corva explains each step and never acts.' : `Mode: ${s.mode}`} Press Esc twice to stop everything.</p>
  </aside>
}

/** The "Now" card: the task's steps in order, finished ones ticked, the one waiting on you in amber with its countdown. */
function Now({ steps, running, stop, focus, setFocus }: { steps: Step[]; running: boolean; stop: () => void; focus: string; setFocus: (id: string) => void }) {
  const [t, setT] = useState(0); const first = steps[0]?.at
  useEffect(() => { if (!running || !first) return; const k = () => setT(Math.max(0, Math.round((Date.now() - first) / 1000))); k(); const i = setInterval(k, 1000); return () => clearInterval(i) }, [running, first])
  if (!steps.length) return <p className="muted pad nowempty">Nothing yet. Ask an agent to do something.</p>
  const cur = steps.findIndex(x => x.outcome === 'confirm' || x.outcome === 'pending')
  return <section className="now" aria-label="Now"><h3>{running ? 'Now' : 'Last run'}</h3>
    <div className="nowcard"><header><b>{steps.length} step{steps.length === 1 ? '' : 's'}</b>{running && <><code>{Math.floor(t / 60)}:{String(t % 60).padStart(2, '0')}</code><Button variant="danger" icon="stop" onClick={stop}>Stop</Button></>}</header>
      <ol>{steps.map((x, i) => { const kind = x.outcome === 'block' ? 'bad' : x.outcome === 'allow' && (!running || i < (cur < 0 ? steps.length : cur)) ? 'done' : i === cur ? 'now' : 'next'
        return <li key={x.id} className={kind}><button type="button" className={focus === x.id ? 'on' : ''} onClick={() => setFocus(x.id)}><i aria-hidden>{kind === 'done' ? <Icon name="check" size={11} /> : kind === 'bad' ? '!' : ''}</i><span>{x.line}</span><small>{kind === 'now' ? (x.outcome === 'confirm' ? 'waiting for you' : 'checking') : kind === 'bad' ? 'blocked' : ''}</small></button></li> })}</ol></div></section>
}
