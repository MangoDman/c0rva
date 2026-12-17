// The rest of the app's screens, matching the Corva Mac app: Settings panes (Voice, Models, Safety, Shortcuts,
// Privacy, About), History, and the first-run welcome.
import { useEffect, useState, type ReactNode } from 'react'
import { Badge, Button, Field, Icon, Switch, type IconName } from './kit'
import { Mark } from './art'
import { keep, store } from './store'
import { BUILTIN } from './agents'

/** Older stored tasks carry the agent's brief in front of what you asked; show only what you asked. */
const plain = (t: string) => { let x = t.replace(/^You are Tofu,[^.]*\.[^.]*\.\s*/, ''); for (const a of BUILTIN) if (x.startsWith(a.brief)) x = x.slice(a.brief.length).trim(); return x.replace(/^You are \w+[^.]*\.(\s[A-Z][^.]*\.){0,3}\s*/, m => m.length > 200 ? '' : m) || t }
import { native, type Item, type State } from './brain'

const run = <T,>(cmd: string, args?: Record<string, unknown>): Promise<T> => import('@tauri-apps/api/core').then(c => c.invoke<T>(cmd, args))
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
  useEffect(() => { if (native && engine) void check() }, [engine])   // eslint-disable-line react-hooks/exhaustive-deps
  const check = async () => { setBusy(true); try { setReport(await run<string>('engine_doctor')) } catch (e) { setReport(String(e)) } finally { setBusy(false) } }
  return <Pane>
    <Field label="What leaves your computer" hint={local ? 'The connected model runs here, so nothing below leaves this computer.' : 'Only what the model you picked needs.'}>
      <ul className="facts"><li><b>Screen</b> Fresh frames of your screen go to the model, only when something changes{local ? ', and stay on this computer' : ''}.</li><li><b>Your request</b> The words you type or say.</li><li><b>Your voice</b> Goes to the speech model the brain uses: on this computer, or a hosted one if you chose that.</li><li><b>Nothing else.</b> No account, no tracking, no copy of your chats outside this computer.</li></ul></Field>
    <Field label="Permissions" hint="Corva asks macOS before it can see the screen, use the keyboard and mouse, or hear you.">
      {native && engine ? <>{(() => { const has = (k: string) => report.split('\n').some(l => l.startsWith('ok') && l.includes(k)); return <div className="perms">{([['screen', 'Screen Recording', 'Screen Recording'], ['accessibility', 'Accessibility', 'Accessibility'], ['input', 'Input Monitoring', 'Listen to input'], ['mic', 'Microphone', 'Microphone']] as const).map(([k, t, m]) => <div key={k} className="perm perm2"><b>{t}</b><span className={`pill ${has(m) ? 'good' : ''}`}>{has(m) ? 'Allowed' : report ? 'Not yet' : '—'}</span><Button onClick={() => void run('open_settings', { pane: k })}>Open</Button></div>)}</div> })()}<Button onClick={() => void check()} disabled={busy}>{busy ? 'Checking…' : 'Check again'}</Button></> : <span className="muted">Available in the Corva app with the computer engine.</span>}</Field>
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
type Acct = 'signed-in' | 'signed-out' | 'api-key-only' | 'unknown' | 'missing'
type Choice = 'chatgpt' | 'openai' | 'other' | 'local'
const OTHER: [string, string, string, string, string][] = [['openrouter', 'OpenRouter', 'OPENROUTER_API_KEY', 'openrouter.ai/keys', 'google/gemini-3.1-flash-lite'], ['anthropic', 'Anthropic', 'ANTHROPIC_API_KEY', 'console.anthropic.com/settings/keys', 'claude-haiku-5-5'], ['gemini', 'Gemini', 'GEMINI_API_KEY', 'aistudio.google.com/apikey', 'gemini-3.1-flash-lite']]
const run2 = <T,>(cmd: string, args?: Record<string, unknown>) => import('@tauri-apps/api/core').then(c => c.invoke<T>(cmd, args))

export function Welcome({ close, engine, openSettings, setMode, useDemo }: { close: () => void; engine: boolean; openSettings: () => void; setMode: (m: 'dry-run' | 'guide' | 'background') => void; useDemo: () => void }) {
  const [n, setN] = useState(-1); const [choice, setChoice] = useState<Choice>('openai'); const [other, setOther] = useState('openrouter'); const [acct, setAcct] = useState<{ codex: Acct; claude: Acct } | null>(null); const [look, setLook] = useState(false)
  const [doctor, setDoctor] = useState(''); const [speak, setSpeak] = useState(() => store('corva-speak', 'off') === 'on'); const [mode, setM] = useState<'dry-run' | 'guide' | 'background'>('dry-run'); const [stt, setStt] = useState<'mac' | 'cloud'>('cloud'); const [copied, setCopied] = useState('')
  const [demo, setDemo] = useState(0)
  const done = (practice = false) => { keep('corva-welcomed', '1'); close(); if (practice) setTimeout(() => dispatchEvent(new CustomEvent('corva-prefill', { detail: 'Open Notes and write down my to-do list' })), 80) }
  const check = () => { if (!native) return; setLook(true); void run2<{ codex: Acct; claude: Acct }>('agent_accounts').then(setAcct, () => setAcct({ codex: 'unknown', claude: 'unknown' })).finally(() => setLook(false)) }
  useEffect(() => { if (n === 0) check() }, [n])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (n !== 2 || !native || !engine) return; let on = true; const poll = () => void run2<string>('engine_doctor').then(t => on && setDoctor(t), () => {}); poll(); const i = setInterval(poll, 3000); return () => { on = false; clearInterval(i) } }, [n, engine])
  useEffect(() => { if (n !== 5) return; setDemo(0); const t = [setTimeout(() => setDemo(1), 900), setTimeout(() => setDemo(2), 1900), setTimeout(() => setDemo(3), 2900), setTimeout(() => setDemo(4), 3800)]; return () => t.forEach(clearTimeout) }, [n])
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') done() }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) })   // eslint-disable-line react-hooks/exhaustive-deps
  const o = OTHER.find(x => x[0] === other)!
  const dest = choice === 'chatgpt' || choice === 'openai' ? 'OpenAI' : choice === 'local' ? 'This computer only' : other === 'openrouter' ? 'OpenRouter (Google model)' : other === 'anthropic' ? 'Anthropic' : 'Google'
  const cmd = choice === 'chatgpt' ? 'corva serve --provider chatgpt:MODEL' : choice === 'openai' ? 'corva serve --provider openai:MODEL' : choice === 'local' ? 'corva serve --provider ollama:qwen2.5vl:7b' : `corva serve --provider ${other}:${o[4]}`
  const copy = (t: string) => { void navigator.clipboard?.writeText(t); setCopied(t); setTimeout(() => setCopied(''), 1400) }
  const has = (k: string) => doctor.split('\n').some(l => l.startsWith('ok') && l.includes(k)); const okAx = has('Accessibility'), okScr = has('Screen Recording'), okMic = has('Microphone'); const allowed = [okAx, okScr, okMic].filter(Boolean).length
  const T = ['Pick your model', 'What is sent, and to whom', 'Let Corva see, hear and act', 'Talk to it', 'How it works with you', 'Try it safely'], SUB = ['It plans every step. Each option says who gets your data.', 'Nothing leaves your computer until you agree.', 'Each one opens the right page in System Settings.', 'Answers appear written on screen. Speaking them is up to you.', 'Practice is the default. You can stop it any time.', 'A practice app, right here. Nothing on your computer is touched.'], TAB = ['Model', 'What is sent', 'Permissions', 'Voice', 'Modes', 'First try']
  const CARDS: [Choice, string, IconNameLike, string, string][] = [['chatgpt', 'ChatGPT plan', 'chat', 'Your ChatGPT subscription, through the Codex CLI. No API key.', 'Data goes to OpenAI'], ['openai', 'OpenAI key', 'shield', 'Your own API key, kept in your environment.', 'Data goes to OpenAI'], ['other', 'Other providers', 'agents', 'OpenRouter, Anthropic or Gemini, with your key.', `Data goes to ${other === 'openrouter' ? 'OpenRouter (Google model)' : other === 'anthropic' ? 'Anthropic' : 'Google'}`], ['local', 'Fully local', 'monitor', 'Ollama on this computer. No key, no cloud.', 'Data stays on this computer']]
  const hero = n < 0 ? null : [
    <div className="chips" key="m">{[['chatgpt', 'ChatGPT plan'], ['local', 'Ollama, on this Mac'], ['openai', 'OpenAI'], ['openrouter', 'OpenRouter'], ['gemini', 'Gemini'], ['anthropic', 'Anthropic']].map(([k, l]) => <span key={k} className={(choice === k || (choice === 'other' && other === k)) ? 'on' : ''}>{l}{(choice === k || (choice === 'other' && other === k)) && <Icon name="check" size={13} />}</span>)}</div>,
    <div className="flow" key="s"><div className="win"><i /><i /><i /><b /><u /><u /><u /></div><span className="dots" /><span className="to">{dest}</span><em>Your screen</em></div>,
    <div className="tiles" key="p">{[['Act', okAx], ['See', okScr], ['Hear', okMic]].map(([l, ok]) => <div key={String(l)}><span className={ok ? 'ok' : ''}>{ok ? <Icon name="check" size={16} /> : null}</span><b>{String(l)}</b></div>)}</div>,
    <div className="voicehero" key="v"><i className="bars"><s /><s /><s /><s /><s /></i><div className="orbit small"><i /><i /><Mark size={54} /></div><div className="result"><b>Found one result</b><span>Jev Lindqvist, Design. Opened in Directory.</span></div></div>,
    <div className="modehero" key="d"><div className="win"><u /><u /><u /></div><div className="win"><em>Search</em></div><span className="esc">esc</span><span className="esc">esc</span></div>,
    <div className="practice" key="t"><div className="win"><h4>Practice: Directory</h4><div className="row"><span>{demo >= 2 ? 'Jev' : 'Search people'}</span><button type="button" className={demo === 3 ? 'press' : ''}>Search</button></div><code>{demo >= 4 ? 'Found: Jev Lindqvist, Design' : 'No search yet'}</code></div><i className={`ptr s${demo}`} /></div>,
  ][n]
  const body = [
    <><div className="cards">{CARDS.map(([k, t, ic, d, g]) => <button key={k} type="button" className={`pick${choice === k ? ' on' : ''}`} aria-pressed={choice === k} onClick={() => setChoice(k)}><span className="ic"><Icon name={ic as IconName} size={20} /></span><b>{t}</b>{choice === k && <em><Icon name="check" size={14} />Selected</em>}<p>{d}</p><strong>{g}</strong></button>)}</div>
      {choice === 'chatgpt' && <div className="pane1">{native ? <><span className={`pill ${acct?.codex === 'signed-in' ? 'good' : ''}`}>{look || !acct ? 'Looking…' : acct.codex === 'signed-in' ? 'Signed in' : acct.codex === 'missing' ? 'Codex not found' : 'Not signed in'}</span><span>{acct?.codex === 'signed-in' ? 'Codex CLI found, signed in with ChatGPT.' : acct?.codex === 'missing' ? 'Install the Codex CLI, then run codex login.' : 'Run codex login in a terminal and choose ChatGPT.'}</span><button type="button" className="lnk" onClick={check}>Check again</button></> : <span className="muted">Run <code>codex login</code>, then start the brain with the command below.</span>}</div>}
      {choice === 'other' && <div className="pane1"><div className="provs">{OTHER.map(([k, l]) => <button key={k} type="button" className={other === k ? 'on' : ''} onClick={() => setOther(k)}>{other === k && <Icon name="check" size={13} />}{l}</button>)}</div>
        {other === 'anthropic' && <p className="note">{acct?.claude === 'signed-in' ? 'Claude Code is signed in on this computer. ' : ''}Anthropic does not let other apps use a Claude subscription, so Corva uses an Anthropic API key instead.</p>}
        <p className="muted">Get a key at {o[3]}. Keep it in your environment as {o[2]}; Corva never stores it.</p></div>}
      {choice === 'openai' && <p className="muted pane1">Get a key at platform.openai.com/api-keys. Keep it in your environment as OPENAI_API_KEY; Corva never stores it.</p>}
      {choice === 'local' && <p className="muted pane1">Install Ollama and pull the model once. Corva never downloads it for you.</p>}
      <div className="cmdrow"><code>{cmd}</code><Button onClick={() => copy(cmd)}>{copied === cmd ? 'Copied' : 'Copy'}</Button><button type="button" className="lnk" onClick={() => { useDemo(); done() }}>Just looking? Use the Demo model</button></div></>,
    <><div className="sentcard"><p>Corva sends your screen, your voice and the text of the app you are using to <b>{dest}</b>, only while it is running. {choice === 'local' ? 'It stays on this computer.' : 'Your chats are kept only on this computer.'}</p></div>
      <p className="muted">Nothing is sent in Practice mode until a model is connected. A private, one-app share is in the Corva Mac app.</p></>,
    engine ? <><div className="perms">{([['accessibility', 'Accessibility', 'Press buttons and type for you. Stops the moment you touch the mouse.', okAx], ['screen', 'Screen Recording', 'See your screen, so it knows where to click.', okScr], ['mic', 'Microphone', 'Hear you while you hold the talk keys.', okMic]] as const).map(([k, t, d, ok]) => <div key={k} className="perm"><span className="pi"><Icon name={k === 'mic' ? 'mic' : k === 'screen' ? 'monitor' : 'agents'} size={18} /></span><div><b>{t}</b><small>{d}</small></div><span className={`pill ${ok ? 'good' : ''}`}>{ok ? 'Allowed' : 'Not yet'}</span>{!ok && <Button onClick={() => void run2('open_settings', { pane: k })}>Open Settings</Button>}</div>)}</div>
      <p className="muted">Not now? Continue, and turn them on later in Settings, Privacy. macOS may ask you to quit and reopen Corva after you allow one. {allowed} of 3 allowed.</p></> : <p className="muted">The computer engine is not part of this copy, so Corva can chat and plan but not act. Permissions appear here once it is.</p>,
    <><p className="keys"><span>Hold</span><kbd className="k-kbd">⌃ control</kbd><span>+</span><kbd className="k-kbd">space</kbd><span>to talk, in any app.</span></p>
      <div className="row2"><b>Speech to text</b><div className="provs"><button type="button" className={stt === 'mac' ? 'on' : ''} onClick={() => setStt('mac')}>{stt === 'mac' && <Icon name="check" size={13} />}On this Mac</button><button type="button" className={stt === 'cloud' ? 'on' : ''} onClick={() => setStt('cloud')}>{stt === 'cloud' && <Icon name="check" size={13} />}Cloud</button></div></div>
      <p className="muted">{stt === 'mac' ? 'A speech model on this computer turns your voice into text. Start the brain with corva serve --stt parakeet:v3.' : 'Your voice goes with your request to the company you chose on the first screen.'}</p>
      <div className="row2"><div><b>Also speak replies</b><small>Off by default. Answers are always written on screen; this reads them out loud too.</small></div><Switch label="Speak replies" checked={speak} onChange={v => { setSpeak(v); keep('corva-speak', v ? 'on' : 'off') }} /></div></>,
    <><div className="cards two">{([['dry-run', 'Practice', 'agents', 'Plans every step and checks it. Posts nothing.', 'Default'], ['guide', 'Show me', 'bulb', 'Explains, points and draws. You do the clicking.', 'Never acts'], ['background', 'Background', 'chat', 'Acts inside the app while your pointer stays put.', engine ? 'Needs permissions' : 'Needs the engine']] as const).map(([k, t, ic, d, g]) => <button key={k} type="button" className={`pick${mode === k ? ' on' : ''}`} aria-pressed={mode === k} disabled={k === 'background' && !engine} onClick={() => { setM(k); setMode(k); keep('corva-mode', k) }}><span className="ic"><Icon name={ic as IconName} size={20} /></span><b>{t}</b>{mode === k && <em><Icon name="check" size={14} />Selected</em>}<p>{d}</p><strong>{g}</strong></button>)}</div>
      <p className="keys small"><kbd className="k-kbd">esc</kbd><kbd className="k-kbd">esc</kbd><span>Press Esc twice to stop everything, any time.</span></p><p className="muted">It asks first only before sends, deletes, purchases, payments and passwords.</p></>,
    <><div className="row2"><Button onClick={() => { setDemo(0); setTimeout(() => setDemo(1), 80); setTimeout(() => setDemo(2), 1100); setTimeout(() => setDemo(3), 2100); setTimeout(() => setDemo(4), 3000) }}>▶ Show me</Button><span className="muted">Watch it search a practice app.</span></div>
      <button type="button" className="lnk left" onClick={() => done(true)}>Or try “Open Notes and write down my to-do list”</button>
      <p className="keys small"><kbd className="k-kbd">⌥ Space</kbd><span>opens the Corva ask bar from any app. Change anything later in Settings.</span></p></>,
  ]
  const ICON = ['sparkle', 'shield', 'monitor', 'mic', 'cursor', 'play'] as const
  if (n < 0) return <div className="onb hero" role="dialog" aria-label="Welcome to Corva"><div className="welcome"><div className="orbit" aria-hidden><i /><i /><i /><Mark size={84} /></div><h1>Meet Corva</h1><p>Tell it what you want done. It looks at your screen, plans each step, and asks before anything that matters.</p><ul className="feats"><li><Icon name="shield" size={16} />Practice mode never touches your computer</li><li><Icon name="mic" size={16} />Hold a key to talk, in any app</li><li><Icon name="check" size={16} />You can stop it with Esc, twice</li></ul><Button variant="primary" className="go" onClick={() => setN(0)}>Set up Corva</Button><button type="button" className="skip" onClick={() => done()}>Skip for now</button></div></div>
  return <div className="onb" role="dialog" aria-label="Set up Corva" data-tauri-drag-region><div className="card">
    <aside className="rail"><div className="rb"><Mark size={26} /><b>Corva</b></div><ol>{TAB.map((t, i) => <li key={t} className={i < n ? 'done' : i === n ? 'on' : ''}><button type="button" disabled={i > n} onClick={() => setN(i)}><span>{i < n ? <Icon name="check" size={12} /> : i + 1}</span>{t}</button></li>)}</ol><button type="button" className="lnk left" onClick={() => done()}>Skip setup</button></aside>
    <section className="pane2" key={n}><i className="prog" style={{ ['--p' as string]: (n + 1) / 6 }} aria-hidden /><div className="ph"><span className="tile"><Icon name={ICON[n] as IconName} size={22} /></span><div><span className="eyebrow">Step {n + 1} of 6</span><h2>{T[n]}</h2><p className="sub">{SUB[n]}</p></div></div>
      <div className="pbody">{n === 1 && hero}{body[n]}{n === 5 && hero}</div>
      <footer>{n > 0 && <Button variant="ghost" className="back" onClick={() => setN(n - 1)}>Back</Button>}<span className="grow" />{n > 0 && n < 5 && n !== 1 && <button type="button" className="lnk" onClick={() => setN(n + 1)}>Skip</button>}<Button variant="primary" onClick={() => n < 5 ? setN(n + 1) : done()}>{n === 1 ? 'I understand' : n < 5 ? 'Continue' : 'Finish'}</Button></footer></section></div></div>
}
type IconNameLike = string
