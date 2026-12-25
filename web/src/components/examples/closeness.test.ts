import { describe, expect, it } from 'vitest'
import { closeness } from './closeness'

const actual = { sbp: 120, dbp: 70 }

describe('closeness', () => {
  it.each([
    [{ sbp: 125, dbp: 70 }, 'Very close. The top number is 5 too high and the bottom number is exactly right.'],
    [{ sbp: 120, dbp: 60 }, 'Close. The top number is exactly right and the bottom number is 10 too low.'],
    [{ sbp: 100, dbp: 72 }, 'Not very close. The top number is 20 too low and the bottom number is 2 too high.'],
    [{ sbp: 141, dbp: 70 }, 'Far off. The top number is 21 too high and the bottom number is exactly right.'],
  ])('describes %o by its larger error', (predicted, sentence) => {
    expect(closeness(predicted, actual)).toBe(sentence)
  })
})
