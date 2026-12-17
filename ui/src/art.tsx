// Corva's artwork: the orb (the logo, and the live indicator in the app) and the pointer the agent moves around
// the computer pane. The orb is a clean sphere: white at the top fading through sky blue to azure, with a soft
// highlight. Its colours turn slowly, faster while Corva works. The logo files draw the same sphere (assets/).
import type { CSSProperties } from 'react'

export type OrbState = 'idle' | 'busy' | 'off'

export function Orb({ size = 28, state = 'idle', className = '' }: { size?: number; state?: OrbState; className?: string }) {
  return <span className={`orb ${state} ${className}`} style={{ width: size, height: size }} role="img" aria-label="Corva" />
}

const GLYPH: Record<string, string> = {
  operator: 'M7 4.5l11 6.2-4.9 1.5L10.6 17z',
  researcher: 'M10.5 4a6.5 6.5 0 104.1 11.5l4.1 4.1M10.5 7.5a3 3 0 00-3 3',
  reviewer: 'M12 3.5l6.5 2.6v5.1c0 4.1-2.7 7.2-6.5 9.3-3.8-2.1-6.5-5.200-6.500-9.300V6.100zM9 12l2.200 2.200 4.300-4.600',
}
/** An agent's identity: the same Corva sphere in the agent's own colour, with its mark in the middle.
 *  Corva is the plain sphere; Operator, Researcher and Reviewer have a glyph; your own agents show their initial. */
export function AgentOrb({ id, name, hue, size = 28, state = 'idle' }: { id: string; name: string; hue: number; size?: number; state?: OrbState }) {
  if (id === 'corva') return <Orb size={size} state={state} />
  const g = GLYPH[id]
  const style = { width: size, height: size, ['--c1' as string]: `hsl(${hue} 90% 48%)`, ['--c2' as string]: `hsl(${hue} 95% 70%)` } as CSSProperties
  return <span className={`orb agent ${state}`} style={style} role="img" aria-label={name}>
    {g ? <svg viewBox="0 0 24 24" width={size * 0.5} height={size * 0.5} fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={g} /></svg>
      : <b style={{ fontSize: size * 0.42 }} aria-hidden>{(name.trim()[0] ?? '?').toUpperCase()}</b>}
  </span>
}

/** The Corva mark: the orb, at rest. */
export const Mark = ({ size = 32, className = '' }: { size?: number; className?: string }) => <Orb size={size} className={className} />

export function AgentCursor({ x, y, label = 'Corva', clicking = false, style }: { x: number | string; y: number | string; label?: string; clicking?: boolean; style?: CSSProperties }) {
  return <div className={`acursor${clicking ? ' click' : ''}`} style={{ left: x, top: y, ...style }} aria-hidden>
    <i className="ripple" />
    <svg width="26" height="30" viewBox="0 0 30 34"><path d="M5 3l20 11.2-8.4 2.4-4.6 8.2z" fill="var(--accent)" stroke="#fff" strokeWidth="2.4" strokeLinejoin="round" /></svg>
    <span className="tag">{label}</span></div>
}
