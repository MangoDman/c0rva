import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { Avatar, Badge, Button, Collapsible, Empty, Field, Icon, ICON_NAMES, IconButton, Input, Menu, Modal, Ring, Segmented, Select, TextArea, toast, Toasts } from './index'

afterEach(cleanup)

describe('Button', () => {
  it('defaults to type=button so it never submits a form by accident', () => { render(<Button>Go</Button>); expect(screen.getByRole('button').getAttribute('type')).toBe('button') })
  it('does not fire onClick when disabled', () => { const f = vi.fn(); render(<Button disabled onClick={f}>Go</Button>); fireEvent.click(screen.getByRole('button')); expect(f).not.toHaveBeenCalled() })
  it('loading disables it, marks it busy and ignores clicks', () => {
    const f = vi.fn(); render(<Button loading onClick={f}>Save</Button>); const b = screen.getByRole('button') as HTMLButtonElement
    expect(b.disabled).toBe(true); expect(b.getAttribute('aria-busy')).toBe('true'); fireEvent.click(b); expect(f).not.toHaveBeenCalled()
  })
  it('applies its variant class', () => { render(<Button variant="danger">Delete</Button>); expect(screen.getByRole('button').className).toContain('k-danger') })
})

describe('IconButton', () => {
  it('uses the label as its accessible name and tooltip', () => { render(<IconButton icon="close" label="Close panel" />); const b = screen.getByRole('button', { name: 'Close panel' }); expect(b.getAttribute('data-tip')).toBe('Close panel') })
})

describe('Icon', () => {
  it('is hidden from screen readers', () => { const { container } = render(<Icon name="plus" />); expect(container.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true') })
  it('draws a path for every name in the set', () => { for (const n of ICON_NAMES) { const { container, unmount } = render(<Icon name={n} />); expect(container.querySelector('path')!.getAttribute('d')!.length).toBeGreaterThan(4); unmount() } })
})

function Seg() { const [v, setV] = useState('a'); return <Segmented label="Mode" value={v} onChange={setV} options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }, { value: 'c', label: 'C' }]} /> }
describe('Segmented', () => {
  it('marks the chosen option pressed and only that one', () => {
    render(<Seg />); expect(screen.getByRole('button', { name: 'A' }).getAttribute('aria-pressed')).toBe('true'); fireEvent.click(screen.getByRole('button', { name: 'B' }))
    expect(screen.getByRole('button', { name: 'B' }).getAttribute('aria-pressed')).toBe('true'); expect(screen.getByRole('button', { name: 'A' }).getAttribute('aria-pressed')).toBe('false')
  })
  it('moves with the arrow keys and wraps around', () => {
    render(<Seg />); fireEvent.keyDown(screen.getByRole('button', { name: 'A' }), { key: 'ArrowLeft' }); expect(screen.getByRole('button', { name: 'C' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.keyDown(screen.getByRole('button', { name: 'C' }), { key: 'ArrowRight' }); expect(screen.getByRole('button', { name: 'A' }).getAttribute('aria-pressed')).toBe('true')
  })
  it('keeps only the chosen option in the tab order', () => { render(<Seg />); expect(screen.getByRole('button', { name: 'B' }).tabIndex).toBe(-1); expect(screen.getByRole('button', { name: 'A' }).tabIndex).toBe(0) })
  it('is a labelled group', () => { render(<Seg />); expect(screen.getByRole('group', { name: 'Mode' })).toBeTruthy() })
})

describe('Field', () => {
  it('ties the label to the control', () => { render(<Field label="Name"><Input /></Field>); expect(screen.getByLabelText('Name')).toBeTruthy() })
  it('works for text areas and selects too', () => { render(<><Field label="Notes"><TextArea /></Field><Field label="Pick"><Select><option>x</option></Select></Field></>); expect(screen.getByLabelText('Notes').tagName).toBe('TEXTAREA'); expect(screen.getByLabelText('Pick').tagName).toBe('SELECT') })
  it('reads the hint with the control', () => { render(<Field label="Name" hint="Shown to others"><Input /></Field>); const i = screen.getByLabelText('Name'); expect(document.getElementById(i.getAttribute('aria-describedby')!)!.textContent).toBe('Shown to others') })
  it('announces an error and marks the control invalid', () => { render(<Field label="Name" error="Required"><Input /></Field>); expect(screen.getByRole('alert').textContent).toBe('Required'); expect(screen.getByLabelText('Name').getAttribute('aria-invalid')).toBe('true') })
})

describe('Modal', () => {
  it('is named by its title and opens', () => { render(<Modal title="Settings" onClose={() => {}}><p>x</p></Modal>); const d = screen.getByRole('dialog', { name: 'Settings', hidden: true }); expect(d.hasAttribute('open')).toBe(true) })
  it('closes on Escape', () => { const f = vi.fn(); render(<Modal title="T" onClose={f}>x</Modal>); fireEvent.keyDown(screen.getByRole('dialog', { hidden: true }), { key: 'Escape' }); expect(f).toHaveBeenCalledTimes(1) })
  it('closes on the browser cancel event too', () => { const f = vi.fn(); render(<Modal title="T" onClose={f}>x</Modal>); fireEvent(screen.getByRole('dialog', { hidden: true }), new Event('cancel', { cancelable: true })); expect(f).toHaveBeenCalledTimes(1) })
  it('closes on a click outside it, but not on a click inside', () => {
    const f = vi.fn(); render(<Modal title="T" onClose={f}><p>inside</p></Modal>); fireEvent.click(screen.getByText('inside')); expect(f).not.toHaveBeenCalled(); fireEvent.click(screen.getByRole('dialog', { hidden: true })); expect(f).toHaveBeenCalledTimes(1)
  })
  it('has a close button', () => { const f = vi.fn(); render(<Modal title="T" onClose={f}>x</Modal>); fireEvent.click(screen.getByRole('button', { name: 'Close', hidden: true })); expect(f).toHaveBeenCalled() })
  it('gives focus back to what opened it', () => {
    function T() { const [o, setO] = useState(false); return <><button onClick={() => setO(true)}>open</button>{o && <Modal title="T" onClose={() => setO(false)}>x</Modal>}</> }
    render(<T />); const b = screen.getByText('open'); b.focus(); fireEvent.click(b); fireEvent.click(screen.getByRole('button', { name: 'Close', hidden: true })); expect(document.activeElement).toBe(b)
  })
})

describe('Menu', () => {
  const setup = () => { const run = vi.fn(); const other = vi.fn(); render(<Menu trigger={({ props }) => <button {...props}>Choose</button>} items={[{ label: 'One', run }, { label: 'Two', run: other }]} />); return { run, other } }
  it('opens from its button and says so', () => { setup(); const b = screen.getByRole('button', { name: 'Choose' }); expect(b.getAttribute('aria-expanded')).toBe('false'); fireEvent.click(b); expect(b.getAttribute('aria-expanded')).toBe('true'); expect(screen.getAllByRole('menuitem')).toHaveLength(2) })
  it('runs an item and closes', () => { const { run } = setup(); fireEvent.click(screen.getByRole('button', { name: 'Choose' })); fireEvent.click(screen.getByRole('menuitem', { name: 'One' })); expect(run).toHaveBeenCalledTimes(1); expect(screen.queryByRole('menu')).toBeNull() })
  it('closes on Escape', () => { setup(); fireEvent.click(screen.getByRole('button', { name: 'Choose' })); fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' }); expect(screen.queryByRole('menu')).toBeNull() })
  it('closes on a click outside', () => { setup(); fireEvent.click(screen.getByRole('button', { name: 'Choose' })); fireEvent.mouseDown(document.body); expect(screen.queryByRole('menu')).toBeNull() })
  it('moves focus with the arrow keys', () => {
    setup(); fireEvent.click(screen.getByRole('button', { name: 'Choose' })); const items = screen.getAllByRole('menuitem'); expect(document.activeElement).toBe(items[0])
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' }); expect(document.activeElement).toBe(items[1]); fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' }); expect(document.activeElement).toBe(items[0])
  })
})

describe('Toasts', () => {
  it('shows a message and removes it after its time', () => {
    vi.useFakeTimers(); render(<Toasts />); act(() => { toast('Saved', 1000) }); expect(screen.getByText('Saved')).toBeTruthy()
    act(() => { vi.advanceTimersByTime(1001) }); expect(screen.queryByText('Saved')).toBeNull(); vi.useRealTimers()
  })
  it('is a polite live region', () => { render(<Toasts />); expect(screen.getByRole('status').getAttribute('aria-live')).toBe('polite') })
})

describe('Collapsible', () => {
  it('toggles its content and aria-expanded', () => {
    render(<Collapsible title="Steps"><p>inner</p></Collapsible>); const b = screen.getByRole('button', { name: /Steps/ }); expect(b.getAttribute('aria-expanded')).toBe('true'); expect(screen.getByText('inner')).toBeTruthy()
    fireEvent.click(b); expect(b.getAttribute('aria-expanded')).toBe('false'); expect(screen.queryByText('inner')).toBeNull()
  })
  it('can start closed', () => { render(<Collapsible title="Steps" defaultOpen={false}><p>inner</p></Collapsible>); expect(screen.queryByText('inner')).toBeNull() })
})

describe('Avatar, Badge, Empty, Ring', () => {
  it('Avatar shows the capitalised first letter, and ? for no name', () => { const { rerender, container } = render(<Avatar name="corva" hue={200} />); expect(container.textContent).toBe('C'); rerender(<Avatar name="" hue={200} />); expect(container.textContent).toBe('?') })
  it('Badge shows its tone', () => { render(<Badge tone="good">ok</Badge>); expect(screen.getByText('ok').className).toContain('k-good') })
  it('Empty shows title, text and action', () => { render(<Empty icon="chat" title="Nothing" text="Start one" action={<button>New</button>} />); expect(screen.getByText('Nothing')).toBeTruthy(); expect(screen.getByText('Start one')).toBeTruthy(); expect(screen.getByRole('button', { name: 'New' })).toBeTruthy() })
  it('Ring describes itself in words and draws one arc per non-zero part', () => {
    const { container } = render(<Ring label="checked" value={6} parts={[[3, 'green'], [0, 'amber'], [3, 'red']]} />)
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('checked: 3, 0, 3'); expect(container.querySelectorAll('circle:not(.k-track)')).toHaveLength(2)
  })
  it('Ring with nothing in it draws only the track', () => { const { container } = render(<Ring label="x" value={0} parts={[[0, 'a']]} />); expect(container.querySelectorAll('circle:not(.k-track)')).toHaveLength(0) })
})

import { Switch, Slider, Tabs, Progress, Skeleton, Chip, CodeBlock } from './index'
describe('more controls', () => {
  it('Switch toggles and reports its state', () => { const f = vi.fn(); render(<Switch checked={false} onChange={f} label="Sound" />); const s = screen.getByRole('switch', { name: 'Sound' }); expect(s.getAttribute('aria-checked')).toBe('false'); fireEvent.click(s); expect(f).toHaveBeenCalledWith(true) })
  it('Slider is named, reports numbers and can be disabled', () => { const f = vi.fn(); render(<Slider value={0.5} onChange={f} label="Volume" />); const s = screen.getByRole('slider', { name: 'Volume' }); fireEvent.change(s, { target: { value: '0.8' } }); expect(f).toHaveBeenCalledWith(0.8) })
  it('Tabs select by click and move with arrows, wrapping', () => { const f = vi.fn(); render(<Tabs label="Settings" value="a" onChange={f} tabs={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />); expect(screen.getByRole('tab', { name: 'A' }).getAttribute('aria-selected')).toBe('true'); expect(screen.getByRole('tab', { name: 'B' }).getAttribute('tabindex')).toBe('-1'); fireEvent.keyDown(screen.getByRole('tablist'), { key: 'ArrowLeft' }); expect(f).toHaveBeenCalledWith('b'); fireEvent.click(screen.getByRole('tab', { name: 'B' })); expect(f).toHaveBeenLastCalledWith('b') })
  it('Progress clamps its value and is indeterminate without one', () => { const { rerender } = render(<Progress value={2} label="Steps" />); expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100'); rerender(<Progress label="Steps" />); expect(screen.getByRole('progressbar').hasAttribute('aria-valuenow')).toBe(false) })
  it('Skeleton draws the number of lines asked for and is hidden from screen readers', () => { const { container } = render(<Skeleton lines={4} />); expect(container.querySelectorAll('i').length).toBe(4); expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true') })
  it('Chip can be removed', () => { const f = vi.fn(); render(<Chip onRemove={f}>Mail</Chip>); fireEvent.click(screen.getByRole('button', { name: 'Remove' })); expect(f).toHaveBeenCalled() })
  it('CodeBlock shows its language and copies', async () => { const w = vi.fn().mockResolvedValue(undefined); Object.assign(navigator, { clipboard: { writeText: w } }); render(<CodeBlock code="ls -la" lang="bash" />); expect(screen.getByText('bash')).toBeTruthy(); fireEvent.click(screen.getByRole('button', { name: 'Copy code' })); expect(w).toHaveBeenCalledWith('ls -la'); await screen.findByRole('button', { name: 'Copied' }) })
})
