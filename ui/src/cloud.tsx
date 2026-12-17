// Corva's artwork: the snow cloud with icicles (the logo), Cloudy the mascot, the agent's cursor, and the drifting sky.
import { useEffect, useRef, useState, type CSSProperties } from 'react'

const BODY = 'M92 118a46 46 0 0 1 10-90 58 58 0 0 1 108 6 42 42 0 0 1-4 84z'
const ICICLES = 'M62 112l8 0 4 26 4-26zM98 112l9 0 5 44 5-44zM140 112l9 0 4 30 5-30zM182 112l8 0 4 22 4-22z'
export type Mood = 'happy' | 'think' | 'wow' | 'sleep'

/** The snow cloud. `face` makes it Cloudy: it blinks, and its eyes look toward `look` (-1..1 each way). */
export function Cloud({ size = 96, face = false, mood = 'happy', ice = false, tone = 'snow', look, className = '' }: { size?: number; face?: boolean; mood?: Mood; ice?: boolean; tone?: 'snow' | 'tiffany'; look?: [number, number]; className?: string }) {
  const id = `cg-${tone}`; const lx = (look?.[0] ?? 0) * 5; const ly = (look?.[1] ?? 0) * 4
  const eye = mood === 'sleep' ? <path d="M-9 0q9 7 18 0" /> : mood === 'wow' ? <ellipse rx="9.5" ry="13" /> : <ellipse className="eye" rx="8" ry="11" />
  return <svg className={`cloud ${className}`} width={size} height={size * (ice ? 0.78 : 0.62)} viewBox={`0 0 280 ${ice ? 175 : 140}`} aria-hidden>
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={tone === 'snow' ? '#fff' : '#7fe3da'} /><stop offset="1" stopColor={tone === 'snow' ? '#cdeeee' : '#1fb7b0'} /></linearGradient></defs>
    <g transform="translate(20 6) scale(1)" style={{ filter: 'drop-shadow(0 8px 10px rgba(6,100,105,.28))' }}><path d={BODY} fill={`url(#${id})`} />{ice && <path d={ICICLES} fill={`url(#${id})`} />}</g>
    {face && <g className="face" fill="#0b4a52" stroke="#0b4a52" transform={`translate(${lx} ${ly})`}>
      <g transform="translate(104 78)" stroke="none">{eye}</g><g transform="translate(176 78)" stroke="none">{eye}</g>
      {mood === 'think' ? <path d="M132 100h16" strokeWidth="6" strokeLinecap="round" fill="none" /> : mood === 'wow' ? <ellipse cx="140" cy="102" rx="8" ry="10" stroke="none" /> : <path d="M124 96q16 17 32 0" fill="none" strokeWidth="6.5" strokeLinecap="round" />}
      <circle cx="86" cy="98" r="8" fill="#ff9fb0" stroke="none" opacity=".5" /><circle cx="194" cy="98" r="8" fill="#ff9fb0" stroke="none" opacity=".5" /></g>}
  </svg>
}

/** Cloudy: the mascot. Its eyes follow the pointer. */
export function Cloudy({ size = 96, mood = 'happy', className = '' }: { size?: number; mood?: Mood; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null); const look = useRef<[number, number]>([0, 0]); const set = useRef<(v: [number, number]) => void>(() => {})
  useEffect(() => {
    const f = (e: PointerEvent) => { const r = ref.current?.getBoundingClientRect(); if (!r) return; const dx = (e.clientX - (r.left + r.width / 2)) / 400; const dy = (e.clientY - (r.top + r.height / 2)) / 400; set.current([Math.max(-1, Math.min(1, dx)), Math.max(-1, Math.min(1, dy))]) }
    addEventListener('pointermove', f); return () => removeEventListener('pointermove', f)
  }, [])
  return <span ref={ref} className={`cloudy ${className}`} data-mood={mood}><Looker size={size} mood={mood} look={look} set={set} /></span>
}
function Looker({ size, mood, look, set }: { size: number; mood: Mood; look: React.MutableRefObject<[number, number]>; set: React.MutableRefObject<(v: [number, number]) => void> }) {
  const [v, setV] = useState<[number, number]>(look.current); set.current = setV
  return <Cloud size={size} face mood={mood} ice look={v} />
}

/** The cursor the agent moves around your screen: a rounded pointer with a glow, a name tag and a ripple when it clicks. */
export function AgentCursor({ x, y, label = 'Cloudy', clicking = false, style }: { x: number | string; y: number | string; label?: string; clicking?: boolean; style?: CSSProperties }) {
  return <div className={`acursor${clicking ? ' click' : ''}`} style={{ left: x, top: y, ...style }} aria-hidden>
    <i className="ripple" />
    <svg width="30" height="34" viewBox="0 0 30 34"><defs><linearGradient id="acg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9ff0e8" /><stop offset="1" stopColor="#0aa9a6" /></linearGradient></defs>
      <path d="M5 3l20 11.2-8.4 2.4-4.6 8.2z" fill="url(#acg)" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" /></svg>
    <span className="tag">{label}</span></div>
}

/** Slow snow cloud shapes drifting behind everything, with a few falling flakes. Decorative only. */
export function Sky() {
  return <div className="sky" aria-hidden><Cloud tone="snow" ice size={340} className="c1" /><Cloud tone="snow" size={220} className="c2" /><Cloud tone="snow" ice size={420} className="c3" /><Cloud tone="snow" size={160} className="c4" />
    {[8, 22, 37, 51, 66, 79, 91].map((l, i) => <i key={l} className="flake" style={{ left: `${l}%`, animationDelay: `${-i * 2.3}s`, animationDuration: `${14 + (i % 3) * 5}s`, scale: String(0.6 + (i % 4) * 0.2) }} />)}</div>
}
