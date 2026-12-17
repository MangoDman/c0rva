// Search for the command palette: forgiving matching (word starts, partial words, a few typos in order) and a
// ranking that puts the best result first. Pure functions, so they are easy to test.
import type { Agent, Automation, Thread } from './agents'
import type { Item } from './brain'
import type { IconName } from './kit'

export interface Hit { score: number; at: number[] }

/** Does every word of `q` appear in `text`? Whole pieces score best, then pieces at a word start, then letters in order. */
export function match(q: string, text: string): Hit | null {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean); const t = text.toLowerCase()
  if (!words.length) return { score: 0, at: [] }
  let score = 0; const at = new Set<number>()
  for (const w of words) {
    const i = t.indexOf(w)
    if (i >= 0) { score += 100 - Math.min(i, 60) + (i === 0 || /[^a-z0-9]/.test(t[i - 1]) ? 30 : 0) + w.length * 2; for (let k = 0; k < w.length; k++) at.add(i + k); continue }
    if (w.length < 3) return null
    let p = 0; const idx: number[] = []
    for (const ch of w) { const j = t.indexOf(ch, p); if (j < 0) return null; idx.push(j); p = j + 1 }
    if (idx[idx.length - 1] - idx[0] > w.length * 3) return null // letters too far apart to mean it
    score += 20 - (idx[idx.length - 1] - idx[0] - w.length); idx.forEach(k => at.add(k))
  }
  return { score, at: [...at].sort((a, b) => a - b) }
}

/** A short piece of `text` around the first matched letter, with the match positions moved to fit. */
export function snippet(text: string, at: number[], width = 80): { text: string; at: number[] } {
  const flat = text.replace(/\s+/g, ' ')
  const start = Math.max(0, (at[0] ?? 0) - 24); const cut = flat.slice(start, start + width)
  return { text: (start > 0 ? '…' : '') + cut + (start + width < flat.length ? '…' : ''), at: at.map(i => i - start + (start > 0 ? 1 : 0)).filter(i => i >= 0 && i < cut.length + 1) }
}

export type Scope = 'all' | 'chats' | 'agents' | 'automations' | 'actions'
export type Group = 'Actions' | 'Agents' | 'Automations' | 'Chats' | 'Messages'
export interface Row { key: string; group: Group; title: string; note?: string; snippet?: { text: string; at: number[] }; icon?: IconName; agent?: Agent; at: number[]; score: number; go: { kind: 'action' | 'agent' | 'auto' | 'thread'; id: string } }
export interface Action { id: string; label: string; hint?: string; icon: IconName; words?: string }
export interface Data { agents: Agent[]; threads: Thread[]; autos: Automation[]; feed: Item[]; actions: Action[] }

const ORDER: Group[] = ['Actions', 'Agents', 'Automations', 'Chats', 'Messages']
const SCOPE: Record<Scope, Group[]> = { all: ORDER, chats: ['Chats', 'Messages'], agents: ['Agents'], automations: ['Automations'], actions: ['Actions'] }

/** Results for a query. A leading ">" means actions only and "@" means agents only. With no query: the actions,
 *  your latest chats and your agents. */
export function search(raw: string, scope: Scope, d: Data, now = Date.now()): Row[] {
  let q = raw.trim(); let sc = scope
  if (q.startsWith('>')) { sc = 'actions'; q = q.slice(1).trim() } else if (q.startsWith('@')) { sc = 'agents'; q = q.slice(1).trim() }
  const groups = SCOPE[sc]; const rows: Row[] = []; const empty = q === ''
  const agentOf = (id: string) => d.agents.find(a => a.id === id)
  const add = (r: Omit<Row, 'at' | 'score'>, text: string, extra = '') => { const m = match(q, text) ?? (extra ? match(q, extra) : null); if (m) rows.push({ ...r, at: match(q, text) ? m.at : [], score: m.score + (match(q, text) ? 0 : -15) }) }
  if (groups.includes('Actions')) for (const a of d.actions) add({ key: 'x' + a.id, group: 'Actions', title: a.label, note: a.hint, icon: a.icon, go: { kind: 'action', id: a.id } }, a.label, a.words)
  if (groups.includes('Agents')) for (const a of d.agents) add({ key: 'a' + a.id, group: 'Agents', title: a.name, note: a.role || 'Custom agent', agent: a, go: { kind: 'agent', id: a.id } }, a.name, `${a.role} ${a.brief}`)
  if (groups.includes('Automations')) for (const a of d.autos) add({ key: 'u' + a.id, group: 'Automations', title: a.name, note: a.prompt.slice(0, 60), icon: 'clock', agent: agentOf(a.agent), go: { kind: 'auto', id: a.id } }, a.name, a.prompt)
  if (groups.includes('Chats')) for (const t of d.threads) add({ key: 't' + t.id, group: 'Chats', title: t.title, note: agentOf(t.agent)?.name, agent: agentOf(t.agent), go: { kind: 'thread', id: t.id } }, t.title)
  if (groups.includes('Messages') && !empty) {
    const best = new Map<string, Row>()
    for (const i of d.feed) {
      if ((i.kind !== 'you' && i.kind !== 'say') || !i.thread) continue
      const m = match(q, i.text); const th = d.threads.find(t => t.id === i.thread); if (!m || !th) continue
      const r: Row = { key: 'm' + i.id, group: 'Messages', title: th.title, note: i.kind === 'you' ? 'You wrote' : 'Corva said', snippet: snippet(i.text, m.at), agent: agentOf(th.agent), at: [], score: m.score - 10, go: { kind: 'thread', id: th.id } }
      if (!best.has(th.id) || best.get(th.id)!.score < r.score) best.set(th.id, r)
    }
    rows.push(...best.values())
  }
  const limit = sc === 'all' ? 5 : 12
  const out: Row[] = []
  for (const g of ORDER) {
    let part = rows.filter(r => r.group === g)
    if (empty && g === 'Chats') part = part.sort((a, b) => (d.threads.find(t => t.id === b.go.id)?.at ?? 0) - (d.threads.find(t => t.id === a.go.id)?.at ?? 0))
    else part = part.sort((a, b) => b.score - a.score)
    out.push(...part.slice(0, empty && g === 'Agents' ? 4 : limit))
  }
  void now
  return out
}
