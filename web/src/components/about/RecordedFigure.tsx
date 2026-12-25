import { figureTitle, note } from './Block'
import data from './data.json'
import { TraceChart } from './TraceChart'

const { ppg, abp, peaks, lows } = data.example

export const PRESSURE_TICKS = [60, 80, 100, 120, 140, 160]

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

const systolic = Math.round(median(peaks.map((i) => abp[i])))
const diastolic = Math.round(median(lows.map((i) => abp[i])))

/** What the finger sensor and the artery sensor saw during the same five seconds. */
export function RecordedFigure() {
  return (
    <figure className="mt-5">
      <p className={figureTitle}>Light sensor on the finger: what the models see</p>
      <TraceChart values={ppg} tone="pulse" gutter={38} label="Light sensor signal over 5 seconds, one wave per heartbeat" />
      <p className={`${figureTitle} mt-3`}>Pressure in the artery, mmHg: the real answer</p>
      <TraceChart
        values={abp}
        tone="main"
        gutter={38}
        ticks={PRESSURE_TICKS}
        dots={[...peaks, ...lows]}
        time
        className="h-[190px] phone:h-[170px]"
        label={`Artery pressure over the same 5 seconds, with a dot at the top and bottom of each beat, about ${systolic} over ${diastolic} mmHg`}
      />
      <figcaption className={`${note} mt-2`}>
        The highest point of each beat is the systolic (top) pressure and the lowest is the diastolic (bottom) pressure.
        The answer for each 5-second piece is the median of its beats: {systolic} / {diastolic} mmHg.
      </figcaption>
    </figure>
  )
}
