import { describe, expect, it } from 'vitest'
import type { Item } from './brain'
import { applyVersions } from './versions'

const you = (id: number, retry = false): Item => ({ id, thread: 't', at: id, kind: 'you', text: 'q', agent: 'a', ...(retry ? { retry: true } : {}) })
const say = (id: number): Item => ({ id, thread: 't', at: id, kind: 'say', text: 'r' + id })

describe('reply versions', () => {
  it('shows everything when nothing was retried', () => {
    const r = applyVersions([you(1), say(2), you(3), say(4)], {})
    expect(r.shown.map(i => i.id)).toEqual([1, 2, 3, 4]); expect(r.info.size).toBe(0)
  })
  it('shows the newest version by default and describes the switch', () => {
    const r = applyVersions([you(1), say(2), you(3, true), say(4)], {})
    expect(r.shown.map(i => i.id)).toEqual([1, 4]); expect(r.info.get(4)).toEqual({ key: 1, count: 2, index: 1 })
  })
  it('shows the picked version and keeps later questions', () => {
    const r = applyVersions([you(1), say(2), you(3, true), say(4), you(5), say(6)], { 1: 0 })
    expect(r.shown.map(i => i.id)).toEqual([1, 2, 5, 6]); expect(r.info.get(2)).toEqual({ key: 1, count: 2, index: 0 })
  })
  it('clamps a stale pick', () => { expect(applyVersions([you(1), say(2), you(3, true), say(4)], { 1: 9 }).shown.map(i => i.id)).toEqual([1, 4]) })
})
