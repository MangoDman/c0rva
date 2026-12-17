// Client for the Corva brain: one WebSocket per session, JSON envelopes {type, id, session, ts, data}.
// The wire contract is protocol/corva-protocol.v1.json.
import { useCallback, useEffect, useReducer, useRef } from 'react'

export type Mode = 'dry-run' | 'guide' | 'background' | 'drive'
export type Link = 'offline' | 'connecting' | 'ready'
export type TaskState = 'active' | 'queued' | 'done' | 'stopped'
export interface Task { id: string; title: string; state: TaskState; notes: string[]; origin: 'user' | 'model'; at: number }
export interface Step { id: string; line: string; mode: string; risk: number | null; outcome: 'allow' | 'confirm' | 'block' | 'pending'; reason: string; at: number }
export interface Ask { id: string; summary: string; seconds: number; at: number }
export interface Line { id: number; kind: 'you' | 'corva' | 'system' | 'error'; text: string; at: number }
export interface State {
  link: Link; brain: string; provider: string; mode: Mode; label: string; error: string
  tasks: Task[]; steps: Step[]; asks: Ask[]; lines: Line[]; said: number
}
type Env = { type: string; data?: Record<string, unknown> }
type Act = { t: 'link'; link: Link; error?: string } | { t: 'mode'; mode: Mode } | { t: 'you'; text: string } | { t: 'ev'; ev: Env; now: number } | { t: 'asked'; id: string }

export const first = (): State => ({ link: 'offline', brain: '', provider: '', mode: 'dry-run', label: 'Offline', error: '', tasks: [], steps: [], asks: [], lines: [], said: 0 })
const str = (v: unknown, d = '') => typeof v === 'string' ? v : d
const num = (v: unknown): number | null => typeof v === 'number' ? v : null
const add = (s: State, kind: Line['kind'], text: string, at: number): State => ({ ...s, lines: [...s.lines.slice(-199), { id: s.said + 1, kind, text, at }], said: s.said + 1 })

export function reduce(s: State, a: Act): State {
  switch (a.t) {
    case 'link': return a.link === 'ready' ? { ...s, link: a.link, error: '' } : { ...s, link: a.link, error: a.error ?? s.error, label: a.link === 'offline' ? 'Offline' : 'Connecting', asks: a.link === 'offline' ? [] : s.asks }
    case 'mode': return { ...s, mode: a.mode }
    case 'you': return add(s, 'you', a.text, Date.now())
    case 'asked': return { ...s, asks: s.asks.filter(x => x.id !== a.id) }
    case 'ev': return event(s, a.ev, a.now)
  }
}

function event(s: State, ev: Env, now: number): State {
  const d = ev.data ?? {}
  switch (ev.type) {
    case 'session.created': return { ...s, link: 'ready', brain: str(d.brain), provider: str(d.provider), label: 'Listening' }
    case 'computer.label.updated': return { ...s, label: str(d.label, s.label) }
    case 'say': return add(s, 'corva', str(d.text), now)
    case 'error': return { ...add(s, 'error', str(d.message, str(d.code, 'Error')), now), error: str(d.message) }
    case 'task.updated': {
      const id = String(d.task_id); const notes = Array.isArray(d.notes) ? d.notes.map(String) : typeof d.notes === 'string' ? [d.notes] : []
      const next: Task = { id, title: str(d.title), state: str(d.state, 'queued') as TaskState, notes, origin: d.origin === 'model' ? 'model' : 'user', at: now }
      return { ...s, tasks: s.tasks.some(t => t.id === id) ? s.tasks.map(t => t.id === id ? next : t) : [next, ...s.tasks] }
    }
    case 'computer.commands': {
      const cmds = Array.isArray(d.cmds) ? d.cmds as Record<string, unknown>[] : []
      const rows: Step[] = cmds.map(c => ({ id: str(c.cmd_id), line: str(c.line), mode: str(c.mode), risk: null, outcome: 'pending', reason: '', at: now }))
      return { ...s, steps: [...rows.reverse(), ...s.steps].slice(0, 300) }
    }
    case 'computer.safety.started': case 'computer.safety.finished': {
      const id = str(d.cmd_id); const out = str(d.outcome)
      const steps = s.steps.map(x => x.id === id ? { ...x, risk: num(d.risk) ?? x.risk, outcome: out === 'allow' || out === 'confirm' || out === 'block' ? out : x.outcome, reason: str(d.reason, x.reason) } : x)
      return { ...s, steps }
    }
    case 'confirm.request': return { ...s, asks: [...s.asks.filter(x => x.id !== str(d.confirm_id)), { id: str(d.confirm_id), summary: str(d.summary), seconds: num(d.countdown_s) ?? 60, at: now }] }
    case 'live.transcript': return d.final ? add(s, d.role === 'user' ? 'you' : 'corva', str(d.text), now) : s
    default: return s
  }
}

export const DEFAULT_URL = 'ws://127.0.0.1:8765/v1/session'
export const DEMO = 'demo'

// Inside the desktop shell the interface talks to the brain through the shell's relay (a native
// client, which the brain accepts). In a plain browser it falls back to a direct WebSocket,
// which the brain refuses by design, so the browser offers the demo instead.
export const native = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

// A scripted stand-in for the brain, so the interface can be explored with nothing running.
// It plans a few harmless steps and asks for approval on anything that sounds like sending.
export function demoScript(text: string): [number, Env][] {
  const id = String(Date.now() % 100000); const sends = /\b(send|post|delete|buy|pay)\b/i.test(text)
  const out: [number, Env][] = [
    [0, { type: 'task.updated', data: { task_id: id, state: 'active', title: text, notes: ['Planning'], origin: 'user' } }],
    [300, { type: 'computer.label.updated', data: { label: 'Planning' } }],
    [600, { type: 'computer.commands', data: { cmds: [{ cmd_id: id + 'a', line: 'move 640 360', mode: 'dry-run' }, { cmd_id: id + 'b', line: 'click 640 360', mode: 'dry-run' }] } }],
    [800, { type: 'computer.safety.finished', data: { cmd_id: id + 'a', risk: 0.05, outcome: 'allow', reason: 'low risk' } }],
    [900, { type: 'computer.safety.finished', data: { cmd_id: id + 'b', risk: sends ? 0.7 : 0.1, outcome: sends ? 'confirm' : 'allow', reason: sends ? 'could send something' : 'low risk' } }],
  ]
  if (sends) out.push([1000, { type: 'confirm.request', data: { confirm_id: id, cmd_id: id + 'b', summary: 'press return (send)', countdown_s: 60 } }])
  out.push([1400, { type: 'say', data: { text: 'This is a dry run, so nothing was sent to your apps.' } }], [1500, { type: 'task.updated', data: { task_id: id, state: 'done', title: text, notes: ['Dry run finished'], origin: 'user' } }], [1500, { type: 'computer.label.updated', data: { label: 'Listening' } }])
  return out
}

const SESSION = (mode: Mode) => JSON.stringify({ type: 'session.create', data: { client: 'Corva.ui/0.1', modes: ['dry-run', 'guide'], mode, input_backend: 'dry-run', capabilities: [], capture: 'screen', confirmations: true } })
let epoch = 0

export function useBrain(url: string, mode: Mode) {
  const [state, dispatch] = useReducer(reduce, undefined, first)
  const ws = useRef<WebSocket | null>(null)
  const timers = useRef<number[]>([]); const stop = useRef<() => void>(() => {})
  const send = useCallback((type: string, data: Record<string, unknown>) => { if (url === DEMO) { if (type === 'input.text.append') for (const [ms, ev] of demoScript(String(data.text))) timers.current.push(window.setTimeout(() => dispatch({ t: 'ev', ev, now: Date.now() }), ms)); return } if (native) { const f = JSON.stringify({ type, data }); void import('@tauri-apps/api/core').then(m => m.invoke('brain_send', { frame: f })).catch(() => dispatch({ t: 'link', link: 'offline' })); return } if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(JSON.stringify({ type, data })) }, [url])
  const connect = useCallback(() => {
    ws.current?.close(); stop.current(); stop.current = () => {}; epoch++
    dispatch({ t: 'link', link: 'connecting' })
    if (url === DEMO) { ws.current = null; setTimeout(() => dispatch({ t: 'ev', ev: { type: 'session.created', data: { brain: 'demo', provider: 'Demo brain' } }, now: Date.now() }), 200); return }
    if (native) {
      const gen = ++epoch
      void (async () => {
        const [{ invoke }, { listen }] = await Promise.all([import('@tauri-apps/api/core'), import('@tauri-apps/api/event')])
        const off = [await listen<string>('brain://message', m => { if (gen === epoch) { try { dispatch({ t: 'ev', ev: JSON.parse(m.payload) as Env, now: Date.now() }) } catch { /* ignore */ } } }), await listen('brain://closed', () => { if (gen === epoch) dispatch({ t: 'link', link: 'offline' }) })]
        stop.current = () => { off.forEach(f => f()); void invoke('brain_close') }
        try { await invoke('brain_connect', { url }); await invoke('brain_send', { frame: SESSION(mode) }) } catch (e) { if (gen === epoch) dispatch({ t: 'link', link: 'offline', error: String(e) }) }
      })()
      return
    }
    let sock: WebSocket
    try { sock = new WebSocket(url) } catch (e) { dispatch({ t: 'link', link: 'offline', error: (e as Error).message }); return }
    ws.current = sock
    sock.onopen = () => sock.send(SESSION(mode))
    sock.onmessage = m => { if (typeof m.data !== 'string') return; try { dispatch({ t: 'ev', ev: JSON.parse(m.data) as Env, now: Date.now() }) } catch { /* ignore a malformed frame */ } }
    sock.onerror = () => dispatch({ t: 'link', link: 'offline', error: `Could not reach the brain at ${url}. Start it with: corva serve` })
    sock.onclose = () => { if (ws.current === sock) dispatch({ t: 'link', link: 'offline' }) }
  }, [url, mode])
  useEffect(() => { connect(); return () => { const s = ws.current; ws.current = null; s?.close(); stop.current(); epoch++; timers.current.forEach(clearTimeout); timers.current = [] } }, [connect])
  const say = useCallback((text: string) => { const t = text.trim(); if (!t) return; dispatch({ t: 'you', text: t }); send('input.text.append', { text: t }) }, [send])
  const answer = useCallback((id: string, approved: boolean) => { send('confirm.reply', { confirm_id: id, approved }); dispatch({ t: 'asked', id }) }, [send])
  const task = useCallback((verb: 'activate' | 'dismiss' | 'finish', id: string) => send(`task.${verb}`, { task_id: /^\d+$/.test(id) ? Number(id) : id }), [send])
  return { state, say, answer, task, reconnect: connect }
}
