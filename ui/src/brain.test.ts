import { describe, expect, it } from 'vitest'
import { demoScript, first, reduce } from './brain'

const ev = (s: ReturnType<typeof first>, type: string, data: Record<string, unknown>) => reduce(s, { t: 'ev', ev: { type, data }, now: 1 })

describe('brain state', () => {
  it('goes ready on session.created', () => {
    const s = ev(first(), 'session.created', { brain: 'corva/0.2', provider: 'fake:demo' })
    expect(s.link).toBe('ready'); expect(s.brain).toBe('corva/0.2')
  })
  it('keeps one row per task and updates it in place', () => {
    let s = ev(first(), 'task.updated', { task_id: 1, state: 'active', title: 'a' })
    s = ev(s, 'task.updated', { task_id: 1, state: 'done', title: 'a' })
    expect(s.tasks).toHaveLength(1); expect(s.tasks[0].state).toBe('done')
  })
  it('joins a safety verdict to the planned command', () => {
    let s = ev(first(), 'computer.commands', { cmds: [{ cmd_id: 'x', line: 'click 1 1', mode: 'dry-run' }] })
    s = ev(s, 'computer.safety.finished', { cmd_id: 'x', risk: 0.9, outcome: 'block', reason: 'no' })
    expect(s.steps[0]).toMatchObject({ outcome: 'block', risk: 0.9 })
  })
  it('queues approvals and clears them when answered', () => {
    let s = ev(first(), 'confirm.request', { confirm_id: 'c1', summary: 'press return', countdown_s: 30 })
    expect(s.asks).toHaveLength(1)
    s = reduce(s, { t: 'asked', id: 'c1' }); expect(s.asks).toHaveLength(0)
  })
  it('drops pending approvals when the link goes offline', () => {
    let s = ev(first(), 'confirm.request', { confirm_id: 'c1', summary: 's', countdown_s: 30 })
    s = reduce(s, { t: 'link', link: 'offline' }); expect(s.asks).toHaveLength(0)
  })
  it('the demo asks before anything that sounds like sending', () => {
    expect(demoScript('send the report').some(([, e]) => e.type === 'confirm.request')).toBe(true)
    expect(demoScript('open notes').some(([, e]) => e.type === 'confirm.request')).toBe(false)
  })
})
