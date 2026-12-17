import { describe, expect, it } from 'vitest'
import { readDictation, readVoice } from './voice'

describe('dictation frames', () => {
  it('reads the state, text and level of an engine.dictation frame', () => {
    const d = readDictation(JSON.stringify({ type: 'engine.dictation', data: { state: 'done', text: 'open notes', level: 3 } }))
    expect(d).toEqual({ state: 'done', text: 'open notes', level: 1, note: '' })
  })
  it('ignores other frames', () => {
    expect(readDictation(JSON.stringify({ type: 'engine.voice', data: { state: 'listening' } }))).toBeNull()
    expect(readDictation('not json')).toBeNull()
  })
  it('keeps push to talk frames apart from dictation', () => {
    expect(readVoice(JSON.stringify({ type: 'engine.dictation', data: { state: 'listening' } }))).toBeNull()
  })
})
