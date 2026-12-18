// The rest of the app's screens, matching the Corva Mac app: Settings panes (Voice, Models, Safety, Shortcuts,
// Privacy, About), History, and the first-run welcome.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Badge, Button, Field, Icon, Segmented, Switch, toast } from './kit'
import { Mark } from './art'
import { keep, store } from './store'
import { BUILTIN } from './agents'
import { OTHERS, hasKey, planFor, saveKey, type Choice, type Plan } from './launch'

/** Older stored tasks carry the agent's brief in front of what you asked; show only what you asked. */
const plain = (t: string) => { let x = t.replace(/^You are Tofu,[^.]*\.[^.]*\.\s*/, ''); for (const a of BUILTIN) if (x.startsWith(a.brief)) x = x.slice(a.brief.length).trim(); return x.replace(/^You are \w+[^.]*\.(\s[A-Z][^.]*\.){0,3}\s*/, m => m.length > 200 ? '' : m) || t }
import { native, type Item, type State } from './brain'

const run = <T,>(cmd: string, args?: Record<string, unknown>): Promise<T> => import('@tauri-apps/api/core').then(c => c.invoke<T>(cmd, args))
const LOCAL = /^(fake|ollama|lmstudio|lm-studio|vllm|local)/i
export const keepsLocal = (provider: string) => LOCAL.test(provider.trim())

export function Pane({ children }: { children: ReactNode }) { return <div className="pane">{children}</div> }

/** One saved key: its state, and a field to paste a new one. The value goes to the Keychain through the engine, never into a file. */
export function KeyRow({ label, account, url, note }: { label: string; account: string; url: string; note?: string }) {
  const [have, setHave] = useState(false); const [val, setVal] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  useEffect(() => { void hasKey(account).then(setHave) }, [account])
  const save = () => { if (!val.trim() || busy) return; setBusy(true); setErr(''); void saveKey(account, val.trim()).then(r => { if (r === 'saved') { setHave(true); setVal('') } else setErr('The key could not be saved in your Keychain.') }).finally(() => setBusy(false)) }
  return <div className="keyline"><div className="kl"><b>{label}</b><small>{note ?? url}</small></div>
    {have ? <span className="kr"><span className="saved"><Icon name="check" size={14} />Saved</span><button type="button" className="lnk" onClick={() => setHave(false)}>Replace</button></span>
      : <span className="kr"><input type="password" autoComplete="off" spellCheck={false} aria-label={`${label} key`} placeholder="Paste key" value={val} onChange={e => setVal(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') save() }} /><Button onClick={save} loading={busy} disabled={!val.trim()}>Save</Button></span>}
    {err && <small className="bad">{err}</small>}</div>
}

const LANGS: [string, string][] = [['', 'Detect automatically'], ['en', 'English'], ['es', 'Spanish'], ['fr', 'French'], ['de', 'German'], ['pt', 'Portuguese (Brazil)'], ['ar', 'Arabic'], ['hi', 'Hindi'], ['zh', 'Chinese'], ['ja', 'Japanese'], ['ko', 'Korean'], ['ru', 'Russian']]
export function VoicePane({ engine, speak, setSpeak, launch, reconnect }: { engine: boolean; speak: boolean; setSpeak: (v: boolean) => void; launch?: (p: Plan) => Promise<{ ok: boolean; message?: string }>; reconnect?: () => void }) {
  const [lang, setLang] = useState(() => store('corva-lang', '')); const [busy, setBusy] = useState(false)
  const change = (code: string) => { setLang(code); keep('corva-lang', code); const raw = store('corva-plan', ''); if (!launch || !raw) return; try { const p = JSON.parse(raw) as Plan; setBusy(true); void launch(p).then(r => { if (r.ok) reconnect?.() }).finally(() => setBusy(false)) } catch { /* no saved brain */ } }
  return <Pane>
    <div className="row2"><div><b>Dictate</b><small>{engine ? 'Press the microphone in the message box, speak, and press it again. Your words are typed into the box for you to read and send. They are turned into text on this Mac and nothing is sent.' : 'Needs the computer engine, which this build does not have.'}</small></div></div>
    <div className="row2"><div><b>Voice mode</b><small>{engine ? 'Press the waveform button for a live conversation: talk, and Corva answers out loud while it works. It uses a live model, so it needs a Gemini or OpenAI key below.' : 'Needs the computer engine.'}</small></div></div>
    <div className="row2"><div><b>Hold to talk</b><small>Hold Control+Space in any app and say what you want done. Let go and Corva starts. Your voice goes to the speech model the brain uses.</small></div></div>
    <div className="row2"><div><b>Speak replies</b><small>Read Corva's answers aloud with the Mac voice. Starting to talk silences it.</small></div><Switch label="Speak replies" checked={speak} disabled={!engine} onChange={setSpeak} /></div>
    {engine && <section className="keysec"><div className="kh"><b>Voice mode keys</b><small>Saved in your Keychain. Gemini is used first, then OpenAI.</small></div><KeyRow label="Gemini" account="GEMINI_API_KEY" url="aistudio.google.com/apikey" /><KeyRow label="OpenAI" account="OPENAI_API_KEY" url="platform.openai.com/api-keys" /></section>}
    {engine && <div className="row2"><div><b>Language</b><small>The language you speak. It goes to speech to text and tells the model how to read your request. Changing it restarts Corva's brain.</small></div><select className="k-input" aria-label="Language" value={lang} disabled={busy} onChange={e => change(e.target.value)}>{LANGS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></div>}
    <Field label="Speech to text" hint="The brain turns your voice into words. Pick a model that stays on this computer, or a hosted one."><code className="cmd-line">corva serve --stt parakeet:v3</code><small className="muted">A hosted speech model needs its key. A model on this Mac keeps your voice here.</small></Field>
    <Field label="Microphone and speech access"><span className="muted">macOS asks the first time. To change it later: System Settings, Privacy and Security, Microphone and Speech Recognition.</span></Field>
  </Pane>
}

const VENDORS: [string, string][] = [['openai', 'OpenAI'], ['anthropic', 'Anthropic'], ['gemini', 'Gemini'], ['openrouter', 'OpenRouter'], ['ollama', 'Ollama (on this computer)'], ['lmstudio', 'LM Studio (on this computer)'], ['vllm', 'vLLM (on this computer)']]
const BRAINS: [string, string, Choice, string][] = [
  ['chatgpt', 'ChatGPT plan', 'chatgpt', ''], ['openai', 'OpenAI', 'openai', ''],
  ...OTHERS.map(o => [o.id, o.label, 'other' as Choice, o.id] as [string, string, Choice, string]), ['local', 'Fully local (Ollama)', 'local', '']]
export function ModelsPane({ s, launch, reconnect }: { s: State; launch?: (p: Plan) => Promise<{ ok: boolean; message?: string }>; reconnect?: () => void }) {
  const [pick, setPick] = useState(() => { try { const p = JSON.parse(store('corva-plan', '{}')) as Plan; return BRAINS.find(b => planFor(b[2], b[3]).spec === p.spec)?.[0] ?? 'openai' } catch { return 'openai' } })
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('')
  const b = BRAINS.find(x => x[0] === pick) ?? BRAINS[1]; const plan = planFor(b[2], b[3])
  const can = native && !!launch
  const apply = async () => { if (!launch) return; setBusy(true); setMsg(''); const r = await launch(plan); setBusy(false); if (r.ok) { reconnect?.(); setMsg(`Now using ${plan.label}.`) } else setMsg(r.message ?? 'The brain did not start.') }
  return <Pane>
    <div className="row2"><div><b>Connected model</b><small>{s.link === 'ready' ? `${s.provider || 'Unknown'}${keepsLocal(s.provider) ? ' · runs on this computer' : ' · hosted'}` : 'Not connected'}</small></div><Badge tone={s.link === 'ready' ? 'good' : 'bad'}>{s.link === 'ready' ? 'Connected' : 'Offline'}</Badge></div>
    {can ? <Field label="Brain" hint="Corva starts its own brain with the model you pick. Add the key below first, if it needs one.">
      <div className="brainpick"><select className="k-input" aria-label="Brain" value={pick} onChange={e => { setPick(e.target.value); setMsg('') }}>{BRAINS.map(x => <option key={x[0]} value={x[0]}>{x[1]}</option>)}</select><Button variant="primary" loading={busy} onClick={apply}>Use this brain</Button></div>
      {msg && <small className="muted" role="status">{msg}</small>}</Field>
      : <Field label="Choose a model" hint="Corva works with the model you pick. Start the brain with it, then reconnect."><ul className="vendors">{VENDORS.map(([v, n]) => <li key={v}><span>{n}</span><code>corva serve --provider {v}:MODEL</code></li>)}</ul></Field>}
    {can && <section className="keysec"><div className="kh"><b>API keys</b><small>Saved in your Mac's Keychain and given only to the brain Corva starts.</small></div><KeyRow label="OpenAI" account="OPENAI_API_KEY" url="platform.openai.com/api-keys" note="Also used for speech and the safety check" />
      {OTHERS.map(o => <KeyRow key={o.id} label={o.label} account={o.account} url={o.keyUrl} note={o.id === 'gemini' ? `${o.keyUrl}. Also used for voice mode` : undefined} />)}</section>}
    {!can && <p className="muted">Keys stay in your environment (for example OPENAI_API_KEY). Corva never writes them into this app.</p>}
    <p className="muted">Anthropic does not allow other apps to use a Claude subscription, so Claude runs with an Anthropic API key.</p>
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
  useEffect(() => { if (native && engine) void check() }, [engine])   // eslint-disable-line react-hooks/exhaustive-deps
  const check = async () => { setBusy(true); try { setReport(await run<string>('engine_doctor')) } catch (e) { setReport(String(e)) } finally { setBusy(false) } }
  return <Pane>
    <Field label="What leaves your computer" hint={local ? 'The connected model runs here, so nothing below leaves this computer.' : 'Only what the model you picked needs.'}>
      <ul className="facts"><li><b>Screen</b> Fresh frames of your screen go to the model, only when something changes{local ? ', and stay on this computer' : ''}.</li><li><b>Your request</b> The words you type or say.</li><li><b>Your voice</b> Goes to the speech model the brain uses: on this computer, or a hosted one if you chose that.</li><li><b>Nothing else.</b> No account, no tracking, no copy of your chats outside this computer.</li></ul></Field>
    <Field label="Permissions" hint="Corva asks macOS before it can see the screen, use the keyboard and mouse, or hear you.">
      {native && engine ? <>{(() => { const has = (k: string) => report.split('\n').some(l => l.startsWith('ok') && l.includes(k)); return <div className="perms">{([['screen', 'Screen Recording', 'Screen Recording'], ['accessibility', 'Accessibility', 'Accessibility'], ['input', 'Input Monitoring', 'Listen to input'], ['mic', 'Microphone', 'Microphone']] as const).map(([k, t, m]) => <div key={k} className="perm perm2"><b>{t}</b><span className={`pill ${has(m) ? 'good' : ''}`}>{has(m) ? 'Allowed' : report ? 'Not yet' : '—'}</span><Button onClick={() => void run('request_permission', { pane: k })}>Open</Button></div>)}</div> })()}<Button onClick={() => void check()} disabled={busy}>{busy ? 'Checking…' : 'Check again'}</Button></> : <span className="muted">Available in the Corva app with the computer engine.</span>}</Field>
    <Field label="Your data"><Button variant="danger" onClick={() => { for (const k of ['corva-feed', 'corva-threads', 'corva-rate']) keep(k, ''); location.reload() }}>Clear chats on this computer</Button></Field>
  </Pane>
}

/** Open Corva at login (a per-user launch agent). */
export function LoginRow() {
  const [on, setOn] = useState(false)
  useEffect(() => { if (native) void run<boolean>('login_item', { enable: null }).then(setOn, () => {}) }, [])
  const set = (v: boolean) => { void run<boolean>('login_item', { enable: v }).then(setOn, e => { toast(String(e)) }) }
  return <div className="row2"><div><b>Open Corva at login</b><small>Starts Corva in the menu bar when you log in to this Mac, so the ask bar is always there.</small></div><Switch label="Open Corva at login" checked={on} onChange={set} /></div>
}

export function AboutPane({ s }: { s: State }) {
  const [ver, setVer] = useState('0.1.0'); const [note, setNote] = useState(''); const [busy, setBusy] = useState(''); const [copied, setCopied] = useState('')
  useEffect(() => { if (native) void run<string>('app_version').then(setVer, () => {}) }, [])
  const check = () => { setBusy('check'); setNote(''); void run<string>('latest_release').then(t => setNote(!t ? 'You have the newest version. Nothing newer is published.' : t.replace(/^v/, '') === ver ? 'You have the newest version.' : `Version ${t.replace(/^v/, '')} is out. Get it from the releases page on GitHub; nothing downloads by itself.`), e => setNote(String(e))).finally(() => setBusy('')) }
  const report = () => { setBusy('report'); setCopied(''); void run<string>('engine_report', { provider: s.provider.split(':')[0] || 'OpenRouter', model: s.provider.split(':').slice(1).join(':'), mode: s.mode, brain: `${s.link} at ${store('corva-brain', '')}` }).then(t => navigator.clipboard.writeText(t).then(() => setCopied('Copied. It holds no keys, no request text and no screen content.'), () => setCopied('Could not copy.')), e => setCopied(String(e))).finally(() => setBusy('')) }
  return <Pane>
    <div className="row2"><div><b>Corva</b><small>A voice and screen assistant for your computer. Open source, MIT license.</small></div><Badge>{ver}</Badge></div>
    {native && <div className="row2"><div><b>Updates</b><small>{note || 'Asks GitHub whether a newer release exists. It only tells you; nothing downloads.'}</small></div><Button onClick={check} loading={busy === 'check'}>Check for updates</Button></div>}
    {native && <div className="row2"><div><b>Something not working?</b><small>{copied || 'Copy a report to share: versions, permissions and the brain log, with keys and personal paths removed.'}</small></div><Button onClick={report} loading={busy === 'report'}>Copy a report</Button></div>}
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
type Acct = 'signed-in' | 'signed-out' | 'api-key-only' | 'unknown' | 'missing'
const DEST: Record<string, string> = { openrouter: 'OpenRouter', anthropic: 'Anthropic', gemini: 'Google', grok: 'xAI', deepseek: 'DeepSeek' }
const run2 = <T,>(cmd: string, args?: Record<string, unknown>) => import('@tauri-apps/api/core').then(c => c.invoke<T>(cmd, args))

const STEPS = ['Brain', 'Permissions', 'Voice', 'First task'] as const
const PROMPTS = ['Open Notes and write down my to-do list', 'Find my newest email and tell me what it says', 'Check this document for mistakes before I send it']

export function Welcome({ close, engine, launch, link = '', provider = '', setMode, useDemo }: { close: () => void; engine: boolean; launch?: (p: Plan) => Promise<{ ok: boolean; message?: string }>; link?: string; provider?: string; openSettings?: () => void; setMode: (m: 'dry-run' | 'guide' | 'background') => void; useDemo: () => void }) {
  const [n, setN] = useState(-1); const [choice, setChoice] = useState<Choice>('openai'); const [other, setOther] = useState('openrouter'); const [acct, setAcct] = useState<{ codex: Acct; claude: Acct } | null>(null); const [look, setLook] = useState(false)
  const [doctor, setDoctor] = useState(''); const [speak, setSpeak] = useState(() => store('corva-speak', 'off') === 'on'); const [mode, setM] = useState<'dry-run' | 'guide' | 'background'>('dry-run'); const [stt, setStt] = useState<'mac' | 'cloud'>('cloud'); const [copied, setCopied] = useState(false)
  const done = (prompt = '') => { keep('corva-welcomed', '1'); close(); if (prompt) setTimeout(() => dispatchEvent(new CustomEvent('corva-prefill', { detail: prompt })), 80) }
  const check = () => { if (!native) return; setLook(true); void run2<{ codex: Acct; claude: Acct }>('agent_accounts').then(setAcct, () => setAcct({ codex: 'unknown', claude: 'unknown' })).finally(() => setLook(false)) }
  useEffect(() => { if (n === 0) check() }, [n])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (n !== 1 || !native || !engine) return; let on = true; const poll = () => void run2<string>('engine_doctor').then(t => on && setDoctor(t), () => {}); poll(); const i = setInterval(poll, 2000); return () => { on = false; clearInterval(i) } }, [n, engine])
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') done() }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) })   // eslint-disable-line react-hooks/exhaustive-deps
  const o = OTHERS.find(x => x.id === other)!; const plan = planFor(choice, other); const account = plan.accounts[0] ?? ''
  const [key, setKey] = useState(''); const [keyBusy, setKeyBusy] = useState(false); const [haveKey, setHaveKey] = useState(false); const [starting, setStarting] = useState(false); const [err, setErr] = useState('')
  useEffect(() => { setHaveKey(false); setKey(''); setErr(''); if (account) void hasKey(account).then(setHaveKey) }, [account])
  const doSave = () => { if (!key.trim() || keyBusy) return; setKeyBusy(true); setErr(''); void saveKey(account, key.trim()).then(r => { if (r === 'saved') { setHaveKey(true); setKey('') } else setErr('The key could not be saved in your Keychain.') }).finally(() => setKeyBusy(false)) }
  const keyLabel = choice === 'openai' ? 'OpenAI' : o.label
  const canStart = native && engine && !!launch
  const next = async () => { if (n === 0 && canStart) { setErr(''); if (account && !haveKey) { setErr(`Paste your ${keyLabel} key and save it first.`); return } setStarting(true); const r = await launch!(plan); setStarting(false); if (!r.ok) { setErr(r.message ?? 'The brain did not start.'); return } } setN(n + 1) }
  const dest = choice === 'chatgpt' || choice === 'openai' ? 'OpenAI' : choice === 'local' ? 'this computer only' : (DEST[other] ?? 'Google')
  const cmd = `${plan.env.length ? plan.env.join(' ') + ' ' : ''}corva serve --provider ${plan.spec}`
  const [waiting, setWaiting] = useState(false)
  const signIn = () => { if (waiting) return; void run2<string>('agent_login').then(r => { if (r !== 'started') { check(); return } setWaiting(true); let t = 0; const iv = setInterval(() => { check(); if (++t > 60) { clearInterval(iv); setWaiting(false) } }, 2000); const stop = setInterval(() => { if (acctRef.current === 'signed-in') { clearInterval(iv); clearInterval(stop); setWaiting(false) } }, 500) }, () => setWaiting(false)) }
  const acctRef = useRef(''); acctRef.current = acct?.codex ?? ''
  const copy = () => { void navigator.clipboard?.writeText(cmd); setCopied(true); setTimeout(() => setCopied(false), 1400) }
  const has = (k: string) => doctor.split('\n').some(l => l.startsWith('ok') && l.includes(k))
  const perms = [['accessibility', 'Accessibility', 'Press buttons and type for you. It stops the moment you touch the mouse.', has('Accessibility')], ['screen', 'Screen Recording', 'See your screen, so it knows where to click.', has('Screen Recording')], ['mic', 'Microphone', 'Hear you while you hold the talk keys.', has('Microphone')]] as const
  const allowed = perms.filter(p => p[3]).length
  const connected = link === 'ready' && !!provider && !/fake|demo/i.test(provider)
  const CHOICES: [Choice, string, string, string][] = [
    ['chatgpt', 'ChatGPT plan', 'Uses your ChatGPT subscription via the Codex CLI.', 'OpenAI'],
    ['openai', 'OpenAI API key', 'Your own key, kept in your environment.', 'OpenAI'],
    ['other', 'Another provider', 'OpenRouter, Anthropic or Gemini, with your key.', DEST[other] ?? 'Google'],
    ['local', 'Fully local', 'Ollama on this computer. No key, no cloud.', 'Stays here']]
  const MODES: ['dry-run' | 'guide' | 'background', string, string][] = [['dry-run', 'Practice', 'Plans every step and checks it. Posts nothing.'], ['guide', 'Show me', 'Explains and points. You do the clicking.'], ['background', 'Background', engine ? 'Works inside the app while your pointer stays put.' : 'Needs the computer engine.']]

  if (n < 0) return <div className="su intro" role="dialog" aria-label="Welcome to Corva" data-tauri-drag-region>
    <Mark size={72} /><h1>Meet Corva</h1>
    <p>Tell it what you want done. It looks at your screen, plans each step, and asks before anything that matters.</p>
    <ul><li>Practice mode never touches your computer.</li><li>Hold a key to talk, in any app.</li><li>Press Esc twice to stop it.</li></ul>
    <Button variant="primary" onClick={() => setN(0)}>Set up Corva</Button>
    <button type="button" className="lnk" onClick={() => done()}>Skip for now</button></div>

  const last = n === STEPS.length - 1
  return <div className="su" role="dialog" aria-label="Set up Corva">
    <header data-tauri-drag-region><span /><button type="button" className="lnk" onClick={() => done()}>Skip setup</button></header>
    <div className="scroll"><div className="page" key={n}>
      <div className="steps" role="group" aria-label="Progress">{STEPS.map((t, i) => <span key={t} className={i < n ? 'done' : i === n ? 'on' : ''} aria-current={i === n ? 'step' : undefined}><i />{t}</span>)}</div>
      {n === 0 && <><h2>Choose a brain</h2><p className="sub">Corva plans every step with a model. Pick where it runs.</p>
        <div className="rows" role="radiogroup" aria-label="Model">{CHOICES.map(([k, t, d, g]) => <button key={k} type="button" role="radio" aria-checked={choice === k} className={`row pick${choice === k ? ' on' : ''}`} onClick={() => setChoice(k)}><i className="radio" /><span className="tx"><b>{t}</b><small>{d}</small></span><span className="side">{g}</span></button>)}</div>
        {choice === 'other' && <div className="note"><Segmented label="Provider" value={other} options={OTHERS.map(x => ({ value: x.id, label: x.label }))} onChange={setOther} /></div>}
        {choice === 'chatgpt' && native && acct?.codex !== 'signed-in' && !look && <div className="signin"><Button variant="primary" onClick={signIn}>{waiting ? 'Waiting for sign-in…' : 'Sign in with ChatGPT'}</Button><small>{acct?.codex === 'missing' ? 'This needs the Codex CLI. Install it with npm i -g @openai/codex, then come back.' : 'Opens your browser. Your plan sets what you can use.'}</small></div>}
        {account && canStart && <div className="keybox"><label htmlFor="apikey">{keyLabel} API key</label>
          {haveKey ? <p className="saved"><Icon name="check" size={14} />Saved in your Mac's Keychain. <button type="button" className="lnk" onClick={() => setHaveKey(false)}>Replace</button></p>
            : <div className="keyrow"><input id="apikey" type="password" autoComplete="off" spellCheck={false} placeholder="Paste it here" value={key} onChange={e => setKey(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') doSave() }} /><Button onClick={doSave} loading={keyBusy} disabled={!key.trim()}>Save</Button></div>}
          <small>{choice === 'openai' ? 'Get one at platform.openai.com/api-keys.' : `Get one at ${o.keyUrl}.`} It goes straight into your Keychain, never into a file.</small></div>}
        <p className="fine">{choice === 'chatgpt' ? (native ? (look || !acct ? 'Looking for the Codex CLI…' : acct.codex === 'signed-in' ? 'Codex CLI found, signed in with ChatGPT.' : acct.codex === 'missing' ? 'Codex CLI not found. Install it, then run codex login.' : 'Sign in above, or run codex login in a terminal.') : 'Run codex login in a terminal, then start the brain with the command below.')
          : choice === 'local' ? 'Install Ollama and pull the model once. Corva never downloads it for you.'
          : choice === 'other' && other === 'anthropic' ? `${acct?.claude === 'signed-in' ? 'Claude Code is signed in here. ' : ''}Anthropic does not allow other apps to use a Claude subscription, so Corva uses an API key.`
          : !canStart ? `Keep the key in your environment as ${account}. Corva never stores it.` : ''}</p>
        <p className={`conn${connected ? ' ok' : err ? ' bad' : ''}`} role={err ? 'alert' : undefined}><i />{starting ? 'Starting the brain…' : err ? err : connected ? `Connected to ${provider}.` : canStart ? 'Not connected yet. Continue starts it.' : 'Not connected yet.'}{!connected && !starting && <> <button type="button" className="lnk" onClick={() => { useDemo(); done() }}>Use the demo model instead</button></>}</p>
        <details className="term"><summary>Prefer a terminal?</summary><div className="code"><code>{cmd}</code><Button onClick={copy}>{copied ? 'Copied' : 'Copy'}</Button></div></details>
        <p className="fine">Corva sends your screen, your voice and the text of the app you are using to {dest}, only while it is running. Your chats stay on this computer.</p></>}
      {n === 1 && <><h2>Let Corva see, hear and act</h2><p className="sub">Each button opens the right page in System Settings. You can skip this and turn them on later.</p>
        <div className="rows">{perms.map(([k, t, d, ok]) => <div key={k} className="row"><span className="tx"><b>{t}</b><small>{d}</small></span><span className="side">{ok ? <span className="allowed"><Icon name="check" size={14} />Allowed</span> : engine ? <Button onClick={() => void run2('request_permission', { pane: k })}>Open Settings</Button> : <span className="muted">Needs the engine</span>}</span></div>)}</div>
        <p className="fine">{engine ? `${allowed} of 3 allowed. macOS may ask you to quit and reopen Corva after you allow one.` : 'This copy has no computer engine, so Corva can chat and plan but cannot act yet. These switch on once it is added.'}</p></>}
      {n === 2 && <><h2>Talk to it</h2><p className="sub">Answers are always written on screen. Speaking them is up to you.</p>
        <h3>Shortcuts</h3>
        <div className="rows"><div className="row"><span className="tx"><b>Talk</b><small>Hold to speak, let go to send</small></span><span className="side"><kbd className="k-kbd">⌃ control</kbd><kbd className="k-kbd">space</kbd></span></div>
          <div className="row"><span className="tx"><b>Ask bar</b><small>Opens over any app</small></span><span className="side"><kbd className="k-kbd">⌥ option</kbd><kbd className="k-kbd">space</kbd></span></div>
          <div className="row"><span className="tx"><b>Stop everything</b><small>Press twice, any time</small></span><span className="side"><kbd className="k-kbd">esc</kbd><kbd className="k-kbd">esc</kbd></span></div></div>
        <h3>Voice</h3>
        <div className="rows"><div className="row"><span className="tx"><b>Speech to text</b><small>{stt === 'mac' ? 'A model on this Mac. Start the brain with --stt parakeet:v3.' : 'Your voice goes to the company you chose, with your request.'}</small></span><span className="side"><Segmented label="Speech to text" value={stt} options={[{ value: 'mac', label: 'This Mac' }, { value: 'cloud', label: 'Cloud' }]} onChange={setStt} /></span></div>
          <div className="row"><span className="tx"><b>Speak replies</b><small>Read answers out loud as well</small></span><span className="side"><Switch label="Speak replies" checked={speak} onChange={v => { setSpeak(v); keep('corva-speak', v ? 'on' : 'off') }} /></span></div></div></>}
      {n === 3 && <><h2>Start with Practice</h2><p className="sub">Practice plans every step and posts nothing, so you can try Corva safely. Change this any time in Settings.</p>
        <div className="rows" role="radiogroup" aria-label="Mode">{MODES.map(([k, t, d]) => <button key={k} type="button" role="radio" aria-checked={mode === k} className={`row pick${mode === k ? ' on' : ''}`} disabled={k === 'background' && !engine} onClick={() => { setM(k); setMode(k); keep('corva-mode', k) }}><i className="radio" /><span className="tx"><b>{t}</b><small>{d}</small></span></button>)}</div>
        <h3>Try one</h3>
        <div className="rows">{PROMPTS.map(p => <button key={p} type="button" className="row go" onClick={() => done(p)}><span className="tx"><b>{p}</b></span><span className="side"><Icon name="right" size={16} /></span></button>)}</div>
        <p className="fine">It asks first only before sending, deleting, buying or entering passwords.</p></>}
    </div></div>
    <footer><div>{n > 0 ? <Button variant="ghost" onClick={() => setN(n - 1)}>Back</Button> : <span />}
      <span className="end">{(n === 1 || n === 2) && <button type="button" className="lnk" onClick={() => setN(n + 1)}>Skip</button>}<Button variant="primary" onClick={() => last ? done() : void next()} loading={starting}>{last ? 'Finish' : 'Continue'}</Button></span></div></footer></div>
}

