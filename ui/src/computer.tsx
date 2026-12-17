// The Computer pane: what the agent is doing on the machine. It draws the planned actions on a
// map of the screen, in order, with the safety verdict on each. (Live frames come from the macOS,
// Windows or Linux client; this pane works from the actions the brain plans.)
import { useMemo } from 'react'
import { Monitor01, StopCircle } from '@untitledui/icons'
import type { State, Step } from './brain'

export const tone = (o: Step['outcome']) => o === 'allow' ? 'ok' : o === 'confirm' ? 'warn' : o === 'block' ? 'bad' : ''
const colour = (o: Step['outcome']) => o === 'allow' ? 'var(--good)' : o === 'confirm' ? 'var(--warn-dot)' : o === 'block' ? 'var(--bad)' : 'var(--muted)'

export function Computer({ s, thread, focus, setFocus, stop, running }: { s: State; thread: string; focus: string; setFocus: (id: string) => void; stop: () => void; running: boolean }) {
  const steps = useMemo(() => s.steps.filter(x => x.thread === thread).slice().reverse(), [s.steps, thread])
  const placed = steps.filter(x => x.x !== undefined && x.y !== undefined)
  const W = Math.max(1280, Math.ceil(Math.max(0, ...placed.map(x => x.x!)) * 1.05)); const H = Math.max(800, Math.ceil(Math.max(0, ...placed.map(x => x.y!)) * 1.05))
  const last = steps.at(-1)
  return <aside className="computer" aria-label="Computer">
    <header><h2><Monitor01 size={16} strokeWidth={1.75} />Computer</h2><span className={`loz ${running ? 'warn' : ''}`}>{running ? s.label : s.link === 'ready' ? 'Idle' : 'Offline'}</span></header>
    <figure className="screen" aria-label="Planned actions on the screen">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${placed.length} planned pointer actions`}>
        <rect width={W} height={H} className="wall" /><rect width={W} height="30" className="bar" />
        <circle cx="18" cy="15" r="5" className="dot" /><rect x="38" y="10" width="70" height="10" rx="5" className="dot" /><rect x={W - 110} y="10" width="86" height="10" rx="5" className="dot" />
        <rect x={W * 0.12} y={H * 0.16} width={W * 0.76} height={H * 0.66} rx="14" className="win" /><rect x={W * 0.12} y={H * 0.16} width={W * 0.76} height="44" rx="14" className="winbar" />
        {[0, 1, 2].map(i => <circle key={i} cx={W * 0.12 + 24 + i * 20} cy={H * 0.16 + 22} r="6" className="dot" />)}
        {placed.length > 1 && <polyline className="path" points={placed.map(p => `${p.x},${p.y}`).join(' ')} />}
        {placed.map((p, i) => <g key={p.id} className={`mark${focus === p.id ? ' on' : ''}`} transform={`translate(${p.x} ${p.y})`} onClick={() => setFocus(p.id)}>
          <circle r={focus === p.id ? 30 : 22} fill={colour(p.outcome)} opacity=".18" /><circle r="14" fill={colour(p.outcome)} /><text y="5" textAnchor="middle">{i + 1}</text></g>)}
      </svg>
      {placed.length === 0 && <figcaption>{s.link === 'ready' ? 'Pointer actions appear here as Corva plans them.' : 'Connect the brain to see actions.'}</figcaption>}
    </figure>
    <div className="cmeta"><span>{steps.length} action{steps.length === 1 ? '' : 's'}</span><span className="muted">{last ? <code>{last.line}</code> : s.mode}</span>{running && <button className="danger" onClick={stop}><StopCircle size={15} strokeWidth={1.75} />Stop</button>}</div>
    <ol className="timeline">{steps.map((x, i) => <li key={x.id}><button className={focus === x.id ? 'on' : ''} onClick={() => setFocus(x.id)}><b>{i + 1}</b><code>{x.line}</code><span className={`loz ${tone(x.outcome)}`}>{x.outcome}</span></button></li>)}
      {steps.length === 0 && <li className="muted pad">Nothing yet. Ask an agent to do something.</li>}</ol>
    <p className="foot muted">{s.mode === 'dry-run' ? 'Dry run: every step is planned and checked, nothing is posted.' : s.mode === 'guide' ? 'Guide: Corva explains each step and never acts.' : `Mode: ${s.mode}`} Press Esc twice to stop everything.</p>
  </aside>
}
