// Agents are named roles that share the one brain: each carries a short brief that is sent ahead
// of the request, so the same planner behaves differently. They live on this computer.
import { keep, store } from './store'
import type { Item } from './brain'

export interface Agent { id: string; name: string; role: string; brief: string; hue: number; builtin?: boolean }
export interface Thread { id: string; agent: string; title: string; at: number; pinned?: boolean }

export const BUILTIN: Agent[] = [
  { id: 'corva', name: 'Corva', role: 'Everyday companion', hue: 205, builtin: true, brief: 'You are Corva, a friendly everyday assistant. Keep steps short, say what you are about to do, and ask before anything that sends, deletes or pays.' },
  { id: 'operator', name: 'Operator', role: 'Carries out multi-step app tasks', hue: 214, builtin: true, brief: 'You are Operator. Work through the task in small verified steps across apps. After each step check the screen before the next, and stop if something looks different than expected.' },
  { id: 'researcher', name: 'Researcher', role: 'Reads and summarises, never types', hue: 178, builtin: true, brief: 'You are Researcher. Only look, scroll and read. Never type into fields, click send, buy or change anything. Report what you found in plain words.' },
  { id: 'reviewer', name: 'Reviewer', role: 'Checks work before it goes out', hue: 148, builtin: true, brief: 'You are Reviewer. Read the open work carefully, list problems and suggestions, and change nothing yourself.' },
]

const read = <T,>(k: string, d: T): T => { try { const v = JSON.parse(store(k, '')) as T; return v ?? d } catch { return d } }
export const loadAgents = (): Agent[] => [...BUILTIN, ...read<Agent[]>('corva-agents', []).filter(a => a && typeof a.id === 'string' && typeof a.name === 'string')]
export const saveAgents = (all: Agent[]) => keep('corva-agents', JSON.stringify(all.filter(a => !a.builtin)))
const old = (id: string) => (id === 'tofu' ? 'corva' : id)
export const loadThreads = (): Thread[] => read<Thread[]>('corva-threads', []).map(t => ({ ...t, agent: old(t.agent) }))
export const saveThreads = (t: Thread[]) => keep('corva-threads', JSON.stringify([...t.filter(x => x.pinned), ...t.filter(x => !x.pinned).slice(0, 60)]))
export const loadFeed = (): Item[] => read<Item[]>('corva-feed', []).map(i => ('agent' in i && typeof (i as { agent?: string }).agent === 'string' ? { ...i, agent: old((i as { agent: string }).agent) } : i) as Item)
export const saveFeed = (f: Item[]) => { const ok = f.map(i => i.kind === 'ask' && i.result === 'open' ? { ...i, result: 'refused' as const } : i); keep('corva-feed', JSON.stringify(ok.slice(-300))) }
export const uid = () => Math.random().toString(36).slice(2, 10)
export const hue = (a: Agent) => `oklch(0.7 0.13 ${a.hue})`

// Automations are saved requests an agent can run on demand, or on a timer while the app is open.
// They run in the current mode (dry-run or guide), so every step is still planned and checked.
export interface Automation { id: string; name: string; agent: string; prompt: string; every: 'manual' | 'hourly' | 'daily' | 'weekly'; last: number; on?: boolean }
export const EVERY_MS = { manual: 0, hourly: 3_600_000, daily: 86_400_000, weekly: 604_800_000 } as const
export const EVERY_LABEL = { manual: 'Whenever you like', hourly: 'Every hour', daily: 'Every day', weekly: 'Every week' } as const
export const loadAutos = (): Automation[] => read<Automation[]>('corva-autos', []).filter(a => a && typeof a.id === 'string').map(a => ({ ...a, agent: old(a.agent) }))
export const saveAutos = (a: Automation[]) => keep('corva-autos', JSON.stringify(a))
/** Automations that are on and whose time has come. A paused one never runs by itself. */
export const dueAutos = (all: Automation[], now: number) => all.filter(a => a.on !== false && EVERY_MS[a.every] > 0 && now - a.last >= EVERY_MS[a.every])
/** When a timed automation runs next (ms since 1970), or null when it is manual or paused. */
export const nextRun = (a: Automation): number | null => (a.on === false || EVERY_MS[a.every] === 0 ? null : a.last + EVERY_MS[a.every])
/** "in 5m", "in 2h", "in 3d", or "due" when the time has passed. */
export const until = (t: number, now = Date.now()) => { const s = Math.round((t - now) / 1000); if (s <= 0) return 'due'; return s < 3600 ? `in ${Math.max(1, Math.round(s / 60))}m` : s < 86400 ? `in ${Math.round(s / 3600)}h` : `in ${Math.round(s / 86400)}d` }

export const nameTaken = (all: Agent[], name: string, self = '') => all.some(a => a.id !== self && a.name.trim().toLowerCase() === name.trim().toLowerCase())
/** A copy a person can change: the same brief under a new name, never marked built in. */
export const copyAgent = (a: Agent, all: Agent[]): Agent => { let n = `${a.name} copy`, i = 2; while (nameTaken(all, n)) n = `${a.name} copy ${i++}`; return { id: uid(), name: n, role: a.role, brief: a.brief, hue: a.hue } }
export const BRIEF_MAX = 1200
/** Starting points for a new agent. */
export const STARTERS: { name: string; role: string; brief: string; hue: number }[] = [
  { name: 'Writer', role: 'Drafts and tidies text', hue: 205, brief: 'You are Writer. Help draft and tidy messages and documents. Show the text first and never send, post or publish anything.' },
  { name: 'Planner', role: 'Turns goals into steps', hue: 178, brief: 'You are Planner. Turn the request into a short numbered plan, then work through it one verified step at a time, asking before anything that cannot be undone.' },
  { name: 'Organiser', role: 'Sorts files, tabs and windows', hue: 148, brief: 'You are Organiser. Tidy files, tabs and windows. Move things, never delete them, and tell me what you moved.' },
]
