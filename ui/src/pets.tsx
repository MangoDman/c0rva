// Minis and pets. A Mini is the small companion that floats at the edge of the window. Each pet is
// drawn here as a pixel grid (nothing is borrowed), and moves by what Corva is doing.
import { useEffect, useRef, useState } from 'react'
import { Icon, Switch } from './kit'
import { keep, store } from './store'
import { native } from './brain'

export type PetState = 'idle' | 'busy' | 'listen' | 'ask' | 'done' | 'error' | 'off' | 'walk' | 'sleep'
export interface PetDef { id: string; name: string; blurb: string; pal: Record<string, string>; rows: string[]; side?: string[] }

// Sprites are built from a few shapes, then shaded with a top-left light, outlined and given a face, so every pet is
// 24 pixels square with highlights, shadows and a dark edge. Roles pick a colour ramp: 0 body, 1 accent, 2 third.
const mix = (a: string, b: string, t: number) => { const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return '#' + [0, 1, 2].map(i => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t).toString(16).padStart(2, '0')).join('') }
const KEYS = ['hlmsdo', 'HLMSDO', 'tuvxyz']
const ramp = (c: string, k: string) => ({ [k[0]]: mix(c, '#ffffff', .62), [k[1]]: mix(c, '#ffffff', .28), [k[2]]: c, [k[3]]: mix(c, '#000000', .2), [k[4]]: mix(c, '#000000', .38), [k[5]]: mix(c, '#000000', .64) })
interface Shape { k?: 'e' | 'r'; x: number; y: number; w: number; h: number; role?: 0 | 1 | 2; cut?: boolean }
type Mark = [number, number, string]
const N = 24
function sprite(shapes: Shape[], marks: Mark[]): string[] {
  const g: ({ r: number; t: number } | null)[][] = Array.from({ length: N }, () => Array(N).fill(null))
  for (const s of shapes) {
    const n = s.k === 'r' ? 4 : 2
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = (x + .5 - s.x) / s.w, dy = (y + .5 - s.y) / s.h
      if (Math.abs(dx) ** n + Math.abs(dy) ** n <= 1) g[y][x] = s.cut ? null : { r: s.role ?? 0, t: -dx * .55 - dy * .8 }
    }
  }
  const out = Array.from({ length: N }, () => Array(N).fill('.'))
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = g[y][x]; if (!c) continue
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !g[y + b]?.[x + a])
    const k = KEYS[c.r]; out[y][x] = edge ? k[5] : c.t > .62 ? k[0] : c.t > .2 ? k[1] : c.t > -.25 ? k[2] : c.t > -.6 ? k[3] : k[4]
  }
  for (const [x, y, ch] of marks) if (x >= 0 && y >= 0 && x < N && y < N) out[y][x] = ch
  return out.map(r => r.join(''))
}
const eyes = (x: number, y: number): Mark[] => [[x, y, 'e'], [x + 1, y, 'e'], [x, y + 1, 'e'], [x + 1, y + 1, 'e'], [x, y + 2, 'e'], [x + 1, y + 2, 'e'], [x, y, 'Q']]
const blush = (x: number, y: number): Mark[] => [[x, y, 'p'], [x + 1, y, 'p']]
const smile = (x: number, y: number): Mark[] => [[x, y, 'k'], [x + 1, y + 1, 'k'], [x + 2, y + 1, 'k'], [x + 3, y, 'k']]
const pal = (c: [string, string?, string?], extra: Record<string, string> = {}) => ({ ...ramp(c[0], KEYS[0]), ...ramp(c[1] ?? c[0], KEYS[1]), ...ramp(c[2] ?? c[0], KEYS[2]), e: '#1b1530', W: '#ffffff', Q: '#ffffff', w: '#ffffff', p: '#ff8fab', k: '#3a1a2a', y: '#ffc933', ...extra })

export const PETS: PetDef[] = [
  { id: 'orbie', name: 'Orbie', blurb: 'The Corva companion.', pal: pal(['#2f8dff']), rows: sprite(
    [{ x: 12, y: 13, w: 9.5, h: 9.5 }],
    [...eyes(8, 11), ...eyes(14, 11), ...smile(10, 16), ...blush(5, 15), ...blush(17, 15), [6, 8, 'W'], [7, 7, 'W'], [8, 6, 'W'], [6, 9, 'W']]) },
  { id: 'drip', name: 'Drip', blurb: 'A calm companion for focused days.', pal: pal(['#38b6ff']), rows: sprite(
    [{ x: 12, y: 4.5, w: 1.7, h: 3.4 }, { x: 12, y: 9.5, w: 4.8, h: 5 }, { x: 12, y: 15, w: 8.3, h: 7.6 }],
    [...eyes(8, 13), ...eyes(14, 13), ...smile(10, 17), ...blush(5, 16), ...blush(17, 16), [6, 11, 'W'], [6, 12, 'W'], [7, 10, 'W']]) },
  { id: 'ember', name: 'Ember', blurb: 'Quick energy for fast tasks.', pal: pal(['#ffb36b', '#ff5a2a', '#ffd23f']), rows: sprite(
    [{ x: 12, y: 16, w: 8, h: 6 }, { x: 12, y: 6.5, w: 4.2, h: 6.5, role: 1 }, { x: 7.5, y: 9, w: 2.6, h: 4.5, role: 1 }, { x: 16.5, y: 9, w: 2.6, h: 4.5, role: 1 }, { x: 12, y: 8.5, w: 2.2, h: 3.6, role: 2 },
      { x: 8, y: 22, w: 2.6, h: 1.4 }, { x: 16, y: 22, w: 2.6, h: 1.4 }],
    [...eyes(8, 14), ...eyes(14, 14), ...smile(10, 18), ...blush(5, 17), ...blush(17, 17)]) },
  { id: 'owlet', name: 'Owlet', blurb: 'A sharp-eyed owl for careful work.', pal: pal(['#b9783a', '#8a5222', '#f2d6a2']), rows: sprite(
    [{ x: 6, y: 4.5, w: 2, h: 3.4 }, { x: 18, y: 4.5, w: 2, h: 3.4 }, { x: 12, y: 13.5, w: 8.6, h: 8.6 }, { x: 3.8, y: 15, w: 2, h: 4.6, role: 1 }, { x: 20.2, y: 15, w: 2, h: 4.6, role: 1 },
      { x: 12, y: 17.8, w: 5.6, h: 5, role: 2 }, { x: 8.2, y: 10.5, w: 3.4, h: 3.4, role: 2 }, { x: 15.8, y: 10.5, w: 3.4, h: 3.4, role: 2 }],
    [[8, 10, 'e'], [9, 10, 'e'], [8, 11, 'e'], [9, 11, 'e'], [8, 12, 'e'], [9, 12, 'e'], [8, 10, 'Q'], [15, 10, 'e'], [16, 10, 'e'], [15, 11, 'e'], [16, 11, 'e'], [15, 12, 'e'], [16, 12, 'e'], [15, 10, 'Q'],
      [11, 13, 'y'], [12, 13, 'y'], [11, 14, 'y'], [12, 14, 'y'],
      [9, 17, 'x'], [10, 18, 'x'], [11, 17, 'x'], [12, 18, 'x'], [13, 17, 'x'], [14, 18, 'x'], [9, 20, 'x'], [10, 21, 'x'], [11, 20, 'x'], [12, 21, 'x'], [13, 20, 'x'], [14, 21, 'x'],
      [8, 22, 'y'], [9, 22, 'y'], [10, 22, 'y'], [14, 22, 'y'], [15, 22, 'y'], [16, 22, 'y']]) },
  { id: 'pebble', name: 'Pebble', blurb: 'A steady rock for big jobs.', pal: pal(['#9b8672', '#5fb04a', '#6e5c4b']), rows: sprite(
    [{ x: 12, y: 15, w: 10.5, h: 7.5 }, { x: 12, y: 9, w: 6.8, h: 2.4, role: 1 }, { x: 12, y: 5, w: 0.9, h: 2.4, role: 1 }, { x: 14.6, y: 3.6, w: 2.2, h: 1.1, role: 1 }, { x: 9.4, y: 4.6, w: 1.9, h: 1, role: 1 },
      { x: 7, y: 22, w: 2.6, h: 1.2, role: 2 }, { x: 17, y: 22, w: 2.6, h: 1.2, role: 2 }],
    [...eyes(8, 13), ...eyes(14, 13), [11, 18, 'k'], [12, 18, 'k'], ...blush(5, 17), ...blush(17, 17), [18, 12, 'd'], [19, 13, 'd'], [18, 14, 'd'], [5, 20, 'd'], [6, 20, 'd'], [4, 12, 'h'], [5, 11, 'h']]) },
  { id: 'sprout', name: 'Sprout', blurb: 'Small green shoots for new ideas.', pal: pal(['#f0e4b4', '#5fb04a', '#8a6a3a']), rows: sprite(
    [{ x: 12, y: 16.5, w: 7.2, h: 6.5 }, { x: 12, y: 9.5, w: 0.8, h: 3, role: 2 }, { x: 8, y: 7.5, w: 3.6, h: 2.1, role: 1 }, { x: 16.2, y: 5.8, w: 3.6, h: 2.1, role: 1 }, { x: 12, y: 6, w: 1.5, h: 1.5, role: 1 },
      { x: 9, y: 22.5, w: 2, h: 1, role: 2 }, { x: 15, y: 22.5, w: 2, h: 1, role: 2 }],
    [...eyes(9, 15), ...eyes(14, 15), ...smile(10, 19), ...blush(6, 18), ...blush(16, 18), [6, 7, 'W'], [7, 6, 'W']]) },
  { id: 'stack', name: 'Stack', blurb: 'A balanced stack for deep work.', pal: pal(['#59597a', '#4b86d6', '#ff6b6b'], { e: '#7dd3fc', k: '#7dd3fc' }), rows: sprite(
    [{ k: 'r', x: 12, y: 20.2, w: 9.5, h: 3.2 }, { k: 'r', x: 12, y: 14.6, w: 8.5, h: 3.2 }, { k: 'r', x: 12, y: 9, w: 7.5, h: 3.2 }, { x: 12, y: 4, w: 0.8, h: 2 }, { x: 12, y: 2.4, w: 1.6, h: 1.6, role: 2 }],
    [...eyes(9, 7), ...eyes(14, 7), [11, 11, 'k'], [12, 11, 'k'], [5, 14, 'W'], [18, 14, 'W'], [5, 20, 'W'], [18, 20, 'W'], [9, 14, 'y'], [11, 14, 'y'], [13, 14, 'y'], [9, 20, 'e'], [10, 20, 'e'], [11, 20, 'e'], [12, 20, 'e']]) },
  { id: 'glim', name: 'Glim', blurb: 'A small ghost of light.', pal: pal(['#dfe8ff'], { e: '#1d2a55' }), rows: sprite(
    [{ x: 12, y: 10.5, w: 8.6, h: 8.6 }, { k: 'r', x: 12, y: 16, w: 8.6, h: 5.8 }, { x: 3.6, y: 14, w: 1.7, h: 2.4 }, { x: 20.4, y: 14, w: 1.7, h: 2.4 },
      { x: 7.4, y: 22.2, w: 1.7, h: 1.5, cut: true }, { x: 12, y: 22.2, w: 1.7, h: 1.5, cut: true }, { x: 16.6, y: 22.2, w: 1.7, h: 1.5, cut: true }],
    [...eyes(8, 9), ...eyes(14, 9), [11, 14, 'k'], [12, 14, 'k'], [11, 15, 'k'], [12, 15, 'k'], ...blush(5, 13), ...blush(17, 13), [6, 6, 'W'], [7, 5, 'W']]) },
]

// Side views, facing right, used while a pet walks. The shared flip turns them to face left.
const SIDE: Record<string, string[]> = {
  orbie: sprite([{ x: 11, y: 13, w: 9, h: 9.5 }, { x: 8, y: 22, w: 2.4, h: 1.3 }, { x: 14.5, y: 22, w: 2.4, h: 1.3 }],
    [...eyes(14, 11), [16, 16, 'k'], [17, 16, 'k'], [18, 15, 'k'], ...blush(12, 15), [6, 8, 'W'], [7, 7, 'W'], [8, 6, 'W'], [5, 9, 'W']]),
  drip: sprite([{ x: 10, y: 4.5, w: 1.7, h: 3.4 }, { x: 10.8, y: 9.5, w: 4.5, h: 5 }, { x: 11.5, y: 15, w: 8, h: 7.6 }, { x: 8, y: 22.4, w: 2.2, h: 1.2 }, { x: 14.5, y: 22.4, w: 2.2, h: 1.2 }],
    [...eyes(14, 13), [16, 17, 'k'], [17, 17, 'k'], [18, 16, 'k'], ...blush(12, 16), [6, 12, 'W'], [6, 13, 'W'], [7, 11, 'W']]),
  ember: sprite([{ x: 11, y: 16, w: 7.5, h: 6 }, { x: 9, y: 6.5, w: 4, h: 6.5, role: 1 }, { x: 5.4, y: 10, w: 2.6, h: 4.2, role: 1 }, { x: 13.4, y: 8.5, w: 2.4, h: 4, role: 1 }, { x: 9, y: 8.5, w: 2.1, h: 3.6, role: 2 },
      { x: 8, y: 22, w: 2.4, h: 1.4 }, { x: 14.5, y: 22, w: 2.4, h: 1.4 }],
    [...eyes(14, 14), [16, 18, 'k'], [17, 18, 'k'], [18, 17, 'k'], ...blush(12, 17)]),
  owlet: sprite([{ x: 13.5, y: 4.5, w: 2, h: 3.4 }, { x: 4, y: 19, w: 2.4, h: 3, role: 1 }, { x: 11, y: 13.5, w: 7.6, h: 8.6 }, { x: 14.2, y: 17.6, w: 3.6, h: 4.6, role: 2 }, { x: 8, y: 15, w: 3.4, h: 5, role: 1 }, { x: 14.6, y: 10.5, w: 3.4, h: 3.4, role: 2 }],
    [[14, 10, 'e'], [15, 10, 'e'], [14, 11, 'e'], [15, 11, 'e'], [14, 12, 'e'], [15, 12, 'e'], [14, 10, 'Q'], [18, 12, 'y'], [19, 12, 'y'], [18, 13, 'y'], [19, 13, 'y'], [20, 13, 'y'],
      [8, 12, 'S'], [8, 15, 'S'], [9, 17, 'S'], [7, 18, 'S'], [13, 17, 'x'], [14, 18, 'x'], [15, 17, 'x'], [14, 20, 'x'], [15, 21, 'x'], [9, 22, 'y'], [10, 22, 'y'], [11, 22, 'y'], [14, 22, 'y'], [15, 22, 'y'], [16, 22, 'y']]),
  pebble: sprite([{ x: 11, y: 15, w: 9.6, h: 7.5 }, { x: 10.5, y: 9, w: 6.2, h: 2.4, role: 1 }, { x: 10.5, y: 5, w: 0.9, h: 2.4, role: 1 }, { x: 13, y: 3.6, w: 2.2, h: 1.1, role: 1 }, { x: 8, y: 4.6, w: 1.9, h: 1, role: 1 },
      { x: 7, y: 22, w: 2.6, h: 1.2, role: 2 }, { x: 15, y: 22, w: 2.6, h: 1.2, role: 2 }],
    [...eyes(15, 13), [18, 17, 'k'], [19, 17, 'k'], ...blush(13, 16), [17, 11, 'd'], [16, 12, 'd'], [5, 12, 'h'], [6, 11, 'h'], [5, 19, 'd'], [6, 19, 'd']]),
  sprout: sprite([{ x: 11, y: 16.5, w: 6.8, h: 6.5 }, { x: 11, y: 9.5, w: 0.8, h: 3, role: 2 }, { x: 7.2, y: 7, w: 3.6, h: 2, role: 1 }, { x: 14.6, y: 5.6, w: 3.2, h: 1.8, role: 1 }, { x: 11, y: 6, w: 1.5, h: 1.5, role: 1 },
      { x: 8.5, y: 22.5, w: 2, h: 1, role: 2 }, { x: 14, y: 22.5, w: 2, h: 1, role: 2 }],
    [...eyes(14, 15), [16, 19, 'k'], [17, 19, 'k'], [18, 18, 'k'], ...blush(12, 18), [6, 14, 'W'], [7, 13, 'W']]),
  stack: sprite([{ k: 'r', x: 11, y: 20.2, w: 7, h: 3.2 }, { k: 'r', x: 11.6, y: 14.6, w: 6.5, h: 3.2 }, { k: 'r', x: 12, y: 9, w: 6, h: 3.2 }, { x: 12, y: 4, w: 0.8, h: 2 }, { x: 12, y: 2.4, w: 1.6, h: 1.6, role: 2 }],
    [...eyes(14, 7), [16, 11, 'k'], [17, 11, 'k'], [7, 14, 'W'], [7, 20, 'W'], [10, 14, 'y'], [12, 14, 'y'], [9, 20, 'e'], [10, 20, 'e'], [11, 20, 'e']]),
  glim: sprite([{ x: 11, y: 10.5, w: 7.6, h: 8.6 }, { k: 'r', x: 11, y: 16, w: 7.6, h: 5.8 }, { x: 3.4, y: 17.6, w: 2.2, h: 1.6 }, { x: 17.4, y: 14.6, w: 1.7, h: 2.4 },
      { x: 6.6, y: 22.2, w: 1.6, h: 1.5, cut: true }, { x: 11, y: 22.2, w: 1.6, h: 1.5, cut: true }, { x: 15, y: 22.2, w: 1.5, h: 1.5, cut: true }],
    [...eyes(14, 9), [17, 14, 'k'], [18, 14, 'k'], ...blush(12, 13), [6, 6, 'W'], [7, 5, 'W']]),
}
PETS.forEach(p => { p.side = SIDE[p.id] })

export const petOf = (id: string) => PETS.find(p => p.id === id)
export const currentPet = () => store('corva-pet', 'orbie')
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

/** One pet, drawn crisp, with a ground shadow. `state` picks how it moves. */
export function Pet({ pet, state = 'idle', size = 64, label, face, look }: { pet: PetDef; state?: PetState; size?: number; label?: string; face?: 'left' | 'right'; look?: [number, number] }) {
  const rows = state === 'walk' && pet.side ? pet.side : pet.rows
  const h = rows.length, W = rows[0].length
  return <span className="pet" data-state={state} data-face={face} style={{ width: size, height: size * 1.25 }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <i className="shadow" />
    <svg className="body" viewBox={`0 0 ${W} ${h}`} shapeRendering="crispEdges">
      {(['body', 'eyes'] as const).map(layer => <g key={layer} className={layer === 'eyes' ? 'eyes' : undefined} style={layer === 'eyes' && look ? { translate: `${look[0]}px ${look[1]}px` } : undefined}>
        {rows.flatMap((row, y) => {
          const pad = Math.max(0, W - row.length), left = Math.floor(pad / 2)
          return [...row].map((ch, i) => { const isEye = ch === 'e' || ch === 'Q'; if (ch === '.' || ch === ' ' || isEye !== (layer === 'eyes')) return null
            return <rect key={`${y}-${i}`} className={isEye ? 'eye' : undefined} x={left + i} y={y} width={1} height={1} fill={pet.pal[ch] ?? '#000'} /> })
        })}
      </g>)}
    </svg>
    {state === 'busy' && <b className="tag dots" aria-hidden><i /><i /><i /></b>}
    {state === 'ask' && <b className="tag q" aria-hidden>?</b>}
    {state === 'done' && <b className="tag ok" aria-hidden><Icon name="check" size={12} /></b>}
    {state === 'listen' && <b className="tag ring" aria-hidden><i /><i /></b>}
    {state === 'error' && <b className="tag bang" aria-hidden>!</b>}
    {state === 'sleep' && <b className="tag zzz" aria-hidden><i>z</i><i>z</i><i>z</i></b>}
  </span>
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
      <span className="stage"><Pet pet={p} size={64} state={wave === p.id ? 'done' : cur === p.id ? demo : 'idle'} /></span><b>{p.name}</b><small>{p.blurb}</small></button>)}
  </div>
  {native && <div className="row2 petfloat"><div><b>Float on the desktop</b><small>Keep your pet above every app. Drag it anywhere on the screen.</small></div><Switch label="Float on the desktop" checked={float} onChange={v => { setFloat(v); keep('corva-pet-float', v ? 'on' : 'off'); void syncPetWindow(cur) }} /></div>}
  <div className="petdemo"><span>Preview how your pet moves</span><div className="k-seg" role="group" aria-label="Pet state">{STATES.map(([k, l]) => <button key={k} type="button" aria-pressed={demo === k} className={demo === k ? 'on' : ''} onClick={() => { setDemo(k); if (k === 'done' || k === 'error') setTimeout(() => setDemo('idle'), 2600) }}>{l}</button>)}</div></div></>
}

/** The Mini floating at the right edge of the window: your pet, or nothing. It hops when you click it. */
export function FloatingPet({ state }: { state: PetState }) {
  const id = usePetId(); const pet = petOf(id); const [hop, setHop] = useState(false)
  if (!pet || native) return null
  return <button type="button" className="floatpet" aria-label={`${pet.name}, your Mini`} onClick={() => { setHop(true); setTimeout(() => setHop(false), 700) }}>
    <Pet pet={pet} state={hop ? 'done' : state} size={72} />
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
    <div className="petwin-pet" onPointerDown={down} title={`${pet.name}. Drag me anywhere.`}><Pet pet={pet} size={116} state={shown} face={face} look={shown === 'idle' ? look : undefined} /></div>
    {panel === 'pill' && <div className="petpill" onPointerDown={e => e.stopPropagation()}>
      <button type="button" aria-label="New chat" title="New chat" onClick={open}><Icon name="edit" size={15} /></button><i />
      <button type="button" aria-label="Talk to Corva" title="Talk to Corva" onClick={() => hand({ t: 'talk' })}><Icon name="mic" size={15} /></button></div>}
    {panel === 'ask' && <form className="petask" onSubmit={e => { e.preventDefault(); const v = text.trim(); if (v) hand({ t: 'say', text: v }) }}>
      <span aria-hidden><Icon name="plus" size={15} /></span>
      <input ref={field} value={text} placeholder="Start new chat" aria-label="Start new chat" onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') { setText(''); show('base') } }} />
      <button type="submit" aria-label="Send" className={text.trim() ? 'on' : ''} disabled={!text.trim()}><span style={{ display: 'grid', transform: 'rotate(180deg)' }}><Icon name="arrowdown" size={15} /></span></button></form>}
  </div>
}
