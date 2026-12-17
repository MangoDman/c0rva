// A message pill: the ask bar's little sibling. It carries one message ("Accessibility is not set") and a button that
// puts it right. Same glass, same moving glow, its own window at the top centre of the screen. It leaves by itself.
import { useEffect, useRef, useState } from 'react'
import { Button, Icon, IconButton } from './kit'
import { Orb } from './art'
import { store } from './store'

export interface Notice { id: string; title: string; body?: string; action?: string; pane?: string }
const call = async (cmd: string, args?: Record<string, unknown>) => { const { invoke } = await import('@tauri-apps/api/core'); return invoke(cmd, args) }
const STAY = 16000

export function NoticePill() {
  const [n, setN] = useState<Notice | null>(null); const [leave, setLeave] = useState(false); const hover = useRef(false); const timer = useRef(0)
  useEffect(() => { document.getElementById('intro')?.remove(); document.documentElement.classList.add('companion') }, [])
  useEffect(() => { const f = () => { const t = store('corva-theme', 'system'); document.documentElement.dataset.theme = t === 'system' ? (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light') : t; for (const [k, d] of [['accent', 'blue'], ['haze', 'soft'], ['density', 'compact']]) document.documentElement.dataset[k] = store(`corva-${k}`, d) }; f(); addEventListener('storage', f); return () => removeEventListener('storage', f) }, [])
  const close = () => { setLeave(true); window.setTimeout(() => { void call('notice_hide'); setN(null); setLeave(false) }, 210) }
  const arm = () => { clearTimeout(timer.current); timer.current = window.setTimeout(() => { if (hover.current) arm(); else close() }, STAY) }
  useEffect(() => {
    let off = () => {}
    void import('@tauri-apps/api/event').then(e => e.listen<string>('notice://show', ev => { try { setN(JSON.parse(ev.payload) as Notice); setLeave(false); arm() } catch { /* ignore a bad message */ } })).then(u => { off = u })
    return () => { off(); clearTimeout(timer.current) }
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) })   // eslint-disable-line react-hooks/exhaustive-deps
  const act = () => { if (!n) return; if (n.pane) void call('request_permission', { pane: n.pane }); else void call('companion_open_main'); close() }
  if (!n) return null
  return <div className="askwrap notice" data-tauri-drag-region onMouseEnter={() => { hover.current = true }} onMouseLeave={() => { hover.current = false }}>
    <div className={`ask nbar${leave ? ' leave' : ' pop'}`} data-active="ask" role="alert" data-tauri-drag-region>
      <Orb size={26} state="idle" className="in-orb" />
      <span className="ntx"><b>{n.title}</b>{n.body && <small>{n.body}</small>}</span>
      {n.action && <Button variant="primary" className="nact" onClick={act}>{n.action}<Icon name="right" size={14} /></Button>}
      <IconButton icon="close" label="Dismiss" size={15} className="nx" onClick={close} />
    </div></div>
}
