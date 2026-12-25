import type { Pressure } from '../../signal/model'

const inWords = (error: number) =>
  error <= 5 ? 'Very close' : error <= 10 ? 'Close' : error <= 20 ? 'Not very close' : 'Far off'

const describe = (name: string, error: number) =>
  error ? `the ${name} number is ${Math.abs(error)} too ${error > 0 ? 'high' : 'low'}` : `the ${name} number is exactly right`

/** How far a prediction is from the real blood pressure, in one plain sentence. Takes whole numbers. */
export function closeness(predicted: Pressure, actual: Pressure): string {
  const top = predicted.sbp - actual.sbp
  const bottom = predicted.dbp - actual.dbp
  const detail = `${describe('top', top)} and ${describe('bottom', bottom)}.`
  return `${inWords(Math.max(Math.abs(top), Math.abs(bottom)))}. ${detail[0].toUpperCase()}${detail.slice(1)}`
}
