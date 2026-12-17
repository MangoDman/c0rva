// The drop: springs that move a shape between three poses, like the notch overlay on faceunlock.app.
// The shape hangs from the top edge as a knob, drops into a pill, and grows into a panel.
export type Pose = 'knob' | 'drop' | 'float' | 'open'
export interface Geo { x: number; y: number; w: number; h: number; r: number }
export const WIDTH = 480
export const POSES: Record<Pose, Geo> = {
  knob: { x: (WIDTH - 185) / 2, y: -20, w: 185, h: 52, r: 14 },
  drop: { x: (WIDTH - 320) / 2, y: 46, w: 320, h: 58, r: 29 },
  float: { x: (WIDTH - 320) / 2, y: 10, w: 320, h: 58, r: 29 },
  open: { x: 20, y: 46, w: WIDTH - 40, h: 560, r: 26 },
}
export const WINDOW: Record<Pose, [number, number]> = { knob: [WIDTH, 150], drop: [WIDTH, 150], float: [WIDTH, 100], open: [WIDTH, 660] }
/** The glow colours from the FaceUnlock overlay: a deep blue that brightens as it gets lit. */
export const GLOW: [number, number, number] = [0, 145, 255]
export const DEEP: [number, number, number] = [0, 92, 173]
export const mix = (t: number) => `rgb(${DEEP.map((v, i) => Math.round(v + (GLOW[i] - v) * t)).join(',')})`

type Keys = keyof Geo
const KEYS: Keys[] = ['x', 'y', 'w', 'h', 'r']
/** A damped spring per value. Stiff enough to feel quick, loose enough to overshoot a little. */
export class Spring {
  value: Geo; private vel: Geo; target: Geo
  constructor(start: Geo, private stiffness = 190, private damping = 15) { this.value = { ...start }; this.vel = { x: 0, y: 0, w: 0, h: 0, r: 0 }; this.target = { ...start } }
  to(g: Geo) { this.target = { ...g } }
  snap(g: Geo) { this.value = { ...g }; this.target = { ...g }; this.vel = { x: 0, y: 0, w: 0, h: 0, r: 0 } }
  /** Advance by dt seconds. Returns true while still moving. */
  step(dt: number): boolean {
    let moving = false; const d = Math.min(dt, 1 / 30)
    for (const k of KEYS) {
      const a = (this.target[k] - this.value[k]) * this.stiffness - this.vel[k] * this.damping
      this.vel[k] += a * d; this.value[k] += this.vel[k] * d
      if (Math.abs(this.vel[k]) > 0.05 || Math.abs(this.target[k] - this.value[k]) > 0.05) moving = true; else { this.value[k] = this.target[k]; this.vel[k] = 0 }
    }
    return moving
  }
}

/** Where the pill should float to while an agent works at a point on the screen: beside it, never on top of it. Fractions in, points out. */
export function floatTo(fx: number, fy: number, screen: { w: number; h: number }): { cx: number; top: number } {
  const cx = Math.min(Math.max(fx * screen.w, WIDTH / 2), screen.w - WIDTH / 2)
  const top = Math.min(Math.max(fy * screen.h + 36, 0), screen.h - 110)
  return { cx, top }
}
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
