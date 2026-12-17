// Corva's artwork: the orb (the logo, and the live indicator in the app) and the pointer the agent moves around
// the computer pane. The orb is a clean sphere: white at the top fading through sky blue to azure, with a soft
// highlight. Its colours turn slowly, faster while Corva works. The logo files draw the same sphere (assets/).
import type { CSSProperties } from 'react'

export type OrbState = 'idle' | 'busy' | 'off'

export function Orb({ size = 28, state = 'idle', className = '' }: { size?: number; state?: OrbState; className?: string }) {
  return <span className={`orb ${state} ${className}`} style={{ width: size, height: size }} role="img" aria-label="Corva" />
}

/** The Corva mark: the orb, at rest. */
export const Mark = ({ size = 32, className = '' }: { size?: number; className?: string }) => <Orb size={size} className={className} />

export function AgentCursor({ x, y, label = 'Corva', clicking = false, style }: { x: number | string; y: number | string; label?: string; clicking?: boolean; style?: CSSProperties }) {
  return <div className={`acursor${clicking ? ' click' : ''}`} style={{ left: x, top: y, ...style }} aria-hidden>
    <i className="ripple" />
    <svg width="26" height="30" viewBox="0 0 30 34"><path d="M5 3l20 11.2-8.4 2.4-4.6 8.2z" fill="var(--accent)" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" /></svg>
    <span className="tag">{label}</span></div>
}
