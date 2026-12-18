// Client for the Corva brain: one WebSocket per session, JSON envelopes {type, id, session, ts, data}.
// The wire contract is protocol/corva-protocol.v1.json.
// Everything the brain says is folded into one chronological feed, each item tagged with the
// conversation (thread) that started the work, so the UI can show it as a conversation.
import { useCallback, useEffect, useReducer, useRef } from 'react'

import { store } from './store'
export type Mode = 'dry-run' | 'guide' | 'background' | 'drive'
export type Link = 'offline' | 'connecting' | 'ready'
export type TaskState = 'active' | 'queued' | 'done' | 'stopped'
const briefsSent = new Set<string>()
export const rememberBrief = (b: string) => { if (b) briefsSent.add(b) }
const flat = (x: string) => x.replace(/\s+/g, ' ').trim()
/** The agent's brief rides ahead of each request. The brain echoes it back in task titles, so take it out again for display. */
export function stripBrief(title: string): string {
  let t = flat(title)
  for (const b of briefsSent) { const f = flat(b); if (f && t.startsWith(f)) t = t.slice(f.length).trim() }
  return t
}

export interface Task { id: string; title: string; state: TaskState; notes: string[]; origin: 'user' | 'model'; at: number }
export interface Step { id: string; line: string; mode: string; risk: number | null; outcome: 'allow' | 'confirm' | 'block' | 'pending'; reason: string; at: number; x?: number; y?: number; thread: string }
export type Item =
  | { id: number; thread: string; at: number; kind: 'you'; text: string; agent: string; retry?: boolean }
  | { id: number; thread: string; at: number; kind: 'say'; text: string }
  | { id: number; thread: string; at: number; kind: 'plan'; steps: string[]; rows?: Step[] }
  | { id: number; thread: string; at: number; kind: 'ask'; ask: string; summary: string; seconds: number; result: 'open' | 'approved' | 'refused' }
  | { id: number; thread: string; at: number; kind: 'task'; task: string; title: string; state: TaskState }
  | { id: number; thread: string; at: number; kind: 'error'; text: string }
export interface State {
  link: Link; brain: string; provider: string; mode: Mode; label: string; error: string
  thread: string; tasks: Task[]; steps: Step[]; feed: Item[]; seq: number
}
type Env = { type: string; data?: Record<string, unknown> }
type Act = { t: 'link'; link: Link; error?: string } | { t: 'you'; text: string; thread: string; agent: string; now: number; retry?: boolean } | { t: 'ev'; ev: Env; now: number } | { t: 'asked'; id: string; approved: boolean } | { t: 'load'; feed: Item[] }

export const first = (): State => ({ link: 'offline', brain: '', provider: '', mode: 'dry-run', label: 'Offline', error: '', thread: '', tasks: [], steps: [], feed: [], seq: 0 })
const str = (v: unknown, d = '') => typeof v === 'string' ? v : d
const num = (v: unknown): number | null => typeof v === 'number' ? v : null
type Draft<T> = T extends unknown ? Omit<T, 'id' | 'thread'> & { thread?: string } : never
const push = (s: State, it: Draft<Item>): State => ({ ...s, seq: s.seq + 1, feed: [...s.feed.slice(-499), { ...it, id: s.seq + 1, thread: it.thread ?? s.thread } as Item] })

/** Where a planned line acts on screen: the wire target if present, else the two numbers after a pointer verb. */
export function pointOf(line: string, target?: unknown): [number, number] | null {
  const t = target as { x?: unknown; y?: unknown } | undefined
  if (t && typeof t.x === 'number' && typeof t.y === 'number') return [t.x, t.y]
  const m = /^(?:click|move|drag|double|right|point|hover)\w*\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/i.exec(line.trim())
  return m ? [Number(m[1]), Number(m[2])] : null
}

export function reduce(s: State, a: Act): State {
  switch (a.t) {
    case 'link': return a.link === 'ready' ? { ...s, link: a.link, error: '' } : { ...s, link: a.link, error: a.error ?? s.error, label: a.link === 'offline' ? 'Offline' : 'Connecting', feed: a.link === 'offline' ? s.feed.map(i => i.kind === 'ask' && i.result === 'open' ? { ...i, result: 'refused' as const } : i) : s.feed }
    case 'load': return { ...s, feed: a.feed, seq: a.feed.reduce((m, i) => Math.max(m, i.id), 0) }
    case 'you': return push({ ...s, thread: a.thread }, { at: a.now, kind: 'you', text: a.text, agent: a.agent, ...(a.retry ? { retry: true } : {}) })
    case 'asked': return { ...s, feed: s.feed.map(i => i.kind === 'ask' && i.ask === a.id ? { ...i, result: a.approved ? 'approved' as const : 'refused' as const } : i) }
    case 'ev': return event(s, a.ev, a.now)
  }
}

function event(s: State, ev: Env, now: number): State {
  const d = ev.data ?? {}
  switch (ev.type) {
    case 'session.created': return { ...s, link: 'ready', brain: str(d.brain), provider: str(d.provider), label: 'Listening' }
    case 'computer.label.updated': return { ...s, label: str(d.label, s.label) }
    case 'say': return push(s, { at: now, kind: 'say', text: str(d.text) })
    case 'error': return { ...push(s, { at: now, kind: 'error', text: str(d.message, str(d.code, 'Error')) }), error: str(d.message) }
    case 'task.updated': {
      const id = String(d.task_id); const notes = Array.isArray(d.notes) ? d.notes.map(String) : typeof d.notes === 'string' ? [d.notes] : []
      const next: Task = { id, title: stripBrief(str(d.title)), state: str(d.state, 'queued') as TaskState, notes, origin: d.origin === 'model' ? 'model' : 'user', at: now }
      const known = s.tasks.some(t => t.id === id)
      let r: State = { ...s, tasks: known ? s.tasks.map(t => t.id === id ? next : t) : [next, ...s.tasks] }
      const shown = r.feed.some(i => i.kind === 'task' && i.task === id)
      r = shown ? { ...r, feed: r.feed.map(i => i.kind === 'task' && i.task === id ? { ...i, state: next.state, title: next.title } : i) } : push(r, { at: now, kind: 'task', task: id, title: next.title, state: next.state })
      return r
    }
    case 'computer.commands': {
      const cmds = Array.isArray(d.cmds) ? d.cmds as Record<string, unknown>[] : []
      const rows: Step[] = cmds.map(c => { const p = pointOf(str(c.line), c.target); return { id: str(c.cmd_id), line: str(c.line), mode: str(c.mode), risk: null, outcome: 'pending', reason: '', at: now, x: p?.[0], y: p?.[1], thread: s.thread } })
      if (!rows.length) return s
      return push({ ...s, steps: [...rows.slice().reverse(), ...s.steps].slice(0, 400) }, { at: now, kind: 'plan', steps: rows.map(r => r.id) })
    }
    case 'computer.safety.started': case 'computer.safety.finished': {
      const id = str(d.cmd_id); const out = str(d.outcome)
      return { ...s, steps: s.steps.map(x => x.id === id ? { ...x, risk: num(d.risk) ?? x.risk, outcome: out === 'allow' || out === 'confirm' || out === 'block' ? out : x.outcome, reason: str(d.reason, x.reason) } : x) }
    }
    case 'confirm.request': {
      const id = str(d.confirm_id); if (s.feed.some(i => i.kind === 'ask' && i.ask === id)) return s
      return push(s, { at: now, kind: 'ask', ask: id, summary: str(d.summary), seconds: num(d.countdown_s) ?? 60, result: 'open' })
    }
    case 'live.transcript': return d.final ? push(s, d.role === 'user' ? { at: now, kind: 'you', text: str(d.text), agent: '' } : { at: now, kind: 'say', text: str(d.text) }) : s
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
export function demoScript(raw: string): [number, Env][] {
  const text = raw.split('\n\n').at(-1) ?? raw
  const id = String(Date.now() % 100000); const sends = /\b(send|post|delete|buy|pay)\b/i.test(text)
  const cmd = (k: string, line: string, x: number, y: number) => ({ cmd_id: id + k, line, mode: 'dry-run', target: { x, y, display: 1 } })
  const safe = (k: string, risk: number, outcome: string, reason: string): [number, Env] => [0, { type: 'computer.safety.finished', data: { cmd_id: id + k, risk, outcome, reason } }]
  const at = (ms: number, [, e]: [number, Env]): [number, Env] => [ms, e]
  const out: [number, Env][] = [
    [0, { type: 'task.updated', data: { task_id: id, state: 'active', title: text, notes: ['Looking at the screen'], origin: 'user' } }],
    [250, { type: 'computer.label.updated', data: { label: 'Planning' } }],
    [500, { type: 'say', data: { text: `I'll plan this step by step. Nothing runs in dry-run mode.` } }],
    [900, { type: 'computer.commands', data: { cmds: [cmd('a', 'move 320 210', 320, 210), cmd('b', 'click 320 210', 320, 210), cmd('c', 'type "hello"', 640, 400), cmd('d', sends ? 'press return' : 'click 900 120', 900, 120)] } }],
    at(1100, safe('a', 0.05, 'allow', 'low risk')), at(1250, safe('b', 0.1, 'allow', 'low risk')), at(1400, safe('c', 0.2, 'allow', 'typing into a text field')),
    at(1550, safe('d', sends ? 0.7 : 0.1, sends ? 'confirm' : 'allow', sends ? 'could send something' : 'low risk')),
  ]
  if (sends) out.push([1700, { type: 'confirm.request', data: { confirm_id: id, cmd_id: id + 'd', summary: 'press return (send)', countdown_s: 60 } }])
  out.push([2200, { type: 'say', data: { text: 'That is the plan. This was a dry run, so nothing was sent to your apps.' } }], [2300, { type: 'task.updated', data: { task_id: id, state: 'done', title: text, notes: ['Dry run finished'], origin: 'user' } }], [2300, { type: 'computer.label.updated', data: { label: 'Listening' } }])
  return out
}

const SESSION = (mode: Mode) => JSON.stringify({ type: 'session.create', data: { client: 'Corva.ui/0.1', modes: native ? ['dry-run', 'guide', 'background', 'drive'] : ['dry-run', 'guide'], mode, input_backend: mode === 'background' || mode === 'drive' ? 'live' : 'dry-run', capabilities: [], capture: 'screen', confirmations: store('corva-confirm', 'on') !== 'off' } })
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
  const say = useCallback((text: string, thread: string, agent: string, brief = '', retry = false) => { const t = text.trim(); if (!t) return; rememberBrief(brief); dispatch({ t: 'you', text: t, thread, agent, now: Date.now(), retry }); send('input.text.append', { text: brief ? `${brief}\n\n${t}` : t }) }, [send])
  const answer = useCallback((id: string, approved: boolean) => { send('confirm.reply', { confirm_id: id, approved }); dispatch({ t: 'asked', id, approved }) }, [send])
  const load = useCallback((feed: Item[]) => dispatch({ t: 'load', feed }), [])
  const task = useCallback((verb: 'activate' | 'dismiss' | 'finish', id: string) => send(`task.${verb}`, { task_id: /^\d+$/.test(id) ? Number(id) : id }), [send])
  return { state, say, answer, task, load, reconnect: connect, send }
}
