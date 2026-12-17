// Minis and pets. A Mini is the small companion that floats at the edge of the window. Each pet is
// drawn here as a pixel grid (nothing is borrowed), and moves by what Corva is doing.
import { useEffect, useRef, useState } from 'react'
import { Icon, Switch } from './kit'
import { keep, store } from './store'
import { native } from './brain'

export type PetState = 'idle' | 'busy' | 'listen' | 'ask' | 'done' | 'error' | 'off' | 'walk' | 'sleep'
export interface Pose { dy: number; arms: [number, number]; eyes: 'open' | 'blink' | 'happy' | 'sad' | 'wide' | 'down' | 'closed'; mouth: 'smile' | 'open' | 'o' | 'flat' | 'frown' | 'none'; tick: number; step: number; view: 'front' | 'side'; sleepy?: boolean }
export interface PetDef { id: string; name: string; blurb: string; pal: Record<string, string>; draw: (p: Pose) => string[] }

// Pixel art, drawn in code. Each pet is a few rounded solids on a 24 by 24 grid. Every solid is lit like a small 3D object:
// a main light from the top left, a dimmer cool rim light from the lower right (reflected light on the shadow side), a
// pixel of specular glint, a little ordered dither where tones meet, and selective outlines that darken the colour they border.
// Faces and limbs change frame to frame (breathing, blinking, typing, cheering, stepping).
const mix = (a: string, b: string, t: number) => { const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return '#' + [0, 1, 2].map(i => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t).toString(16).padStart(2, '0')).join('') }
// per role: shadow, deep shadow, mid, light, glint, dark outline, lit outline
const KEYS = ['smlhoad', 'SMLHOAD', '2345678', 'TUVWXYZ']
const ramp = (c: string, k: string) => ({
  [k[0]]: mix(c, '#1a3a8a', .3), [k[1]]: mix(c, '#0d1f5c', .5), [k[2]]: c, [k[3]]: mix(c, '#c9f1ff', .42), [k[4]]: mix(c, '#f2fcff', .85),
  [k[5]]: mix(c, '#07163f', .74), [k[6]]: mix(c, '#0d2a73', .46),
})
interface Shape { k?: 'e' | 'r'; x: number; y: number; w: number; h: number; role?: 0 | 1 | 2 | 3; cut?: boolean }
type Mark = [number, number, string]
const N = 24, CX = 12
const BAYER = [[0, 2], [3, 1]]
const LIGHT = (() => { const v = [-.5, -.7, .55], m = Math.hypot(...v); return v.map(a => a / m) })()
function sprite(shapes: Shape[], marks: Mark[]): string[] {
  type Cell = { r: number; nx: number; ny: number; nz: number }
  const g: (Cell | null)[][] = Array.from({ length: N }, () => Array(N).fill(null))
  for (const s of shapes) {
    const n = s.k === 'r' ? 4 : 2
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = (x + .5 - s.x) / s.w, dy = (y + .5 - s.y) / s.h
      if (Math.abs(dx) ** n + Math.abs(dy) ** n > 1) continue
      if (s.cut) { g[y][x] = null; continue }
      const nx = Math.sign(dx) * Math.abs(dx) ** (n - 1), ny = Math.sign(dy) * Math.abs(dy) ** (n - 1)
      const nz = Math.sqrt(Math.max(.02, 1 - Math.min(1, nx * nx + ny * ny)))
      g[y][x] = { r: s.role ?? 0, nx, ny, nz }
    }
  }
  const out = Array.from({ length: N }, () => Array(N).fill('.'))
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = g[y][x]; if (!c) continue
    const k = KEYS[c.r]
    const diffuse = Math.max(0, c.nx * LIGHT[0] + c.ny * LIGHT[1] + c.nz * LIGHT[2])
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !g[y + b]?.[x + a])
    if (edge) { out[y][x] = diffuse > .45 ? k[6] : k[5]; continue }
    const rim = Math.max(0, c.nx * .7 + c.ny * .5) * Math.max(0, 1 - c.nz) ** 1.6   // cool light from behind, lower right
    const spec = Math.max(0, (c.nx * (LIGHT[0]) + c.ny * LIGHT[1] + c.nz * (LIGHT[2] + 1)) / Math.hypot(LIGHT[0], LIGHT[1], LIGHT[2] + 1)) ** 26
    const v = .22 + .72 * diffuse + rim * .75
    const t = Math.max(0, Math.min(3, Math.floor(v * 4 + (BAYER[y & 1][x & 1] / 4 - .375) * .28)))
    out[y][x] = spec > .55 && diffuse > .6 ? k[4] : [k[1], k[0], k[2], k[3]][t]
  }
  for (const [x, y, ch] of marks) if (x >= 0 && y >= 0 && x < N && y < N) out[y][x] = ch
  return out.map(r => r.join(''))
}
const pal = (c: [string, string?, string?, string?], extra: Record<string, string> = {}) => ({ ...ramp(c[0], KEYS[0]), ...ramp(c[1] ?? c[0], KEYS[1]), ...ramp(c[2] ?? c[0], KEYS[2]), ...ramp(c[3] ?? c[0], KEYS[3]), e: '#10224f', Q: '#ffffff', w: '#ffffff', p: '#ff9bb8', k: '#10224f', y: '#ffc933', r: '#ff6b81', c: '#9be7ff', g: '#6ee7a0', ...extra })

// Side views squeeze the body a little and show one eye; limbs swing with the step.
const SX = .8, side = (p: Pose) => p.view === 'side'
const X = (p: Pose, x: number) => side(p) ? CX + (x - CX) * SX : x
const bd = (p: Pose, s: Shape): Shape => ({ ...s, x: X(p, s.x), w: side(p) ? s.w * SX : s.w, y: s.y + p.dy })
const arms = (p: Pose, lx: number, rx: number, y: number, role: 0 | 1 | 2 | 3 = 0): Shape[] => {
  if (side(p)) return [{ x: CX + .5 + [2, 0, -2, 0][p.step], y: y + p.dy + .5, w: 1.4, h: 2.3, role }]
  const one = (x: number, a: number): Shape => ({ x, y: y + p.dy + (a < 0 ? -3.4 : a > 0 ? 1.6 : 0), w: 1.4, h: a < 0 ? 2.5 : 2, role })
  return [one(lx, p.arms[0]), one(rx, p.arms[1])]
}
const feet = (p: Pose, lx: number, rx: number, y: number, role: 0 | 1 | 2 | 3 = 0): Shape[] => {
  if (!side(p)) return [{ x: lx, y, w: 2.1, h: 1.2, role }, { x: rx, y, w: 2.1, h: 1.2, role }]
  const t = [[9.4, 14.6, 0, 0], [12, 12.6, 0, -1], [14.6, 9.4, 0, 0], [12.6, 12, -1, 0]][p.step]
  return [{ x: t[0], y: y + t[2], w: 2.1, h: 1.2, role }, { x: t[1], y: y + t[3], w: 2.1, h: 1.2, role }]
}
// Eyes are 2 wide: the left at ex, the right mirrored at 22 - ex (gap = 22 - 2 * ex); a mouth 4 wide at mx = 10 sits on the middle.
function face(p: Pose, ex: number, ey: number, mx: number, my: number, bl?: number, mouth = true): Mark[] {
  const gap = 22 - 2 * ex, y = ey + p.dy, m: Mark[] = []
  const xs = side(p) ? [ex + gap + 1] : [ex, ex + gap]
  xs.forEach((x, i) => {
    switch (p.eyes) {
      case 'open': m.push([x, y, 'e'], [x + 1, y, 'e'], [x, y + 1, 'e'], [x + 1, y + 1, 'e'], [x, y + 2, 'e'], [x + 1, y + 2, 'e'], [x, y, 'Q']); break
      case 'wide': m.push([x, y - 1, 'e'], [x + 1, y - 1, 'e'], [x, y, 'e'], [x + 1, y, 'e'], [x, y + 1, 'e'], [x + 1, y + 1, 'e'], [x, y + 2, 'e'], [x + 1, y + 2, 'e'], [x, y - 1, 'Q']); break
      case 'down': m.push([x, y + 1, 'e'], [x + 1, y + 1, 'e'], [x, y + 2, 'e'], [x + 1, y + 2, 'e'], [x, y + 1, 'Q']); break
      case 'blink': case 'closed': m.push([x, y + 2, 'e'], [x + 1, y + 2, 'e']); break
      case 'happy': m.push([x, y + 2, 'e'], [x + 1, y + 1, 'e'], [x + 2, y + 2, 'e']); break
      case 'sad': m.push([x, y + 1, 'e'], [x + 1, y + 1, 'e'], [x, y + 2, 'e'], [x + 1, y + 2, 'e'], [x, y + 1, 'Q'], ...((i === xs.length - 1 && !side(p) ? [[x, y - 1, 'k'], [x + 1, y, 'k']] : [[x + 1, y - 1, 'k'], [x, y, 'k']]) as Mark[])); break
    }
  })
  const mxx = side(p) ? mx + 3 : mx, myy = my + p.dy
  if (mouth) switch (p.mouth) {
    case 'smile': m.push([mxx, myy, 'k'], [mxx + 1, myy + 1, 'k'], [mxx + 2, myy + 1, 'k'], [mxx + 3, myy, 'k']); break
    case 'open': m.push([mxx + 1, myy, 'k'], [mxx + 2, myy, 'k'], [mxx + 1, myy + 1, 'r'], [mxx + 2, myy + 1, 'r']); break
    case 'o': m.push([mxx + 1, myy, 'k'], [mxx + 2, myy, 'k'], [mxx + 1, myy + 1, 'k'], [mxx + 2, myy + 1, 'k']); break
    case 'flat': m.push([mxx + 1, myy, 'k'], [mxx + 2, myy, 'k']); break
    case 'frown': m.push([mxx, myy + 1, 'k'], [mxx + 1, myy, 'k'], [mxx + 2, myy, 'k'], [mxx + 3, myy + 1, 'k']); break
  }
  if (bl !== undefined && p.eyes !== 'sad') { const by = (my + p.dy) - 1; if (!side(p)) m.push([bl, by, 'p'], [bl + 1, by, 'p']); m.push([22 - bl, by, 'p'], [23 - bl, by, 'p']) }
  return m
}

const wob = (p: Pose, i: number, a = .5) => ((p.tick + i) % 2 ? a : -a)

export const PETS: PetDef[] = [
  { id: 'orbie', name: 'Orbie', blurb: 'The Corva companion, a little water sprite.', pal: pal(['#2f8dff', '#9fc8ff', '#e8fbff', '#ff9f43']), draw: p => sprite(
    [bd(p, { x: CX, y: 5.2, w: .6, h: 1.8, role: 1 }), bd(p, { x: CX, y: 3.1, w: 1.5, h: 1.5, role: 2 }), bd(p, { x: CX, y: 13.4, w: 8.4, h: 8.2 }), ...arms(p, 3.4, 20.6, 14.4, 1), ...feet(p, 8.4, 15.6, 22.2, 1)],
    [...face(p, 8, 11, 10, 16, 5), ...(p.tick % 2 ? [[CX, 2 + p.dy, 'Q'] as Mark] : [])]) },
  { id: 'drip', name: 'Drip', blurb: 'A calm droplet for focused days.', pal: pal(['#38b6ff', '#8fdcff', '#e8fbff']), draw: p => sprite(
    [bd(p, { x: CX + wob(p, 0, .5), y: 4.4, w: 1.6, h: 3 }), bd(p, { x: CX, y: 9.4, w: 4.2, h: 4.4 }), bd(p, { x: CX, y: 16, w: 7.6, h: 6.6 }), ...arms(p, 4.4, 19.6, 16.4, 1), ...feet(p, 9, 15, 22.2, 1)],
    face(p, 8, 13, 10, 18, 6)) },
  { id: 'floe', name: 'Floe', blurb: 'A tiny ice cube with big feelings.', pal: pal(['#7fd6ff', '#cdf3ff', '#ffffff', '#4fb0e8']), draw: p => sprite(
    [bd(p, { x: 8.2, y: 6.6, w: 1.7, h: 3.4, role: 1 }), bd(p, { x: CX, y: 5, w: 2, h: 4.2, role: 1 }), bd(p, { x: 15.8, y: 6.6, w: 1.7, h: 3.4, role: 1 }), bd(p, { k: 'r', x: CX, y: 15.2, w: 7.4, h: 6.6 }), bd(p, { x: CX, y: 10.2, w: 7, h: 1.8, role: 2 }),
      ...arms(p, 4, 20, 16.4), ...feet(p, 9, 15, 22.4, 3)],
    [...face(p, 8, 13, 10, 18, 5), ...(p.tick % 2 ? [[6, 14 + p.dy, 'Q'], [17, 19 + p.dy, 'Q']] : [[17, 13 + p.dy, 'Q'], [6, 19 + p.dy, 'Q']]) as Mark[]]) },
  { id: 'axo', name: 'Axo', blurb: 'A cheerful axolotl from glacier water.', pal: pal(['#9ee6ff', '#2fd0c9', '#ffffff']), draw: p => sprite(
    [...[0, 1, 2].flatMap(i => [bd(p, { x: 3.6, y: 8.8 + i * 2.5 + wob(p, i, .4), w: 2.6, h: 1.15, role: 1 }), bd(p, { x: 20.4, y: 8.8 + i * 2.5 + wob(p, i + 1, .4), w: 2.6, h: 1.15, role: 1 })]),
      bd(p, { x: CX, y: 14.2, w: 7.6, h: 7.2 }), bd(p, { x: CX, y: 18, w: 4.6, h: 3.4, role: 2 }), ...arms(p, 4.8, 19.2, 17.4), ...feet(p, 8.4, 15.6, 22.2)],
    face(p, 7, 10, 10, 15, 4)) },
  { id: 'pengu', name: 'Pengu', blurb: 'A scarf-wearing ice penguin.', pal: pal(['#2d5fb8', '#59d0ff', '#f2fbff', '#ff9f43']), draw: p => sprite(
    [bd(p, { x: CX, y: 14.6, w: 6.6, h: 7.4 }), bd(p, { x: CX, y: 16.4, w: 4.2, h: 5.4, role: 2 }), bd(p, { x: CX, y: 10.6, w: 4.7, h: 3.3, role: 2 }), bd(p, { x: CX, y: 13.6, w: 5.9, h: 1.3, role: 1 }), bd(p, { x: 7.4, y: 15.4, w: 1.7, h: 1.2, role: 1 }),
      bd(p, { x: CX, y: 12, w: 1.3, h: .9, role: 3 }), ...arms(p, 4.4, 19.6, 15.4), ...feet(p, 9, 15, 22.4, 3)],
    face(p, 9, 8, 10, 0, undefined, false)) },
  { id: 'jelly', name: 'Jelly', blurb: 'A drifting jellyfish that glows while you work.', pal: pal(['#7ad7ff', '#3fb4f5', '#e8fbff']), draw: p => sprite(
    [...[8.4, 10.8, 13.2, 15.6].flatMap((x, i) => Array.from({ length: 6 }, (_, k): Shape => ({ x: X(p, x) + Math.sin((p.tick * 1.1 + i + k * .8)) * .9 - (side(p) ? k * .45 : 0), y: 15.2 + k * 1.25 + p.dy, w: .6, h: .8, role: 1 }))),
      bd(p, { x: CX, y: 10, w: 7.6, h: 6 }), bd(p, { x: CX, y: 8.6, w: 5.2, h: 3.2, role: 2 })],
    [...face(p, 8, 9, 10, 13, 5), [9, 6 + p.dy, 'Q'], [14, 7 + p.dy, 'Q']]) },
  { id: 'snowl', name: 'Snowl', blurb: 'A snowy owl with crystal tufts.', pal: pal(['#dff0ff', '#6fa8f5', '#ffffff', '#ffb02e']), draw: p => sprite(
    [bd(p, { x: 7.4, y: 5.6, w: 1.9, h: 3.4, role: 1 }), bd(p, { x: 16.6, y: 5.6, w: 1.9, h: 3.4, role: 1 }), bd(p, { x: CX, y: 13.8, w: 7.4, h: 7.8 }), bd(p, { x: CX, y: 17.4, w: 4.4, h: 4.2, role: 2 }),
      bd(p, { x: 8.7, y: 10.8, w: 3.3, h: 3.3, role: 2 }), bd(p, { x: 15.3, y: 10.8, w: 3.3, h: 3.3, role: 2 }),
      bd(p, { x: CX, y: 14, w: 1, h: 1.2, role: 3 }), ...arms(p, 3.6, 20.4, 14.6, 1), ...feet(p, 9, 15, 22.4, 3)],
    [...face(p, 8, 9, 0, 0, undefined, false), ...[[10, 17], [12, 18], [14, 17], [11, 20], [13, 20]].map(([x, y]): Mark => [x, y + p.dy, 'M'])]) },
  { id: 'mist', name: 'Mist', blurb: 'A little frost cloud with snowflakes.', pal: pal(['#cfe6ff', '#8cc8ff', '#ffffff']), draw: p => sprite(
    [bd(p, { x: 8.2, y: 8.8, w: 3.8, h: 3.6 }), bd(p, { x: 15.8, y: 8.8, w: 3.8, h: 3.6 }), bd(p, { x: CX, y: 11.4, w: 7.2, h: 5.2 }), bd(p, { x: 6.8, y: 14, w: 3.4, h: 3.2 }), bd(p, { x: 17.2, y: 14, w: 3.4, h: 3.2 }), bd(p, { x: CX, y: 16, w: 8.4, h: 4.8 }),
      ...(p.tick % 2 ? [7.2, 12, 16.8] : [5.4, 9.6, 14.4, 18.6]).map(x => bd(p, { x, y: 20.8, w: 1.7, h: 2.3, cut: true })), ...arms(p, 3, 21, 15.4, 1)],
    [...face(p, 8, 11, 10, 16, 5), ...[[3, 5], [20, 7], [4, 19], [19, 18], [8, 3], [16, 3]].filter((_, i) => (i + p.tick) % 3 === 0).map(([x, y]): Mark => [x, y, 'Q'])]) },
]

export const petOf = (id: string) => PETS.find(p => p.id === id)
export const currentPet = () => { const v = store('corva-pet', 'orbie'); return v === 'none' || PETS.some(x => x.id === v) ? v : 'orbie' }
export const setPet = (id: string) => { keep('corva-pet', id); dispatchEvent(new Event('corva-pet')) }
/** The chosen pet's id, kept in step across windows. */
export function usePetId() {
  const [id, set] = useState(currentPet())
  useEffect(() => { const f = () => set(currentPet()); addEventListener('corva-pet', f); addEventListener('storage', f); return () => { removeEventListener('corva-pet', f); removeEventListener('storage', f) } }, [])
  return id
}

/** The pet's state is shared through storage so the floating window follows what the app and the ask bar are doing. */
export const shareState = (s: PetState) => keep('corva-pet-state', s)
export const floatOn = () => store('corva-pet-float', 'on') === 'on'
/** Show or hide the floating pet window to match your choice. */
export async function syncPetWindow(id: string) {
  if (!native) return
  const { invoke } = await import('@tauri-apps/api/core')
  await invoke('pet_show', { show: id !== 'none' && floatOn() }).catch(() => {})
}

/** How each state plays: poses held for a number of milliseconds, looped. */
const BASE: Pose = { dy: 0, arms: [0, 0], eyes: 'open', mouth: 'smile', tick: 0, step: 0, view: 'front' }
const SEQ: Record<PetState, [Partial<Pose>, number][]> = {
  idle: [[{}, 620], [{ dy: 1 }, 620], [{}, 620], [{ dy: 1, eyes: 'blink' }, 130], [{ dy: 1 }, 500]],
  busy: [[{ arms: [-1, 1], eyes: 'down', mouth: 'flat' }, 170], [{ arms: [1, -1], eyes: 'down', mouth: 'flat', dy: 1 }, 170]],
  listen: [[{ eyes: 'wide', mouth: 'o' }, 320], [{ eyes: 'wide', mouth: 'o', dy: 1 }, 320]],
  ask: [[{ eyes: 'wide', mouth: 'o', arms: [0, -1] }, 520], [{ eyes: 'wide', mouth: 'o', arms: [0, -1], dy: 1 }, 520]],
  done: [[{ eyes: 'happy', mouth: 'open', arms: [-1, -1] }, 260], [{ eyes: 'happy', mouth: 'open', arms: [-1, -1], dy: 1 }, 260]],
  error: [[{ eyes: 'sad', mouth: 'frown', arms: [1, 1] }, 420], [{ eyes: 'sad', mouth: 'frown', arms: [1, 1], dy: 1 }, 420]],
  off: [[{ eyes: 'closed', mouth: 'flat' }, 1000]],
  sleep: [[{ eyes: 'closed', mouth: 'flat', sleepy: true }, 1300], [{ eyes: 'closed', mouth: 'flat', sleepy: true, dy: 1 }, 1300]],
  walk: [[{ view: 'side', step: 0 }, 150], [{ view: 'side', step: 1, dy: 1 }, 150], [{ view: 'side', step: 2 }, 150], [{ view: 'side', step: 3, dy: 1 }, 150]],
}
const cache = new Map<string, string[]>()
export const frame = (pet: PetDef, pose: Pose) => { const k = pet.id + JSON.stringify(pose); let r = cache.get(k); if (!r) { r = pet.draw(pose); cache.set(k, r) } return r }

/** Draws a pixel grid as crisp rectangles, joining runs of the same colour. */
export function Sprite({ rows, pal: colours, look }: { rows: string[]; pal: Record<string, string>; look?: [number, number] }) {
  const runs = (eyes: boolean) => rows.flatMap((row, y) => { const out: React.ReactElement[] = []; let i = 0
    while (i < row.length) { const ch = row[i]; const isEye = ch === 'e' || ch === 'Q'; let j = i + 1
      while (j < row.length && row[j] === ch) j++
      if (ch !== '.' && isEye === eyes) out.push(<rect key={`${y}-${i}`} x={i} y={y} width={j - i} height={1} fill={colours[ch] ?? '#000'} />)
      i = j }
    return out })
  return <svg className="body" viewBox={`0 0 ${N} ${N}`} shapeRendering="crispEdges">
    <g>{runs(false)}</g><g className="eyes" style={look ? { translate: `${look[0]}px ${look[1]}px` } : undefined}>{runs(true)}</g>
  </svg>
}

/** One pet, with a ground shadow. `state` picks which frames play; sizes that are a multiple of 20 keep the pixels square. */
export function Pet({ pet, state = 'idle', size = 72, label, face: facing, look }: { pet: PetDef; state?: PetState; size?: number; label?: string; face?: 'left' | 'right'; look?: [number, number] }) {
  const seq = SEQ[state] ?? SEQ.idle
  const [i, setI] = useState(0); const [tick, setTick] = useState(0)
  useEffect(() => {
    setI(0); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return
    let t = 0; const run = (n: number) => { t = window.setTimeout(() => { const nx = (n + 1) % seq.length; setI(nx); run(nx) }, seq[n][1]) }; run(0)
    const k = window.setInterval(() => setTick(x => x + 1), state === 'busy' ? 160 : 260)
    return () => { clearTimeout(t); clearInterval(k) }
  }, [state])
  const pose: Pose = { ...BASE, ...seq[i % seq.length][0], tick: tick % 8 }
  return <span className="pet" data-state={state} data-face={facing} style={{ width: size, height: size * 1.25 }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <i className="shadow" />
    <Sprite rows={frame(pet, pose)} pal={pet.pal} look={look} />
    {state === 'busy' && <b className="tag dots" aria-hidden><i /><i /><i /></b>}
    {state === 'ask' && <b className="tag q" aria-hidden>?</b>}
    {state === 'done' && <b className="tag ok" aria-hidden><Icon name="check" size={12} /></b>}
    {state === 'listen' && <b className="tag ring" aria-hidden><i /><i /></b>}
    {state === 'error' && <b className="tag bang" aria-hidden>!</b>}
    {state === 'sleep' && <b className="tag zzz" aria-hidden><i>z</i><i>z</i><i>z</i></b>}
  </span>
}

/** Every pose of every pet on one page, for checking the art. Development only. */
export function PetSheet() {
  const poses: [string, Partial<Pose>][] = [['idle', {}], ['breathe', { dy: 1 }], ['blink', { eyes: 'blink' }], ['type', { arms: [-1, 1], eyes: 'down', mouth: 'flat' }], ['ask', { eyes: 'wide', mouth: 'o', arms: [0, -1] }], ['done', { eyes: 'happy', mouth: 'open', arms: [-1, -1] }], ['error', { eyes: 'sad', mouth: 'frown', arms: [1, 1] }], ['sleep', { eyes: 'closed', mouth: 'flat', sleepy: true }], ['walk 0', { view: 'side', step: 0 }], ['walk 1', { view: 'side', step: 1, dy: 1 }], ['walk 2', { view: 'side', step: 2 }]]
  return <div style={{ padding: 16, background: '#fff', minHeight: '100vh' }}>{PETS.map(pet => <div key={pet.id} style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
    {poses.map(([n, o]) => <div key={n} style={{ width: 100, textAlign: 'center', font: '10px system-ui', color: '#666' }}><div style={{ width: 96, height: 96, margin: '0 auto', position: 'relative' }}><Sprite rows={frame(pet, { ...BASE, ...o, tick: 0 })} pal={pet.pal} /></div>{n}</div>)}</div>)}</div>
}

/** The Mini: the lightweight pill (compose, voice, expand) shown when no pet is chosen. */
export function MiniPill() {
  return <span className="minipill" aria-hidden><Icon name="edit" size={15} /><i /><Icon name="mic" size={15} /><i /><Icon name="arrowdown" size={15} /></span>
}

/** Settings page: pick a Mini or a pet. */
export function PetsPane() {
  const cur = usePetId()
  const [wave, setWave] = useState(''); const [demo, setDemo] = useState<PetState>('idle'); const [float, setFloat] = useState(floatOn())
  const pick = (id: string) => { setPet(id); void syncPetWindow(id); setWave(id); setTimeout(() => setWave(''), 900) }
  const STATES: [PetState, string][] = [['idle', 'Idle'], ['busy', 'Working'], ['listen', 'Listening'], ['ask', 'Asking'], ['done', 'Done'], ['error', 'Error'], ['off', 'Offline'], ['walk', 'Walking'], ['sleep', 'Sleeping']]
  return <><div className="petgrid" role="radiogroup" aria-label="Mini and pets">
    <button type="button" role="radio" aria-checked={cur === 'none'} className="petcard" onClick={() => pick('none')}><span className="stage"><MiniPill /></span><b>None</b><small>The lightweight Mini, just the pill.</small></button>
    {PETS.map(p => <button key={p.id} type="button" role="radio" aria-checked={cur === p.id} className="petcard" onClick={() => pick(p.id)}>
      <span className="stage"><Pet pet={p} size={72} state={wave === p.id ? 'done' : cur === p.id ? demo : 'idle'} /></span><b>{p.name}</b><small>{p.blurb}</small></button>)}
  </div>
  {native && <div className="row2 petfloat"><div><b>Float on the desktop</b><small>Keep your pet above every app. Drag it anywhere on the screen.</small></div><Switch label="Float on the desktop" checked={float} onChange={v => { setFloat(v); keep('corva-pet-float', v ? 'on' : 'off'); void syncPetWindow(cur) }} /></div>}
  <div className="petdemo"><span>Preview how your pet moves</span><div className="k-seg" role="group" aria-label="Pet state">{STATES.map(([k, l]) => <button key={k} type="button" aria-pressed={demo === k} className={demo === k ? 'on' : ''} onClick={() => { setDemo(k); if (k === 'done' || k === 'error') setTimeout(() => setDemo('idle'), 2600) }}>{l}</button>)}</div></div></>
}

/** The Mini floating at the right edge of the window: your pet, or nothing. It hops when you click it. */
export function FloatingPet({ state }: { state: PetState }) {
  const id = usePetId(); const pet = petOf(id); const [hop, setHop] = useState(false)
  if (!pet || native) return null
  return <button type="button" className="floatpet" aria-label={`${pet.name}, your Mini`} onClick={() => { setHop(true); setTimeout(() => setHop(false), 700) }}>
    <Pet pet={pet} state={hop ? 'done' : state} size={96} />
  </button>
}

/** The floating pet window: just the pet, draggable anywhere on the screen. Click it and it hops. While Corva is idle it
 *  strolls along the screen now and then, and curls up to sleep when left alone; any touch or news wakes it. Hover it for
 *  the pill (compose and talk); right-click for Settings and Hide Mini; its eyes follow your cursor. */
const SIZES = { base: [132, 160], pill: [132, 214], ask: [372, 214] } as const
export function PetWindow() {
  const id = usePetId(); const pet = petOf(id)
  const [state, setState] = useState<PetState>(() => store('corva-pet-state', 'idle') as PetState); const [hop, setHop] = useState(false)
  const [mode, setMode] = useState<'walk' | 'sleep' | null>(null); const [face, setFace] = useState<'left' | 'right'>('right')
  const [panel, setPanel] = useState<'base' | 'pill' | 'ask'>('base'); const [text, setText] = useState(''); const [look, setLook] = useState<[number, number]>([0, 0])
  const live = useRef({ state, mode, dragging: false, last: Date.now(), walkId: 0, panel: 'base' as 'base' | 'pill' | 'ask', leave: 0 })
  live.current.state = state; live.current.mode = mode; live.current.panel = panel
  const field = useRef<HTMLInputElement>(null)
  const wake = () => { live.current.last = Date.now(); live.current.walkId++; setMode(null) }
  const call = async (cmd: string, args?: Record<string, unknown>) => { const { invoke } = await import('@tauri-apps/api/core'); return invoke(cmd, args) }
  const show = (to: 'base' | 'pill' | 'ask') => { if (live.current.panel === to) return; live.current.panel = to; setPanel(to); void call('pet_resize', { width: SIZES[to][0], height: SIZES[to][1] }) }
  const theme = () => { const t = store('corva-theme', 'system'); const d = document.documentElement.dataset; d.theme = t === 'system' ? (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light') : t; for (const [k, v] of [['accent', 'blue'], ['haze', 'soft'], ['density', 'compact']]) d[k] = store(`corva-${k}`, v) }
  useEffect(() => {
    document.getElementById('intro')?.remove(); document.documentElement.classList.add('petwin'); theme()
    const f = () => { setState(store('corva-pet-state', 'idle') as PetState); theme(); wake() }; addEventListener('storage', f)
    let off = () => {}; let timer = 0; let gaze = 0
    void (async () => {
      const w = await import('@tauri-apps/api/window'); const win = w.getCurrentWindow()
      try { const saved = JSON.parse(store('corva-pet-pos', 'null')); if (saved) await win.setPosition(new w.PhysicalPosition(saved.x, saved.y)) } catch { /* first run */ }
      off = await win.onMoved(e => keep('corva-pet-pos', JSON.stringify({ x: e.payload.x, y: e.payload.y })))
      // The eyes follow the cursor, a pixel at a time.
      gaze = window.setInterval(async () => {
        const L = live.current; if (L.mode === 'sleep' || L.state !== 'idle') { setLook(l => l[0] || l[1] ? [0, 0] : l); return }
        try {
          const c = await w.cursorPosition(), p = await win.outerPosition(); const k = devicePixelRatio
          const dx = c.x - (p.x + 66 * k), dy = c.y - (p.y + 70 * k)
          const nx = Math.abs(dx) > 70 * k ? Math.sign(dx) : 0, ny = Math.abs(dy) > 110 * k ? Math.sign(dy) : 0
          setLook(l => l[0] === nx && l[1] === ny ? l : [nx, ny])
        } catch { /* cursor unavailable */ }
      }, 160)
      // Every few seconds decide: stroll somewhere, nap, or stay put.
      const walk = async () => {
        const L = live.current; const id = ++L.walkId
        const mon = await w.currentMonitor(); const size = await win.outerSize(); const from = await win.outerPosition(); if (!mon) return
        const lo = mon.position.x, hi = mon.position.x + mon.size.width - size.width
        const dist = (160 + Math.random() * 520) * devicePixelRatio * (Math.random() < .5 ? -1 : 1)
        const to = Math.min(hi, Math.max(lo, from.x + dist)); if (Math.abs(to - from.x) < 40) return
        setFace(to < from.x ? 'left' : 'right'); setMode('walk')
        const speed = 64 * devicePixelRatio, t0 = performance.now(), total = Math.abs(to - from.x) / speed * 1000
        await new Promise<void>(done => {
          const step = (now: number) => {
            if (L.walkId !== id || L.dragging || L.panel !== 'base') return done()
            const k = Math.min(1, (now - t0) / total)
            void win.setPosition(new w.PhysicalPosition(Math.round(from.x + (to - from.x) * k), from.y))
            k < 1 ? requestAnimationFrame(step) : done()
          }
          requestAnimationFrame(step)
        })
        if (L.walkId === id) setMode(null)
      }
      const tick = () => {
        const L = live.current
        if (L.state === 'idle' && !L.dragging && L.mode !== 'walk' && L.panel === 'base') {
          if (Date.now() - L.last > 45000) { if (L.mode !== 'sleep') setMode('sleep') }
          else if (L.mode !== 'sleep' && Math.random() < .55) void walk()
        }
        timer = window.setTimeout(tick, 7000 + Math.random() * 7000)
      }
      timer = window.setTimeout(tick, 9000)
    })()
    return () => { removeEventListener('storage', f); off(); clearTimeout(timer); clearInterval(gaze) }
  }, [])
  if (!pet) return null
  // Dragging moves the window itself, so the pet can go anywhere on the screen, over any app.
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    const el = e.currentTarget; el.setPointerCapture(e.pointerId); wake()
    let dx = 0, dy = 0, shown = 0; let dragged = false; let origin: { x: number; y: number } | null = null
    const ready = import('@tauri-apps/api/window').then(async w => { const win = w.getCurrentWindow(); const p = await win.outerPosition(); origin = { x: p.x, y: p.y }; return { w, win } })
    const move = (m: PointerEvent) => {
      dx += m.movementX; dy += m.movementY
      if (!dragged && Math.hypot(dx, dy) > 3) { dragged = true; live.current.dragging = true }
      if (dragged) { const at = ++shown; void ready.then(({ w, win }) => { if (origin && at === shown) void win.setPosition(new w.PhysicalPosition(Math.round(origin.x + dx * devicePixelRatio), Math.round(origin.y + dy * devicePixelRatio))) }) }
    }
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); live.current.dragging = false; live.current.last = Date.now(); if (!dragged) { setHop(true); setTimeout(() => setHop(false), 800) } }
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
  }
  const enter = () => { clearTimeout(live.current.leave); wake(); if (live.current.panel === 'base') show('pill') }
  const leave = () => { clearTimeout(live.current.leave); live.current.leave = window.setTimeout(() => { if (live.current.panel === 'pill' || (live.current.panel === 'ask' && !text)) { show('base'); setText('') } }, 1400) }
  const open = () => { show('ask'); setTimeout(() => { void import('@tauri-apps/api/window').then(w => w.getCurrentWindow().setFocus()); field.current?.focus() }, 120) }
  const hand = (note: { t: string; text?: string }) => { keep('corva-pet-say', JSON.stringify(note)); void call('companion_show'); setText(''); show('base') }
  const menu = async (e: React.MouseEvent) => {
    e.preventDefault(); const { Menu } = await import('@tauri-apps/api/menu')
    const m = await Menu.new({ items: [
      { id: 'settings', text: 'Settings', action: () => { void import('@tauri-apps/api/event').then(ev => ev.emit('pet://settings')) } },
      { id: 'hide', text: 'Hide Mini', action: () => { keep('corva-pet-float', 'off'); void call('pet_show', { show: false }) } },
    ] })
    await m.popup()
  }
  const shown: PetState = hop ? 'done' : state !== 'idle' ? state : mode ?? 'idle'
  return <div className="petwin-root" onPointerEnter={enter} onPointerLeave={leave} onContextMenu={e => void menu(e)} data-panel={panel}>
    <div className="petwin-pet" onPointerDown={down} title={`${pet.name}. Drag me anywhere.`}><Pet pet={pet} size={120} state={shown} face={face} look={shown === 'idle' ? look : undefined} /></div>
    {panel === 'pill' && <div className="petpill" onPointerDown={e => e.stopPropagation()}>
      <button type="button" aria-label="New chat" title="New chat" onClick={open}><Icon name="edit" size={15} /></button><i />
      <button type="button" aria-label="Talk to Corva" title="Talk to Corva" onClick={() => hand({ t: 'talk' })}><Icon name="mic" size={15} /></button></div>}
    {panel === 'ask' && <form className="petask" onSubmit={e => { e.preventDefault(); const v = text.trim(); if (v) hand({ t: 'say', text: v }) }}>
      <span aria-hidden><Icon name="plus" size={15} /></span>
      <input ref={field} value={text} placeholder="Start new chat" aria-label="Start new chat" onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') { setText(''); show('base') } }} />
      <button type="submit" aria-label="Send" className={text.trim() ? 'on' : ''} disabled={!text.trim()}><span style={{ display: 'grid', transform: 'rotate(180deg)' }}><Icon name="arrowdown" size={15} /></span></button></form>}
  </div>
}
