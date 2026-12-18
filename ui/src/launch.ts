// Starting the brain from inside Corva. The Swift engine does the work (the Mac app's own launcher: installed Python,
// keys from the Keychain handed to the brain only, a free port); this file only describes what to start and remembers it.
import { keep, store } from './store'
import { native } from './brain'

export interface Plan { spec: string; accounts: string[]; env: string[]; label: string }
export type Choice = 'chatgpt' | 'openai' | 'other' | 'local'
export interface Other { id: string; label: string; account: string; keyUrl: string; spec: string; env?: string[] }

/** The providers behind "Another provider". Models are the Mac app's defaults. */
export const OTHERS: Other[] = [
  { id: 'openrouter', label: 'OpenRouter', account: 'OPENROUTER_API_KEY', keyUrl: 'openrouter.ai/keys', spec: 'openrouter:anthropic/claude-haiku-5.5' },
  { id: 'anthropic', label: 'Anthropic', account: 'ANTHROPIC_API_KEY', keyUrl: 'console.anthropic.com/settings/keys', spec: 'anthropic:claude-haiku-5-5' },
  { id: 'gemini', label: 'Gemini', account: 'GEMINI_API_KEY', keyUrl: 'aistudio.google.com/apikey', spec: 'gemini:gemini-3.1-flash-lite' },
  { id: 'grok', label: 'Grok', account: 'OPENAI_COMPATIBLE_API_KEY', keyUrl: 'console.x.ai', spec: 'openai-compatible:grok-4', env: ['CORVA_OPENAI_COMPATIBLE_BASE_URL=https://api.x.ai/v1'] },
  { id: 'deepseek', label: 'DeepSeek', account: 'DEEPSEEK_API_KEY', keyUrl: 'platform.deepseek.com/api_keys', spec: 'deepseek:deepseek-flash' },
]

export const planFor = (choice: Choice, other: string): Plan => {
  if (choice === 'chatgpt') return { spec: 'chatgpt:default', accounts: [], env: [], label: 'ChatGPT plan' }
  if (choice === 'local') return { spec: 'ollama:qwen3-vl:4b-instruct', accounts: [], env: [], label: 'Local (Ollama)' }
  if (choice === 'openai') return { spec: 'openai:gpt-6-luna', accounts: ['OPENAI_API_KEY'], env: [], label: 'OpenAI' }
  const o = OTHERS.find(x => x.id === other) ?? OTHERS[0]
  return { spec: o.spec, accounts: [o.account], env: o.env ?? [], label: o.label }
}

const call = async <T,>(cmd: string, args?: Record<string, unknown>) => (await import('@tauri-apps/api/core')).invoke<T>(cmd, args)
export const saveKey = (account: string, value: string) => native ? call<string>('key_save', { account, value }) : Promise.resolve('failed')
export const hasKey = (account: string) => native ? call<boolean>('key_has', { account }).catch(() => false) : Promise.resolve(false)

export interface Outcome { state: 'started' | 'already-running' | 'failed'; port?: number; message?: string }
export const launchBrain = (url: string, p: Plan) => call<Outcome>('brain_launch', { url, spec: p.spec, accounts: p.accounts, env: p.env, language: store('corva-lang', '') })

export const savedPlan = (): Plan | null => { try { const p = JSON.parse(store('corva-plan', '')) as Plan; return p && p.spec ? p : null } catch { return null } }
export const rememberPlan = (p: Plan) => keep('corva-plan', JSON.stringify(p))
