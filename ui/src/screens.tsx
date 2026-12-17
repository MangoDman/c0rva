// The rest of the app's screens, matching the Corva Mac app: Settings panes (Voice, Models, Safety, Shortcuts,
// Privacy, About), History, and the first-run welcome.
import { useEffect, useState, type ReactNode } from 'react'
import { Badge, Button, Field, Icon, Switch } from './kit'
import { Mark } from './art'
import { keep, store } from './store'
import { BUILTIN } from './agents'

/** Older stored tasks carry the agent's brief in front of what you asked; show only what you asked. */
const plain = (t: string) => { let x = t.replace(/^You are Tofu,[^.]*\.[^.]*\.\s*/, ''); for (const a of BUILTIN) if (x.startsWith(a.brief)) x = x.slice(a.brief.length).trim(); return x.replace(/^You are \w+[^.]*\.(\s[A-Z][^.]*\.){0,3}\s*/, m => m.length > 200 ? '' : m) || t }
import { native, type Item, type State } from './brain'

const run = <T,>(cmd: string): Promise<T> => import('@tauri-apps/api/core').then(c => c.invoke<T>(cmd))
const LOCAL = /^(fake|ollama|lmstudio|lm-studio|vllm|local)/i
export const keepsLocal = (provider: string) => LOCAL.test(provider.trim())

export function Pane({ children }: { children: ReactNode }) { return <div className="pane">{children}</div> }

export function VoicePane({ engine, speak, setSpeak }: { engine: boolean; speak: boolean; setSpeak: (v: boolean) => void }) {
  return <Pane>
    <div className="row2"><div><b>Talk to Corva</b><small>{engine ? 'Press the microphone in the message box or the ask bar, speak, and press it again. Your voice goes to the speech model the brain uses.' : 'Needs the computer engine, which comes with the Corva app.'}</small></div><Badge tone={engine ? 'good' : 'warn'}>{engine ? 'Ready' : 'Unavailable'}</Badge></div>
    <div className="row2"><div><b>Speak replies</b><small>Read Corva's answers aloud with the Mac voice. Starting to talk silences it.</small></div><Switch label="Speak replies" checked={speak} disabled={!engine} onChange={setSpeak} /></div>
    <Field label="Speech to text" hint="The brain turns your voice into words. Pick a model that stays on this computer, or a hosted one."><code className="cmd-line">corva serve --stt parakeet:v3</code><small className="muted">A hosted speech model needs OPENAI_API_KEY in the brain's environment. Without either, talking fails with a plain message.</small></Field>
    <Field label="Microphone access"><span className="muted">macOS asks the first time. To change it later: System Settings, Privacy and Security, Microphone.</span></Field>
  </Pane>
}

const VENDORS: [string, string][] = [['openai', 'OpenAI'], ['anthropic', 'Anthropic'], ['gemini', 'Gemini'], ['openrouter', 'OpenRouter'], ['ollama', 'Ollama (on this computer)'], ['lmstudio', 'LM Studio (on this computer)'], ['vllm', 'vLLM (on this computer)']]
export function ModelsPane({ s }: { s: State }) {
  return <Pane>
    <div className="row2"><div><b>Connected model</b><small>{s.link === 'ready' ? `${s.provider || 'Unknown'}${keepsLocal(s.provider) ? ' · runs on this computer' : ' · hosted'}` : 'Not connected'}</small></div><Badge tone={s.link === 'ready' ? 'good' : 'warn'}>{s.link === 'ready' ? 'Connected' : 'Offline'}</Badge></div>
    <Field label="Choose a model" hint="Corva works with the model you pick. Start the brain with it, then reconnect.">
      <ul className="vendors">{VENDORS.map(([v, n]) => <li key={v}><span>{n}</span><code>corva serve --provider {v}:MODEL</code></li>)}</ul></Field>
    <p className="muted">Keys stay in your environment (for example OPENAI_API_KEY). Corva never writes them into this app.</p>
  </Pane>
}

export function SafetyPane() {
  const [ask, setAsk] = useState(() => store('corva-confirm', 'on') !== 'off'); const [drive, setDrive] = useState(() => store('corva-drive', 'off') === 'on')
  return <Pane>
    <Field label="Modes" hint="Practice is the default.">
      <ul className="facts"><li><b>Practice</b> Plans every step and checks it, posts nothing. Safe to try anything.</li><li><b>Show me</b> Explains each step and points at things. Never acts.</li><li><b>Background</b> Acts only inside the app it is working in, with your pointer left alone. Needs the Corva computer engine.</li><li><b>Drive</b> Moves your real pointer and keyboard. Off until you allow it below; Esc twice stops it.</li></ul></Field>
    <div className="row2"><div><b>Ask before sending, deleting, paying or entering a password</b><small>Off: Corva asks only before quitting an app or closing a window or tab.</small></div><Switch label="Ask first" checked={ask} onChange={v => { setAsk(v); keep('corva-confirm', v ? 'on' : 'off') }} /></div>
    <div className="row2"><div><b>Allow Drive mode</b><small>Drive uses your real mouse and keyboard. Takes effect on your next chat.</small></div><Switch label="Allow Drive mode" checked={drive} onChange={v => { setDrive(v); keep('corva-drive', v ? 'on' : 'off') }} /></div>
    <Field label="Stop everything"><span>Press <kbd className="k-kbd">⌘</kbd><kbd className="k-kbd">.</kbd> here, or Esc twice anywhere.</span></Field>
  </Pane>
}

export const SHORTCUTS: [string, string][] = [['⌥ Space', 'Show or hide the ask bar'], ['⌘ K', 'Search and commands'], ['⌘ N', 'New chat'], ['⌘ J', 'Show or hide the Computer view'], ['⌘ .', 'Stop everything'], ['/', 'Search'], ['?', 'Keyboard shortcuts'], ['Esc', 'Close the ask bar or a dialog']]
export function ShortcutsPane() { return <Pane><ul className="keys2">{SHORTCUTS.map(([k, d]) => <li key={k}><kbd className="k-kbd">{k}</kbd><span>{d}</span></li>)}</ul></Pane> }

export function PrivacyPane({ s, engine }: { s: State; engine: boolean }) {
  const local = s.link === 'ready' && keepsLocal(s.provider); const [report, setReport] = useState(''); const [busy, setBusy] = useState(false)
  const check = async () => { setBusy(true); try { setReport(await run<string>('engine_doctor')) } catch (e) { setReport(String(e)) } finally { setBusy(false) } }
  return <Pane>
    <Field label="What leaves your computer" hint={local ? 'The connected model runs here, so nothing below leaves this computer.' : 'Only what the model you picked needs.'}>
      <ul className="facts"><li><b>Screen</b> Fresh frames of your screen go to the model, only when something changes{local ? ', and stay on this computer' : ''}.</li><li><b>Your request</b> The words you type or say.</li><li><b>Your voice</b> Goes to the speech model the brain uses: on this computer, or a hosted one if you chose that.</li><li><b>Nothing else.</b> No account, no tracking, no copy of your chats outside this computer.</li></ul></Field>
    <Field label="Permissions" hint="Corva asks macOS before it can see the screen, use the keyboard and mouse, or hear you.">
      {native && engine ? <><Button onClick={() => void check()} disabled={busy}>{busy ? 'Checking…' : 'Check permissions'}</Button>{report && <pre className="report">{report}</pre>}</> : <span className="muted">Available in the Corva app with the computer engine.</span>}</Field>
    <Field label="Your data"><Button variant="danger" onClick={() => { for (const k of ['corva-feed', 'corva-threads', 'corva-rate']) keep(k, ''); location.reload() }}>Clear chats on this computer</Button></Field>
  </Pane>
}

export function AboutPane() {
  return <Pane>
    <div className="row2"><div><b>Corva</b><small>A voice and screen assistant for your computer. Open source, MIT license.</small></div><Badge>0.1</Badge></div>
    <p className="muted">Corva is open source under the MIT license. Notices for the code it builds on are kept in the NOTICE file.</p>
  </Pane>
}

/* ---------------- History ---------------- */
const TONE: Record<string, 'good' | 'bad' | 'warn' | 'neutral'> = { done: 'good', error: 'bad', active: 'warn', queued: 'warn' }
export function HistoryPage({ feed, open }: { feed: Item[]; open: (thread: string) => void }) {
  const tasks = feed.filter((i): i is Extract<Item, { kind: 'task' }> => i.kind === 'task').reverse()
  const asks = feed.filter(i => i.kind === 'ask').length
  return <div className="history"><header className="page"><div><h2>History</h2><p>What Corva has done, newest first.</p></div></header>
    {tasks.length === 0 ? <div className="k-empty"><Icon name="clock" size={30} /><b>Nothing yet</b><p>Tasks you give Corva show up here, with how they ended.</p></div> :
      <><p className="muted">{tasks.length} task{tasks.length === 1 ? '' : 's'} · {asks ? `${asks} approval${asks === 1 ? '' : 's'} asked` : 'no approvals needed'}</p>
        <ul className="hist">{tasks.map(t => <li key={t.id}><button type="button" onClick={() => open(t.thread)}><span className="t">{plain(t.title)}</span><Badge tone={TONE[t.state] ?? 'neutral'}>{t.state}</Badge><small>{new Date(t.at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</small></button></li>)}</ul></>}</div>
}

/* ---------------- Welcome ---------------- */
export const welcomed = () => store('corva-welcomed', '') === '1'
export function Welcome({ close, engine, openSettings }: { close: () => void; engine: boolean; openSettings: () => void }) {
  const [n, setN] = useState(-1); const [report, setReport] = useState(''); const [prov, setProv] = useState('demo'); const [speak, setSpeak] = useState(() => store('corva-speak', 'off') === 'on'); const [copied, setCopied] = useState(false)
  const done = (practice = false) => { keep('corva-welcomed', '1'); close(); if (practice) setTimeout(() => dispatchEvent(new CustomEvent('corva-prefill', { detail: 'Open Notes and write down my to-do list' })), 80) }
  useEffect(() => { if (n === 2 && native && engine) void run<string>('engine_doctor').then(setReport, e => setReport(String(e))) }, [n, engine])
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') done() }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) })   // eslint-disable-line react-hooks/exhaustive-deps
  const PROV: [string, string, string][] = [['demo', 'Demo', 'corva serve --provider fake:demo'], ['local', 'Local', 'corva serve --provider ollama:MODEL'], ['openai', 'OpenAI', 'corva serve --provider openai:MODEL'], ['anthropic', 'Anthropic', 'corva serve --provider anthropic:MODEL'], ['gemini', 'Gemini', 'corva serve --provider gemini:MODEL'], ['openrouter', 'OpenRouter', 'corva serve --provider openrouter:MODEL']]
  const cmd = PROV.find(p => p[0] === prov)?.[2] ?? ''
  const T: [string, string][] = [['Pick your agent', 'It plans every step. Choose a model, then start the brain with its command.'], ['What is sent, and to whom', 'Nothing leaves your computer until you agree.'], ['Let Corva see, hear and act', 'Each permission opens the right page in System Settings when macOS asks.'], ['Talk to it', 'Hold the talk shortcut and speak. Answers appear written on screen.'], ['Try it safely', 'Optional. A practice request; nothing on your computer is touched.'], ['You are all set', 'Change anything later in Settings.']]
  const body = [
    <><div className="provs">{PROV.map(([k, l]) => <button key={k} type="button" className={prov === k ? 'on' : ''} onClick={() => setProv(k)}>{l}</button>)}</div>
      <div className="cmdrow"><code>{cmd}</code><Button onClick={() => { void navigator.clipboard?.writeText(cmd); setCopied(true); setTimeout(() => setCopied(false), 1400) }}>{copied ? 'Copied' : 'Copy'}</Button></div>
      <p className="muted">Keys stay in your environment (for example OPENAI_API_KEY). Corva never writes them into this app.</p></>,
    <ul className="facts"><li><b>Your screen</b> Fresh frames go to the model you picked, only when something changes.</li><li><b>Your request</b> The words you type or say.</li><li><b>Your voice</b> Goes to the speech model the brain uses, on this computer or a hosted one.</li><li><b>Nothing else.</b> No account, no tracking, no copy of your chats outside this computer.</li></ul>,
    engine ? <pre className="report">{report || 'Checking…'}</pre> : <p className="muted">The computer engine is not part of this copy, so Corva can chat and plan but not act. Permissions appear here once it is.</p>,
    <><p className="keys"><span>Hold</span><kbd className="k-kbd">⌃</kbd><kbd className="k-kbd">Space</kbd><span>to talk, in any app.</span></p><div className="row2"><div><b>Also speak replies</b><small>Off by default. Reads answers aloud with the Mac voice.</small></div><Switch label="Speak replies" checked={speak} onChange={v => { setSpeak(v); keep('corva-speak', v ? 'on' : 'off') }} /></div>
      <p className="muted">Press <kbd className="k-kbd">⌥</kbd><kbd className="k-kbd">Space</kbd> for the ask bar. Speech needs a model: <code>corva serve --stt parakeet:v3</code>.</p></>,
    <><p>Corva starts in Practice mode: it plans and checks every step and posts nothing.</p><Button variant="primary" onClick={() => done(true)}>Try “Open Notes and write down my to-do list”</Button></>,
    <p>Press <kbd className="k-kbd">⌘</kbd><kbd className="k-kbd">K</kbd> to search, <kbd className="k-kbd">⌘</kbd><kbd className="k-kbd">N</kbd> for a new chat, and Esc twice to stop everything.</p>,
  ]
  if (n < 0) return <div className="onb hero" role="dialog" aria-label="Welcome to Corva"><div className="orbit" aria-hidden><i /><i /><i /><Mark size={88} /></div><h1>Corva</h1><p>Say what you want done.<br />Corva sees your screen and does it.</p><Button variant="primary" className="go" onClick={() => setN(0)}>Get started</Button><small>Six short steps. Change anything later in Settings.</small><button type="button" className="skip" onClick={() => done()}>Skip</button></div>
  return <div className="onb" role="dialog" aria-label="Set up Corva"><div className="art" aria-hidden><div className="orbit small"><i /><i /><Mark size={54} /></div></div>
    <div className="sheet" key={n}><div className="steps"><span aria-hidden>{T.map((_, i) => <i key={i} className={i <= n ? 'on' : ''} />)}</span><small>Step {n + 1} of 6</small></div><h2>{T[n][0]}</h2><p className="sub">{T[n][1]}</p>{body[n]}
      <footer>{n > 0 && <Button onClick={() => setN(n - 1)}>Back</Button>}<span className="grow" />{n === 5 && <Button onClick={() => { done(); openSettings() }}>Settings</Button>}<Button variant="primary" onClick={() => n < 5 ? setN(n + 1) : done()}>{n < 5 ? 'Continue' : 'Start'}</Button></footer></div></div>
}
