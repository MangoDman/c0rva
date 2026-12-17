// Minis and pets. A Mini is the small companion that floats at the edge of the window. Each pet is
// drawn here as a pixel grid (nothing is borrowed), and moves by what Corva is doing.
import { useEffect, useState } from 'react'
import { Icon, Switch } from './kit'
import { keep, store } from './store'
import { native } from './brain'

export type PetState = 'idle' | 'busy' | 'listen' | 'ask' | 'done' | 'error' | 'off'
export interface PetDef { id: string; name: string; blurb: string; pal: Record<string, string>; rows: string[] }

const W = 14
export const PETS: PetDef[] = [
  { id: 'orbie', name: 'Orbie', blurb: 'The Corva companion.', pal: { o: '#0b3a8f', a: '#2f8dff', b: '#8fd3ff', w: '#ffffff', c: '#1565d8', e: '#0a1f4d', p: '#ffa6c1' }, rows: [
    '....oooooo....', '..oowwbbaaoo..', '.owwbbaaaaaao.', 'owbbaaaaaaaaco', 'obbaaaaaaaaaco', 'obaeaaaaaaeaco', 'obaeaaaaaaeaco', 'oaaaaaaaaaaaco', 'oapaaaaaaaapco', '.oaaaaaaaaacco.', '..occaaaaaccoo.', '...ooccccccoo...', '....oooooooo....' ] },
  { id: 'drip', name: 'Drip', blurb: 'A calm companion for focused days.', pal: { o: '#0a5a8a', a: '#38b6ff', b: '#bdeaff', w: '#ffffff', c: '#1b8fd6', e: '#07324d', p: '#ff9fb8' }, rows: [
    '.......o......', '......owo.....', '.....owbbo....', '....owbbaao...', '...owbbaaaao..', '..owbbaaaaaao.', '..obbaaaaaaaco', '..obaeaaaaeaco', '..obaaaaaaaaco', '..oaapaaaapaco', '..oaaaaaaaacco', '...occaaaaccoo', '....ooccccoo..', '......oooo....' ] },
  { id: 'ember', name: 'Ember', blurb: 'Quick energy for fast tasks.', pal: { o: '#7a2a0a', a: '#ffb36b', b: '#ffe0b8', c: '#e08a3c', r: '#ff5a2a', y: '#ffd23f', e: '#3a1505', p: '#ff7a7a' }, rows: [
    '......o.......', '.....oro......', '....orryo.o...', '....orryoro...', '...orryyrro...', '...orrrrrro...', '....oooooo....', '...oaaaaaao...', '..oaaeaaeaao..', '..oaaaaaaaao..', '..oaapaapaao..', '...occaaccoo..', '....ooccoo....', '...oo.oo.oo...' ] },
  { id: 'owlet', name: 'Owlet', blurb: 'A sharp-eyed owl for careful work.', pal: { o: '#5a3210', a: '#c8843a', b: '#f2d6a2', c: '#9a5f22', w: '#ffffff', e: '#2a1608', y: '#ffc933' }, rows: [
    '..o........o..', '..oo......oo..', '..oaoooooooao.', '.oaaaaaaaaaaao', '.oawwaaaawwao.', '.oaweaaaaweao.', '.oawwaayaawwao', '.oaaaaayaaaaao', '.obbbbbbbbbbao', '.obbcbbcbbcbbo', '..obbbbbbbbbo.', '...occ....cco.', '....ooo..ooo..' ] },
  { id: 'pebble', name: 'Pebble', blurb: 'A steady rock for big jobs.', pal: { o: '#3a2f26', a: '#9b8672', b: '#d2c0aa', c: '#6e5c4b', e: '#1c1410', p: '#e29a8e', g: '#6fa05a' }, rows: [
    '....g.g.......', '...ggogo......', '...ooaaobo....', '..oaaaabbaoo..', '.oaabbaaaaaao.', '.oabbaaaaaaaco', '.oaaeaaaaeaaco', '.oaaaaaaaaaaco', '.oaappaaaappco', '.occaaaaaaaccoo', '..ooccccccccoo.', '....oo....oo...' ] },
  { id: 'sprout', name: 'Sprout', blurb: 'Small green shoots for new ideas.', pal: { o: '#4a5a2a', a: '#e8dcb0', b: '#fff6d8', c: '#c2b57e', g: '#5fb04a', d: '#3f8a34', e: '#2a2410', p: '#f4a9a0' }, rows: [
    '.....gg..gg...', '....gggo.ggg..', '.....odgdgo...', '......odo.....', '....oooooo....', '...obbbbbbo...', '..oabbbbbbao..', '..oaeabbaeao..', '..oaaaaaaaao..', '..oaapaapaao..', '...occaaccoo..', '....oo..oo....' ] },
  { id: 'stack', name: 'Stack', blurb: 'A balanced stack for deep work.', pal: { o: '#1d1d2b', a: '#4a4a66', b: '#8a8ab0', c: '#2e2e44', e: '#7dd3fc', r: '#ff6b6b' }, rows: [
    '......oo......', '.....o..or....', '..oooooooooo..', '.ocaaaaaaaaco.', '.oaaeaaaaeaao.', '..oooooooooo..', '.ocaaaaaaaaco.', '.oaaeaaaaeaao.', '..oooooooooo..', '.ocaaaaaaaaco.', '.oaaeaaaaeaao.', '..oooooooooo..' ] },
  { id: 'glim', name: 'Glim', blurb: 'A small ghost of light.', pal: { o: '#4a5a8a', w: '#f4f7ff', a: '#d6e2ff', c: '#b4c6f0', e: '#1d2a55', p: '#ffb3cb' }, rows: [
    '....oooooo....', '...owwwwwwo...', '..owwwwwwwwo..', '.owwwwwwwwwwo.', '.owweewwweewwo', '.owweewwweewwo', '.owwwwwwwwwwo.', '.owppwwwwppwo.', '.owwwwwwwwwwo.', '.owowwowwowwo.', '..o.oo.oo.oo..' ] },
]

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
export function Pet({ pet, state = 'idle', size = 64, label }: { pet: PetDef; state?: PetState; size?: number; label?: string }) {
  const h = pet.rows.length
  return <span className="pet" data-state={state} style={{ width: size, height: size * 1.25 }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <i className="shadow" />
    <svg className="body" viewBox={`0 0 ${W} ${h}`} shapeRendering="crispEdges">
      {pet.rows.flatMap((row, y) => {
        const pad = Math.max(0, W - row.length), left = Math.floor(pad / 2)
        return [...row].map((ch, i) => ch === '.' || ch === ' ' ? null : <rect key={`${y}-${i}`} className={ch === 'e' ? 'eye' : undefined} x={left + i} y={y} width={1} height={1} fill={pet.pal[ch] ?? '#000'} />)
      })}
    </svg>
    {state === 'busy' && <b className="tag dots" aria-hidden><i /><i /><i /></b>}
    {state === 'ask' && <b className="tag q" aria-hidden>?</b>}
    {state === 'done' && <b className="tag ok" aria-hidden><Icon name="check" size={12} /></b>}
    {state === 'listen' && <b className="tag ring" aria-hidden><i /><i /></b>}
    {state === 'error' && <b className="tag bang" aria-hidden>!</b>}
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
  const STATES: [PetState, string][] = [['idle', 'Idle'], ['busy', 'Working'], ['listen', 'Listening'], ['ask', 'Asking'], ['done', 'Done'], ['error', 'Error'], ['off', 'Offline']]
  return <><div className="petgrid" role="radiogroup" aria-label="Mini and pets">
    <button type="button" role="radio" aria-checked={cur === 'none'} className="petcard" onClick={() => pick('none')}><span className="stage"><MiniPill /></span><b>None</b><small>The lightweight Mini, just the pill.</small></button>
    {PETS.map(p => <button key={p.id} type="button" role="radio" aria-checked={cur === p.id} className="petcard" onClick={() => pick(p.id)}>
      <span className="stage"><Pet pet={p} size={58} state={wave === p.id ? 'done' : cur === p.id ? demo : 'idle'} /></span><b>{p.name}</b><small>{p.blurb}</small></button>)}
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

/** The floating pet window: just the pet, draggable anywhere on the screen. Click it and it hops. */
export function PetWindow() {
  const id = usePetId(); const pet = petOf(id)
  const [state, setState] = useState<PetState>(() => store('corva-pet-state', 'idle') as PetState); const [hop, setHop] = useState(false)
  useEffect(() => {
    document.getElementById('intro')?.remove(); document.documentElement.classList.add('petwin')
    const f = () => setState(store('corva-pet-state', 'idle') as PetState); addEventListener('storage', f)
    let off = () => {}
    void (async () => {
      const w = await import('@tauri-apps/api/window'); const win = w.getCurrentWindow()
      try { const saved = JSON.parse(store('corva-pet-pos', 'null')); if (saved) await win.setPosition(new w.PhysicalPosition(saved.x, saved.y)) } catch { /* first run */ }
      off = await win.onMoved(e => keep('corva-pet-pos', JSON.stringify({ x: e.payload.x, y: e.payload.y })))
    })()
    return () => { removeEventListener('storage', f); off() }
  }, [])
  if (!pet) return null
  // Dragging moves the window itself, so the pet can go anywhere on the screen, over any app.
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget; el.setPointerCapture(e.pointerId)
    let dx = 0, dy = 0, shown = 0; let dragged = false; let origin: { x: number; y: number } | null = null
    const ready = import('@tauri-apps/api/window').then(async w => { const win = w.getCurrentWindow(); const p = await win.outerPosition(); origin = { x: p.x, y: p.y }; return { w, win } })
    const move = (m: PointerEvent) => {
      dx += m.movementX; dy += m.movementY
      if (!dragged && Math.hypot(dx, dy) > 3) dragged = true
      if (dragged) { const at = ++shown; void ready.then(({ w, win }) => { if (origin && at === shown) void win.setPosition(new w.PhysicalPosition(Math.round(origin.x + dx * devicePixelRatio), Math.round(origin.y + dy * devicePixelRatio))) }) }
    }
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); if (!dragged) { setHop(true); setTimeout(() => setHop(false), 800) } }
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
  }
  return <div className="petwin-root" onPointerDown={down} title={`${pet.name}. Drag me anywhere.`}><Pet pet={pet} size={104} state={hop ? 'done' : state} /></div>
}
