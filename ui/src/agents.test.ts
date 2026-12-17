import { describe, expect, it } from 'vitest'
import { dueAutos, type Automation } from './agents'

const a = (every: Automation['every'], last: number): Automation => ({ id: every + last, name: 'n', agent: 'corva', prompt: 'p', every, last })

describe('automations', () => {
  it('never runs a manual automation on its own', () => { expect(dueAutos([a('manual', 0)], 1e12)).toEqual([]) })
  it('runs an hourly one once an hour has passed', () => {
    expect(dueAutos([a('hourly', 0)], 3_599_999)).toEqual([]); expect(dueAutos([a('hourly', 0)], 3_600_000)).toHaveLength(1)
  })
  it('runs a daily one only after a day', () => { expect(dueAutos([a('daily', 0)], 86_399_999)).toEqual([]); expect(dueAutos([a('daily', 0)], 86_400_000)).toHaveLength(1) })
})

import { copyAgent, nameTaken, nextRun, until, BUILTIN } from './agents'
describe('automations: pause and schedule', () => {
  it('never runs a paused one', () => { expect(dueAutos([{ ...a('hourly', 0), on: false }], 1e12)).toEqual([]) })
  it('runs a weekly one only after a week', () => { expect(dueAutos([a('weekly', 0)], 604_799_999)).toEqual([]); expect(dueAutos([a('weekly', 0)], 604_800_000)).toHaveLength(1) })
  it('knows when it runs next', () => { expect(nextRun(a('daily', 1000))).toBe(86_401_000); expect(nextRun(a('manual', 0))).toBeNull(); expect(nextRun({ ...a('daily', 0), on: false })).toBeNull() })
  it('says how long until then', () => { expect(until(0, 1)).toBe('due'); expect(until(300_000, 0)).toBe('in 5m'); expect(until(7_200_000, 0)).toBe('in 2h'); expect(until(172_800_000, 0)).toBe('in 2d') })
})
describe('agents', () => {
  it('finds a taken name whatever the case', () => { expect(nameTaken(BUILTIN, ' corva ')).toBe(true); expect(nameTaken(BUILTIN, 'Corva', 'corva')).toBe(false); expect(nameTaken(BUILTIN, 'Nova')).toBe(false) })
  it('copies an agent under a free name and never as built in', () => {
    const c = copyAgent(BUILTIN[1], BUILTIN); expect(c.name).toBe('Operator copy'); expect(c.builtin).toBeUndefined(); expect(c.brief).toBe(BUILTIN[1].brief)
    expect(copyAgent(BUILTIN[1], [...BUILTIN, c]).name).toBe('Operator copy 2')
  })
})
