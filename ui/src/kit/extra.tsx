// More of Corva's own controls: Switch, Slider, Tabs, Progress, Skeleton, Chip, CodeBlock.
import { useState, type ReactNode } from 'react'
import { Icon, IconButton } from './index'

const cx = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(' ')

/** An on/off setting. A real button with role=switch, so it works by keyboard and screen reader. */
export function Switch({ checked, onChange, label, disabled = false }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className={cx('k-switch', checked && 'on')} onClick={() => onChange(!checked)}><i /></button>
}

/** A value between min and max. Native range input, labelled, with the filled part drawn from the value. */
export function Slider({ value, onChange, min = 0, max = 1, step = 0.05, label, disabled }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string; disabled?: boolean }) {
  const pct = max === min ? 0 : Math.round(((value - min) / (max - min)) * 100)
  return <input type="range" className="k-slider" aria-label={label} min={min} max={max} step={step} value={value} disabled={disabled} style={{ ['--pct' as string]: `${pct}%` }} onChange={e => onChange(Number(e.target.value))} />
}

/** Tabs: arrows move between them, only the chosen tab is in the tab order. */
export function Tabs<T extends string>({ label, value, onChange, tabs }: { label: string; value: T; onChange: (v: T) => void; tabs: { value: T; label: string; icon?: Parameters<typeof Icon>[0]['name'] }[] }) {
  const i = Math.max(0, tabs.findIndex(t => t.value === value))
  const go = (n: number) => onChange(tabs[(n + tabs.length) % tabs.length].value)
  return <div role="tablist" aria-label={label} className="k-tabs" onKeyDown={e => { if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1) } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1) } }}>
    {tabs.map(t => <button key={t.value} type="button" role="tab" aria-selected={t.value === value} tabIndex={t.value === value ? 0 : -1} onClick={() => onChange(t.value)}>{t.icon && <Icon name={t.icon} size={15} />}{t.label}</button>)}</div>
}

/** A thin progress bar. Without a value it is indeterminate. */
export function Progress({ value, label }: { value?: number; label: string }) {
  const known = typeof value === 'number'
  return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={known ? Math.round(Math.min(1, Math.max(0, value)) * 100) : undefined} className={cx('k-progress', !known && 'wait')}><i style={known ? { width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` } : undefined} /></div>
}

/** Placeholder lines shown while something loads. */
export const Skeleton = ({ lines = 3 }: { lines?: number }) => <div className="k-skeleton" aria-hidden>{Array.from({ length: lines }, (_, i) => <i key={i} style={{ width: `${i === lines - 1 ? 55 : 92 - i * 8}%` }} />)}</div>

/** A small label, optionally with an icon or a remove button. */
export function Chip({ children, onRemove, tone }: { children: ReactNode; onRemove?: () => void; tone?: 'accent' }) {
  return <span className={cx('k-chip', tone)}>{children}{onRemove && <IconButton icon="close" label="Remove" size={12} onClick={onRemove} />}</span>
}

/** Code in a box with its language and a Copy button that says it worked. */
export function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const [done, setDone] = useState(false)
  const copy = () => { void navigator.clipboard?.writeText(code).then(() => { setDone(true); setTimeout(() => setDone(false), 1600) }) }
  return <figure className="k-code"><figcaption><span>{lang || 'text'}</span><button type="button" onClick={copy} aria-label={done ? 'Copied' : 'Copy code'}><Icon name={done ? 'check' : 'copy'} size={14} />{done ? 'Copied' : 'Copy'}</button></figcaption><pre><code>{code}</code></pre></figure>
}
