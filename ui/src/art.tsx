// Corva's artwork: the orb (the logo, and the live indicator in the app) and the pointer the agent moves
// around the computer pane. The orb is a blue glass circle with a soft swirl of white and cyan inside; the
// swirl turns slowly, faster while Corva works. The same picture is the app icon (see assets/ and scripts/).
import type { CSSProperties } from 'react'

export type OrbState = 'idle' | 'busy' | 'off'

export function Orb({ size = 28, state = 'idle', className = '' }: { size?: number; state?: OrbState; className?: string }) {
  return <svg className={`orb ${state} ${className}`} width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Corva" focusable="false">
    <defs>
      <radialGradient id="orb-base" cx=".38" cy=".3" r=".85"><stop offset="0" stopColor="#8fd0ff" /><stop offset=".38" stopColor="#2a8cff" /><stop offset=".8" stopColor="#0b57d6" /><stop offset="1" stopColor="#083a9e" /></radialGradient>
      <radialGradient id="orb-rim" cx=".5" cy=".5" r=".5"><stop offset=".68" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#fff" stopOpacity=".4" /></radialGradient>
      <linearGradient id="orb-shine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".95" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <filter id="orb-blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5" /></filter>
      <clipPath id="orb-clip"><circle cx="50" cy="50" r="46" /></clipPath>
    </defs>
    <circle cx="50" cy="50" r="46" fill="url(#orb-base)" />
    <g clipPath="url(#orb-clip)"><g className="swirl" filter="url(#orb-blur)">
      <ellipse cx="36" cy="38" rx="26" ry="11" transform="rotate(-28 36 38)" fill="#fff" opacity=".8" />
      <ellipse cx="68" cy="66" rx="24" ry="11" transform="rotate(-28 68 66)" fill="#5ac8fa" opacity=".85" />
      <ellipse cx="30" cy="76" rx="22" ry="9" transform="rotate(-28 30 76)" fill="#0a3fb0" opacity=".7" />
    </g></g>
    <circle cx="50" cy="50" r="46" fill="url(#orb-rim)" />
    <ellipse cx="37" cy="23" rx="19" ry="8" transform="rotate(-25 37 23)" fill="url(#orb-shine)" />
    <circle cx="70" cy="30" r="1.8" fill="#fff" opacity=".85" />
    <circle cx="50" cy="50" r="45.5" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1" />
  </svg>
}

/** The Corva mark: the orb, at rest. */
export const Mark = ({ size = 32, className = '' }: { size?: number; className?: string }) => <Orb size={size} className={className} />

export function AgentCursor({ x, y, label = 'Corva', clicking = false, style }: { x: number | string; y: number | string; label?: string; clicking?: boolean; style?: CSSProperties }) {
  return <div className={`acursor${clicking ? ' click' : ''}`} style={{ left: x, top: y, ...style }} aria-hidden>
    <i className="ripple" />
    <svg width="26" height="30" viewBox="0 0 30 34"><path d="M5 3l20 11.2-8.4 2.4-4.6 8.2z" fill="var(--accent)" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" /></svg>
    <span className="tag">{label}</span></div>
}
