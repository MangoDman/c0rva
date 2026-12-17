// Agents are named roles that share the one brain: each carries a short brief that is sent ahead
// of the request, so the same planner behaves differently. They live on this computer.
import { keep, store } from './store'
import type { Item } from './brain'

export interface Agent { id: string; name: string; role: string; brief: string; hue: number; builtin?: boolean }
export interface Thread { id: string; agent: string; title: string; at: number }

export const BUILTIN: Agent[] = [
  { id: 'corva', name: 'Corva', role: 'Everyday companion', hue: 205, builtin: true, brief: 'You are Corva, a friendly everyday assistant. Keep steps short, say what you are about to do, and ask before anything that sends, deletes or pays.' },
  { id: 'operator', name: 'Operator', role: 'Carries out multi-step app tasks', hue: 215, builtin: true, brief: 'You are Operator. Work through the task in small verified steps across apps. After each step check the screen before the next, and stop if something looks different than expected.' },
  { id: 'researcher', name: 'Researcher', role: 'Reads and summarises, never types', hue: 170, builtin: true, brief: 'You are Researcher. Only look, scroll and read. Never type into fields, click send, buy or change anything. Report what you found in plain words.' },
  { id: 'reviewer', name: 'Reviewer', role: 'Checks work before it goes out', hue: 60, builtin: true, brief: 'You are Reviewer. Read the open work carefully, list problems and suggestions, and change nothing yourself.' },
]

const read = <T,>(k: string, d: T): T => { try { const v = JSON.parse(store(k, '')) as T; return v ?? d } catch { return d } }
export const loadAgents = (): Agent[] => [...BUILTIN, ...read<Agent[]>('corva-agents', []).filter(a => a && typeof a.id === 'string' && typeof a.name === 'string')]
export const saveAgents = (all: Agent[]) => keep('corva-agents', JSON.stringify(all.filter(a => !a.builtin)))
const old = (id: string) => (id === 'tofu' ? 'corva' : id)
export const loadThreads = (): Thread[] => read<Thread[]>('corva-threads', []).map(t => ({ ...t, agent: old(t.agent) }))
export const saveThreads = (t: Thread[]) => keep('corva-threads', JSON.stringify(t.slice(0, 60)))
export const loadFeed = (): Item[] => read<Item[]>('corva-feed', []).map(i => ('agent' in i && typeof (i as { agent?: string }).agent === 'string' ? { ...i, agent: old((i as { agent: string }).agent) } : i) as Item)
export const saveFeed = (f: Item[]) => { const ok = f.map(i => i.kind === 'ask' && i.result === 'open' ? { ...i, result: 'refused' as const } : i); keep('corva-feed', JSON.stringify(ok.slice(-300))) }
export const uid = () => Math.random().toString(36).slice(2, 10)
export const hue = (a: Agent) => `oklch(0.7 0.13 ${a.hue})`

// Automations are saved requests an agent can run on demand, or on a timer while the app is open.
// They run in the current mode (dry-run or guide), so every step is still planned and checked.
export interface Automation { id: string; name: string; agent: string; prompt: string; every: 'manual' | 'hourly' | 'daily'; last: number }
export const EVERY_MS = { manual: 0, hourly: 3_600_000, daily: 86_400_000 } as const
export const loadAutos = (): Automation[] => read<Automation[]>('corva-autos', []).filter(a => a && typeof a.id === 'string').map(a => ({ ...a, agent: old(a.agent) }))
export const saveAutos = (a: Automation[]) => keep('corva-autos', JSON.stringify(a))
export const dueAutos = (all: Automation[], now: number) => all.filter(a => EVERY_MS[a.every] > 0 && now - a.last >= EVERY_MS[a.every])
