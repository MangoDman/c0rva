import { describe, expect, it } from 'vitest'
import { match, search, snippet, type Data } from './find'
import { BUILTIN } from './agents'

const data: Data = {
  agents: BUILTIN,
  threads: [{ id: 't1', agent: 'corva', title: 'Plan my week', at: 1000 }, { id: 't2', agent: 'researcher', title: 'Compare laptops', at: 2000 }],
  autos: [{ id: 'u1', name: 'Morning inbox check', agent: 'corva', prompt: 'Look at my newest email', every: 'daily', last: 0 }],
  feed: [{ id: 1, thread: 't2', at: 1, kind: 'say', text: 'The MacBook Air has the longest battery life of the three.' }, { id: 2, thread: 't1', at: 1, kind: 'you', text: 'Plan my week', agent: 'corva' }],
  actions: [{ id: 'theme', label: 'Switch theme', icon: 'sun', words: 'dark light appearance' }, { id: 'new', label: 'New chat', icon: 'plus' }],
}

describe('match', () => {
  it('needs every word', () => { expect(match('plan week', 'Plan my week')).not.toBeNull(); expect(match('plan month', 'Plan my week')).toBeNull() })
  it('prefers a word start over the middle of a word', () => { expect(match('wee', 'Plan my week')!.score).toBeGreaterThan(match('eek', 'Plan my week')!.score) })
  it('forgives letters in order for longer words, not for short ones', () => { expect(match('mrng', 'Morning inbox')).not.toBeNull(); expect(match('mg', 'Morning inbox')).toBeNull() })
  it('rejects letters too far apart', () => { expect(match('abc', 'a' + 'x'.repeat(30) + 'b' + 'x'.repeat(30) + 'c')).toBeNull() })
  it('reports where it matched', () => { expect(match('week', 'Plan my week')!.at).toEqual([8, 9, 10, 11]) })
})
describe('snippet', () => { it('keeps the match in view', () => { const t = 'x'.repeat(100) + ' battery ' + 'y'.repeat(100); const s = snippet(t, [101, 102], 60); expect(s.text.startsWith('…')).toBe(true); expect(s.text.length).toBeLessThan(70) }) })
describe('search', () => {
  it('shows actions, latest chats first and agents with no query', () => {
    const r = search('', 'all', data); expect(r[0].group).toBe('Actions'); expect(r.filter(x => x.group === 'Chats').map(x => x.go.id)).toEqual(['t2', 't1']); expect(r.some(x => x.group === 'Agents')).toBe(true)
  })
  it('finds an action by its hidden words', () => { expect(search('dark', 'all', data)[0].go.id).toBe('theme') })
  it('finds text inside a conversation, once per chat', () => { const r = search('battery', 'all', data); expect(r).toHaveLength(1); expect(r[0]).toMatchObject({ group: 'Messages', go: { id: 't2' } }) })
  it('limits to a scope', () => { expect(search('plan', 'agents', data).every(x => x.group === 'Agents')).toBe(true); expect(search('plan', 'chats', data).every(x => x.group === 'Chats' || x.group === 'Messages')).toBe(true) })
  it('> means actions and @ means agents', () => { expect(search('>new', 'all', data).map(x => x.go.id)).toEqual(['new']); expect(search('@oper', 'all', data).map(x => x.go.id)).toEqual(['operator']) })
  it('finds an automation by what it does', () => { expect(search('email', 'automations', data)[0].go.id).toBe('u1') })
  it('says nothing for nonsense', () => { expect(search('zzzzqq', 'all', data)).toEqual([]) })
})
