import { describe, expect, it } from 'vitest'
import { POSES, Spring, mix, floatTo, ease } from './drop'

describe('Spring', () => {
  it('settles exactly on its target', () => {
    const s = new Spring(POSES.knob); s.to(POSES.open); let n = 0
    while (s.step(1 / 60) && n++ < 600) { /* run */ }
    expect(s.value).toEqual(POSES.open); expect(n).toBeLessThan(600)
  })
  it('overshoots a little on the way, so it feels like liquid', () => {
    const s = new Spring(POSES.knob); s.to(POSES.drop); let peak = 0
    for (let i = 0; i < 120; i++) { s.step(1 / 60); peak = Math.max(peak, s.value.y) }
    expect(peak).toBeGreaterThan(POSES.drop.y)
  })
  it('snap jumps without moving', () => { const s = new Spring(POSES.knob); s.snap(POSES.open); expect(s.step(1 / 60)).toBe(false); expect(s.value).toEqual(POSES.open) })
})
describe('mix', () => { it('runs from the deep blue to the glow blue', () => { expect(mix(0)).toBe('rgb(0,92,173)'); expect(mix(1)).toBe('rgb(0,145,255)') }) })

describe('floatTo', () => {
  const screen = { w: 1440, h: 900 }
  it('puts the pill just below the point it is working on', () => { const p = floatTo(0.5, 0.5, screen); expect(p.cx).toBe(720); expect(p.top).toBe(486) })
  it('stays on the screen at the edges', () => {
    expect(floatTo(0, 0, screen)).toEqual({ cx: 240, top: 36 }); const br = floatTo(1, 1, screen); expect(br.cx).toBe(1200); expect(br.top).toBe(790)
  })
})
describe('ease', () => { it('runs from 0 to 1 and is gentle at both ends', () => { expect(ease(0)).toBe(0); expect(ease(1)).toBe(1); expect(ease(0.1)).toBeLessThan(0.1) }) })
