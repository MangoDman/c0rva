import { beforeEach, describe, expect, it } from 'vitest'
import { setSound, setVolume, soundOn, soundVolume } from './sounds'
beforeEach(() => localStorage.clear())
describe('sounds', () => {
  it('is on at 70% by default', () => { expect(soundOn()).toBe(true); expect(soundVolume()).toBe(0.7) })
  it('can be switched off and remembered', () => { setSound(false); expect(soundOn()).toBe(false); setSound(true); expect(soundOn()).toBe(true) })
  it('keeps the volume between 0 and 1', () => { setVolume(3); expect(soundVolume()).toBe(1); setVolume(-2); expect(soundVolume()).toBe(0); setVolume(0.4); expect(soundVolume()).toBe(0.4) })
})
