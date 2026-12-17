// Corva's component kit. Every component the app uses is defined here, and every behaviour is
// written down in docs/ui/COMPONENTS.md and checked by kit.test.tsx. Nothing is imported from a UI library.
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react'
import { Icon, type IconName } from './icons'
export { Icon, ICON_NAMES, type IconName } from './icons'

const cx = (...a: (string | false | undefined | null)[]) => a.filter(Boolean).join(' ')

/* ---------- Button ---------- */
export type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: Variant; icon?: IconName; loading?: boolean }
export function Button({ variant = 'secondary', icon, loading = false, disabled, className, children, type = 'button', ...rest }: ButtonProps) {
  return <button type={type} className={cx('k-btn', `k-${variant}`, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
    {loading ? <span className="k-spin" aria-hidden /> : icon && <Icon name={icon} size={16} />}{children}</button>
}

/** A button that is only an icon. `label` is required: it is the accessible name and the tooltip. */
export function IconButton({ icon, label, variant = 'ghost', size = 18, className, ...rest }: { icon: IconName; label: string; size?: number } & Omit<ButtonProps, 'children' | 'icon'>) {
  return <Button variant={variant} className={cx('k-icon', className)} aria-label={label} data-tip={label} {...rest}><Icon name={icon} size={size} /></Button>
}

/* ---------- Segmented control ---------- */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string; hint?: string }[]; onChange: (v: T) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const move = (i: number, d: number, e: KeyboardEvent) => { e.preventDefault(); const n = (i + d + options.length) % options.length; onChange(options[n].value); refs.current[n]?.focus() }
  return <div className="k-seg" role="group" aria-label={label}>{options.map((o, i) =>
    <button key={o.value} ref={el => { refs.current[i] = el }} type="button" aria-pressed={value === o.value} title={o.hint} tabIndex={value === o.value ? 0 : -1} onClick={() => onChange(o.value)}
      onKeyDown={e => { if (e.key === 'ArrowRight' || e.key === 'ArrowDown') move(i, 1, e); else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') move(i, -1, e) }}>{o.label}</button>)}</div>
}

/* ---------- Fields ---------- */
const FieldCtx = createContext<{ id: string; described?: string; invalid: boolean }>({ id: '', invalid: false })
/** A labelled form control. The label is tied to the control, hint and error are read with it. */
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  const id = useId(); const described = [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(' ') || undefined
  return <FieldCtx.Provider value={{ id, described, invalid: !!error }}><div className="k-field"><label htmlFor={id}>{label}</label>{children}
    {hint && <small id={`${id}-h`}>{hint}</small>}{error && <small id={`${id}-e`} className="k-error" role="alert">{error}</small>}</div></FieldCtx.Provider>
}
type FieldProps<T> = Omit<T, 'id'>
export function Input(p: FieldProps<React.InputHTMLAttributes<HTMLInputElement>>) { const f = useContext(FieldCtx); return <input className="k-input" id={f.id || undefined} aria-describedby={f.described} aria-invalid={f.invalid || undefined} {...p} /> }
export function TextArea(p: FieldProps<React.TextareaHTMLAttributes<HTMLTextAreaElement>>) { const f = useContext(FieldCtx); return <textarea className="k-input" id={f.id || undefined} aria-describedby={f.described} aria-invalid={f.invalid || undefined} {...p} /> }
export function Select(p: FieldProps<React.SelectHTMLAttributes<HTMLSelectElement>>) { const f = useContext(FieldCtx); return <select className="k-input" id={f.id || undefined} aria-describedby={f.described} {...p} /> }

/* ---------- Modal ---------- */
/** A dialog. Opens modally, closes on Escape, on a click outside it, or on its close button, and gives focus back to what opened it. */
export function Modal({ title, onClose, children, wide = false, bare = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; bare?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null); const id = useId(); const from = useRef<Element | null>(null)
  useEffect(() => {
    const d = ref.current; from.current = document.activeElement
    if (d && !d.open) { if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '') }
    return () => { if (from.current instanceof HTMLElement) from.current.focus() }
  }, [])
  return <dialog ref={ref} className={cx('k-modal', wide && 'k-wide', bare && 'k-bare')} aria-labelledby={id} onCancel={e => { e.preventDefault(); onClose() }} onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); onClose() } }} onClick={e => { if (e.target === ref.current) onClose() }}>
    {bare ? <h2 id={id} className="k-sr">{title}</h2> : <header><h2 id={id}>{title}</h2><IconButton icon="close" label="Close" onClick={onClose} /></header>}{children}</dialog>
}

/* ---------- Menu ---------- */
export interface MenuItem { label: string; hint?: string; icon?: IconName; on?: boolean; run: () => void }
/** A button that opens a list. Arrow keys move, Enter picks, Escape or a click outside closes and returns focus to the button. */
export function Menu({ trigger, items, up = false, align = 'left' }: { trigger: (p: { open: boolean; props: ButtonHTMLAttributes<HTMLButtonElement> }) => ReactNode; items: MenuItem[]; up?: boolean; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false); const [at, setAt] = useState(0); const host = useRef<HTMLDivElement>(null); const btn = useRef<HTMLElement | null>(null); const id = useId()
  const close = useCallback((back = true) => { setOpen(false); if (back) setTimeout(() => (host.current?.querySelector('[aria-haspopup]') as HTMLElement | null)?.focus(), 0) }, [])
  useEffect(() => { if (!open) return; const f = (e: MouseEvent) => { if (!host.current?.contains(e.target as Node)) close(false) }; document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f) }, [open, close])
  useEffect(() => { if (open) host.current?.querySelectorAll<HTMLElement>('[role=menuitem]')[at]?.focus() }, [open, at])
  const key = (e: KeyboardEvent) => {
    if (!open) return
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setAt(a => (a + 1) % items.length) } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(a => (a + items.length - 1) % items.length) }
    else if (e.key === 'Tab') close(false)
  }
  void btn
  return <div className="k-menu-host" ref={host} onKeyDown={key}>
    {trigger({ open, props: { 'aria-haspopup': 'menu', 'aria-expanded': open, 'aria-controls': open ? id : undefined, onClick: () => { setAt(Math.max(0, items.findIndex(i => i.on))); setOpen(o => !o) } } })}
    {open && <div className={cx('k-menu', up && 'k-up', align === 'right' && 'k-right')} role="menu" id={id}>{items.map((it, i) =>
      <button key={it.label} role="menuitem" type="button" tabIndex={i === at ? 0 : -1} onMouseEnter={() => setAt(i)} onClick={() => { it.run(); close() }}>{it.icon && <Icon name={it.icon} size={16} />}<span>{it.label}{it.hint && <small>{it.hint}</small>}</span>{it.on && <Icon name="check" size={15} />}</button>)}</div>}</div>
}

/* ---------- Toasts ---------- */
export const toast = (text: string, ms = 3200) => dispatchEvent(new CustomEvent('corva-toast', { detail: { text, ms } }))
/** Mount once. toast('Saved') shows a message that fades after a few seconds. */
export function Toasts() {
  const [items, setItems] = useState<{ id: number; text: string }[]>([])
  useEffect(() => {
    let n = 0
    const f = (e: Event) => { const d = (e as CustomEvent<{ text: string; ms: number }>).detail; const id = ++n; setItems(x => [...x, { id, text: d.text }]); setTimeout(() => setItems(x => x.filter(y => y.id !== id)), d.ms) }
    addEventListener('corva-toast', f); return () => removeEventListener('corva-toast', f)
  }, [])
  return <div className="k-toasts" role="status" aria-live="polite">{items.map(i => <div className="k-toast" key={i.id}>{i.text}</div>)}</div>
}

/* ---------- Small things ---------- */
export type Tone = 'neutral' | 'good' | 'warn' | 'bad'
export const Badge = ({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) => <span className={cx('k-badge', tone !== 'neutral' && `k-${tone}`)}>{children}</span>
export const Kbd = ({ children }: { children: ReactNode }) => <kbd className="k-kbd">{children}</kbd>
/** A round initial in a colour made from `hue` (0 to 360). */
export const Avatar = ({ name, hue, size = 28 }: { name: string; hue: number; size?: number }) => <span className="k-avatar" aria-hidden style={{ width: size, height: size, fontSize: size * 0.46, background: `oklch(0.72 0.12 ${hue})` }}>{(name.trim()[0] ?? '?').toUpperCase()}</span>
export const Card = ({ tone, children, className }: { tone?: 'ask'; children: ReactNode; className?: string }) => <div className={cx('k-card', tone && `k-${tone}`, className)}>{children}</div>
export function Empty({ icon, title, text, action }: { icon: IconName; title: string; text?: string; action?: ReactNode }) { return <div className="k-empty"><Icon name={icon} size={30} /><b>{title}</b>{text && <p>{text}</p>}{action}</div> }

/** A heading that shows or hides its content. */
export function Collapsible({ title, aside, defaultOpen = true, children }: { title: ReactNode; aside?: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen); const id = useId()
  return <div className="k-collapse"><button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}><Icon name={open ? 'down' : 'right'} size={15} />{title}{aside && <span className="k-aside">{aside}</span>}</button>{open && <div id={id}>{children}</div>}</div>
}

/** A progress ring: parts are [amount, colour]. Reads as text for screen readers. */
export function Ring({ parts, label, value, size = 112 }: { parts: [number, string][]; label: string; value: string | number; size?: number }) {
  const total = parts.reduce((a, [n]) => a + n, 0); const R = 46; const C = 2 * Math.PI * R; let at = 0
  return <div className="k-ring" style={{ width: size }} role="img" aria-label={`${label}: ${parts.map(([n]) => n).join(', ')}`}><svg viewBox="0 0 112 112" width={size} height={size}><circle className="k-track" cx="56" cy="56" r={R} />
    {total > 0 && parts.filter(([n]) => n > 0).map(([n, c], i) => { const len = (n / total) * C; const el = <circle key={i} cx="56" cy="56" r={R} stroke={c} strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-at} />; at += len; return el })}</svg><div><b>{value}</b><small>{label}</small></div></div>
}

export * from './extra'
