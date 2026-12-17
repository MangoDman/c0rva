import { describe, expect, it } from 'vitest'
import { demoScript, first, pointOf, reduce, stripBrief, rememberBrief } from './brain'

const you = (s = first(), thread = 't1') => reduce(s, { t: 'you', text: 'hi', thread, agent: 'corva', now: 1 })
const ev = (s: ReturnType<typeof first>, type: string, data: Record<string, unknown>) => reduce(s, { t: 'ev', ev: { type, data }, now: 2 })

describe('brain feed', () => {
  it('goes ready on session.created', () => {
    const s = ev(first(), 'session.created', { brain: 'corva/0.2', provider: 'fake:demo' })
    expect(s.link).toBe('ready'); expect(s.brain).toBe('corva/0.2')
  })
  it('tags what the brain does with the thread that asked', () => {
    let s = ev(you(), 'say', { text: 'ok' })
    s = ev(s, 'task.updated', { task_id: 1, state: 'active', title: 'a' })
    expect(s.feed.map(i => i.thread)).toEqual(['t1', 't1', 't1'])
  })
  it('keeps one task row in the feed and updates it in place', () => {
    let s = ev(you(), 'task.updated', { task_id: 1, state: 'active', title: 'a' })
    s = ev(s, 'task.updated', { task_id: 1, state: 'done', title: 'a' })
    expect(s.feed.filter(i => i.kind === 'task')).toHaveLength(1); expect(s.tasks[0].state).toBe('done')
  })
  it('groups planned commands and joins verdicts to them', () => {
    let s = ev(you(), 'computer.commands', { cmds: [{ cmd_id: 'x', line: 'click 10 20', mode: 'dry-run' }, { cmd_id: 'y', line: 'type "a"', mode: 'dry-run' }] })
    s = ev(s, 'computer.safety.finished', { cmd_id: 'x', risk: 0.9, outcome: 'block', reason: 'no' })
    expect(s.feed.filter(i => i.kind === 'plan')).toHaveLength(1)
    expect(s.steps.find(x => x.id === 'x')).toMatchObject({ outcome: 'block', risk: 0.9, x: 10, y: 20, thread: 't1' })
  })
  it('records an approval once and resolves it with the answer', () => {
    let s = ev(you(), 'confirm.request', { confirm_id: 'c1', summary: 'press return', countdown_s: 30 })
    s = ev(s, 'confirm.request', { confirm_id: 'c1', summary: 'press return', countdown_s: 30 })
    expect(s.feed.filter(i => i.kind === 'ask')).toHaveLength(1)
    s = reduce(s, { t: 'asked', id: 'c1', approved: true })
    expect(s.feed.find(i => i.kind === 'ask')).toMatchObject({ result: 'approved' })
  })
  it('refuses open approvals when the link drops', () => {
    let s = ev(you(), 'confirm.request', { confirm_id: 'c1', summary: 's', countdown_s: 30 })
    s = reduce(s, { t: 'link', link: 'offline' })
    expect(s.feed.find(i => i.kind === 'ask')).toMatchObject({ result: 'refused' })
  })
  it('finds where a line acts', () => {
    expect(pointOf('click 640 360')).toEqual([640, 360]); expect(pointOf('type "x"')).toBeNull(); expect(pointOf('press return', { x: 1, y: 2 })).toEqual([1, 2])
  })
  it('the demo asks before anything that sounds like sending', () => {
    expect(demoScript('send the report').some(([, e]) => e.type === 'confirm.request')).toBe(true)
    expect(demoScript('open notes').some(([, e]) => e.type === 'confirm.request')).toBe(false)
  })
})

describe('stripBrief', () => {
  it('removes an agent brief the brain echoed back', () => {
    rememberBrief('You are Corva.\nKeep steps short.')
    expect(stripBrief('You are Corva. Keep steps short. Open Notes')).toBe('Open Notes')
    expect(stripBrief('Open Notes')).toBe('Open Notes')
  })
})
