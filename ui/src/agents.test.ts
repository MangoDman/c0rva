import { describe, expect, it } from 'vitest'
import { dueAutos, type Automation } from './agents'

const a = (every: Automation['every'], last: number): Automation => ({ id: every + last, name: 'n', agent: 'cloudy', prompt: 'p', every, last })

describe('automations', () => {
  it('never runs a manual automation on its own', () => { expect(dueAutos([a('manual', 0)], 1e12)).toEqual([]) })
  it('runs an hourly one once an hour has passed', () => {
    expect(dueAutos([a('hourly', 0)], 3_599_999)).toEqual([]); expect(dueAutos([a('hourly', 0)], 3_600_000)).toHaveLength(1)
  })
  it('runs a daily one only after a day', () => { expect(dueAutos([a('daily', 0)], 86_399_999)).toEqual([]); expect(dueAutos([a('daily', 0)], 86_400_000)).toHaveLength(1) })
})
