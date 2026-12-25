import { describe, expect, it } from 'vitest'
import type { Sample } from '../signal/pulse'
import { positionHint } from './scan'

const color = { r: 150, g: 110, b: 90 }
const at = (x: number, y: number, width: number): Sample => ({
  t: 0, motion: 0, regions: [color, color, color], face: { x, y, width },
})

describe('position hints', () => {
  it('accepts a centered face and names what is wrong otherwise', () => {
    expect(positionHint(at(0, 0, 0.45))).toBeNull()
    expect(positionHint(at(0.3, 0, 0.45))).toBe('off-center')
    expect(positionHint(at(0, 0, 0.15))).toBe('too-far')
    expect(positionHint(at(0, 0, 0.8))).toBe('too-close')
    expect(positionHint({ t: 0, motion: 0, regions: null })).toBe('no-face')
  })

  it('needs a finger on the lens', () => {
    const finger = { covered: false, clipped: { r: 0, g: 0 } }
    expect(positionHint({ t: 0, motion: 0, regions: [color, color, color], finger })).toBe('no-finger')
    const black = { r: 6, g: 1, b: 2 }
    const covered = { ...finger, covered: true }
    expect(positionHint({ t: 0, motion: 0, regions: [black, black, black], finger: covered })).toBe('finger-dark')
  })
})
