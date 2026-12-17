// Shared primitives, ported from the Tidyline design system: toasts, ring, sparkline,
// side panel, tick-and-act dock, and tables with sortable, customisable columns.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, Sliders01, X } from '@untitledui/icons'

export const store = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d } catch { return d } }
export const keep = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } }

/* Toasts: toast('Saved') from anywhere; <Toasts /> is mounted once. */
export const toast = (text: string) => dispatchEvent(new CustomEvent('corva-toast', { detail: text }))
export function Toasts() {
  const [items, setItems] = useState<{ id: number; text: string }[]>([])
  useEffect(() => {
    let n = 0
    const f = (e: Event) => { const id = ++n; setItems(x => [...x, { id, text: String((e as CustomEvent).detail) }]); setTimeout(() => setItems(x => x.filter(y => y.id !== id)), 3600) }
    addEventListener('corva-toast', f); return () => removeEventListener('corva-toast', f)
  }, [])
  return <div className="toasts" role="status" aria-live="polite">{items.map(i => <div className="toast" key={i.id}>{i.text}</div>)}</div>
}

/* A ring of coloured parts with a label in the middle. */
export function Ring({ parts, label, value }: { parts: [number, string][]; label: string; value: string | number }) {
  const total = parts.reduce((a, [n]) => a + n, 0); const R = 46; const C = 2 * Math.PI * R; let at = 0
  return <div className="ring" role="img" aria-label={`${label}: ${parts.map(([n]) => n).join(', ')}`}>
    <svg viewBox="0 0 112 112" width="112" height="112"><circle className="track" cx="56" cy="56" r={R} />
      {total > 0 && parts.filter(([n]) => n > 0).map(([n, c], i) => { const len = (n / total) * C; const el = <circle key={i} cx="56" cy="56" r={R} stroke={c} strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-at} />; at += len; return el })}</svg>
    <div><b>{value}</b><small>{label}</small></div></div>
}

/* A small line of recent values. */
export function Spark({ values, label }: { values: number[]; label: string }) {
  const v = values.length > 1 ? values : [0, 0]; const max = Math.max(...v, 1)
  const pts = v.map((n, i) => `${(i / (v.length - 1)) * 88},${22 - (n / max) * 20}`)
  return <svg className="spark" viewBox="0 0 88 24" role="img" aria-label={label}><path d={`M${pts.join('L')}`} /><circle cx={pts.at(-1)!.split(',')[0]} cy={pts.at(-1)!.split(',')[1]} r="2" /></svg>
}

/* A side panel that slides in beside a list: Esc closes it. */
export function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => { ref.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [onClose])
  return <aside className="panel" ref={ref} tabIndex={-1} role="dialog" aria-label={title}><header><h2>{title}</h2><button className="icon" aria-label="Close panel" onClick={onClose}><X size={16} strokeWidth={1.75} /></button></header><div className="body">{children}</div></aside>
}
export const Facts = ({ rows }: { rows: [string, ReactNode][] }) => <dl className="facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>

/* The bar that appears when rows are ticked. */
export function Dock({ count, noun, children, clear }: { count: number; noun: string; children: ReactNode; clear: () => void }) {
  if (!count) return null
  return <div className="dock" role="toolbar" aria-label="Selected rows"><span>{count} {noun}{count === 1 ? '' : 's'} selected</span>{children}<button onClick={clear}>Clear</button></div>
}

export const Skeleton = ({ rows = 5 }: { rows?: number }) => <div className="skel" aria-hidden>{Array.from({ length: rows }, (_, i) => <i key={i} />)}</div>

export const Nothing = ({ icon: I, title, text, action }: { icon: React.ComponentType<{ size?: number; strokeWidth?: number }>; title: string; text: string; action?: ReactNode }) => <div className="empty"><I size={28} strokeWidth={1.5} /><b>{title}</b><p>{text}</p>{action}</div>

/* Tables. Click a heading to sort, tick rows to act on several, Customise to hide columns.
   Choices are kept on this computer, one set per table. */
export interface Col<T> { id: string; name: string; cell: (r: T) => ReactNode; sort?: (a: T, b: T) => number; fixed?: boolean }
export function Table<T>({ id, rows, cols, rowId, open, openId, ticked, tick, noun = 'row' }: { id: string; rows: T[]; cols: Col<T>[]; rowId: (r: T) => string; open?: (r: T) => void; openId?: string; ticked?: string[]; tick?: (ids: string[]) => void; noun?: string }) {
  const [hidden, setHidden] = useState<string[]>(() => { try { const v: unknown = JSON.parse(store(`cols.${id}`, '[]')); return Array.isArray(v) ? v.map(String) : [] } catch { return [] } })
  const [sort, setSort] = useState<[string, 1 | -1] | null>(null); const [menu, setMenu] = useState(false)
  const shown = cols.filter(c => c.fixed || !hidden.includes(c.id))
  const list = useMemo(() => { const c = sort && cols.find(x => x.id === sort[0]); return c?.sort ? [...rows].sort((a, b) => c.sort!(a, b) * sort![1]) : rows }, [rows, sort, cols])
  const all = !!tick && list.length > 0 && list.every(r => ticked?.includes(rowId(r)))
  const flip = (c: Col<T>) => c.sort && setSort(s => s?.[0] === c.id ? (s[1] === 1 ? [c.id, -1] : null) : [c.id, 1])
  const hide = (cid: string) => { const n = hidden.includes(cid) ? hidden.filter(x => x !== cid) : [...hidden, cid]; setHidden(n); keep(`cols.${id}`, JSON.stringify(n)) }
  return <>
    <div className="tablebar"><span className="muted">{list.length} {noun}{list.length === 1 ? '' : 's'}</span>
      <div className="pop-host"><button className="ghost" aria-expanded={menu} onClick={() => setMenu(!menu)}><Sliders01 size={15} strokeWidth={1.75} />Customise<ChevronDown size={13} /></button>
        {menu && <div className="menu" role="menu" onMouseLeave={() => setMenu(false)}><p>Columns</p>{cols.filter(c => !c.fixed).map(c => <label key={c.id}><input type="checkbox" checked={!hidden.includes(c.id)} onChange={() => hide(c.id)} />{c.name}</label>)}<button className="ghost" onClick={() => { setHidden([]); keep(`cols.${id}`, '[]') }}>Show all</button></div>}</div></div>
    <table><thead><tr>{tick && <th className="tick"><input type="checkbox" aria-label="Tick all" checked={all} onChange={() => tick(all ? [] : list.map(rowId))} /></th>}
      {shown.map(c => <th key={c.id} aria-sort={sort?.[0] === c.id ? (sort[1] === 1 ? 'ascending' : 'descending') : undefined}>{c.sort ? <button className="head" onClick={() => flip(c)}>{c.name}{sort?.[0] === c.id && <span aria-hidden>{sort[1] === 1 ? '↑' : '↓'}</span>}</button> : c.name}</th>)}</tr></thead>
      <tbody>{list.map(r => { const k = rowId(r); return <tr key={k} className={openId === k ? 'peek' : ''} tabIndex={open ? 0 : undefined} onClick={() => open?.(r)} onKeyDown={e => { if (open && (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); open(r) } }}>
        {tick && <td className="tick" onClick={e => e.stopPropagation()}><input type="checkbox" aria-label="Tick row" checked={!!ticked?.includes(k)} onChange={() => tick(ticked?.includes(k) ? ticked.filter(x => x !== k) : [...(ticked ?? []), k])} /></td>}
        {shown.map(c => <td key={c.id}>{c.cell(r)}</td>)}</tr> })}</tbody></table></>
}
