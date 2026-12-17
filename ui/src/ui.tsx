// Small shared helpers: local storage that never throws, and toasts.
import { useEffect, useState } from 'react'

export const store = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d } catch { return d } }
export const keep = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } }

export const toast = (text: string) => dispatchEvent(new CustomEvent('corva-toast', { detail: text }))
export function Toasts() {
  const [items, setItems] = useState<{ id: number; text: string }[]>([])
  useEffect(() => {
    let n = 0
    const f = (e: Event) => { const id = ++n; setItems(x => [...x, { id, text: String((e as CustomEvent).detail) }]); setTimeout(() => setItems(x => x.filter(y => y.id !== id)), 3200) }
    addEventListener('corva-toast', f); return () => removeEventListener('corva-toast', f)
  }, [])
  return <div className="toasts" role="status" aria-live="polite">{items.map(i => <div className="toast" key={i.id}>{i.text}</div>)}</div>
}
