import { Bars } from './Bars'
import { Block, figureTitle, note, text } from './Block'
import data from './data.json'
import { Histogram } from './Histogram'
import { PRESSURE_TICKS, RecordedFigure } from './RecordedFigure'
import { SectionHeading } from './SectionHeading'
import { SplitBar } from './SplitBar'
import { StepsFigure } from './StepsFigure'
import { TraceChart } from './TraceChart'

const REASONS = {
  saturated: 'The pressure recording hit a ceiling',
  too_few_beats: 'Fewer than two full heartbeats',
  unreadable: 'The pulse finder could not read it',
  impossible_pressure: 'Pressure outside a believable range',
  missing_readings: 'Too many missing readings',
}

const count = (value: number) => value.toLocaleString('en-US')
const removed = Object.entries(data.removed) as [keyof typeof REASONS, number][]
const removedTotal = removed.reduce((sum, [, value]) => sum + value, 0)
const kept = data.splits.train + data.splits.validation + data.splits.test

export function DataSection() {
  return (
    <>
      <SectionHeading id="the-data">The data</SectionHeading>

      <Block title="What was recorded">
        <p className={text}>
          12,000 recordings from hospital patients. Each one has a finger light sensor (PPG), a pressure sensor inside an
          artery (ABP) and a heart tracing (ECG), measured 125 times a second. We used the first two.
        </p>
        <RecordedFigure />
      </Block>

      <Block title="What was removed">
        <p className={text}>
          The recordings were cut into 528,828 pieces of 5 seconds. 14 recordings were exact copies of others, so their
          700 pieces were left out. Another {count(removedTotal)} pieces were removed for the reasons below, and{' '}
          {count(kept)} were kept.
        </p>
        <div className="mt-5 grid grid-cols-2 items-start gap-10 phone:grid-cols-1 phone:gap-6">
          <Bars
            bars={removed.map(([reason, value]) => ({ label: REASONS[reason], value, strong: false }))}
            max={Math.max(...removed.map(([, value]) => value))}
            format={count}
          />
          <figure>
            <p className={figureTitle}>
              A removed piece <span className="font-normal text-ink-2">(mmHg)</span>
            </p>
            <TraceChart
              values={data.removedExample}
              tone="main"
              gutter={38}
              ticks={PRESSURE_TICKS}
              time
              className="h-[190px] phone:h-[170px]"
              label="Artery pressure in mmHg over 5 seconds, with the top of each beat cut flat"
            />
            <figcaption className={`${note} mt-1`}>
              The flat tops mean the peaks were cut off, so the true systolic pressure is unknown.
            </figcaption>
          </figure>
        </div>
      </Block>

      <Block title="From original to model input">
        <p className={text}>Every kept piece goes through the same steps, and so does your camera recording.</p>
        <StepsFigure />
      </Block>

      <Block title="Blood pressures in the data">
        <p className={text}>
          Most pieces are near the middle, so the models saw few very low or very high pressures.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-8 phone:grid-cols-1 phone:gap-5">
          <Histogram title="Systolic (top)" {...data.histograms.sbp} />
          <Histogram title="Diastolic (bottom)" {...data.histograms.dbp} />
        </div>
        <p className={`${note} mt-2`}>Training and validation pieces.</p>
      </Block>

      <Block title="Keeping the test fair">
        <p className={text}>
          All pieces from one recording stay in the same group, so the models are never scored on a recording they
          learned from. Patient names are not in the data, so one patient could still appear in two groups through
          different recordings.
        </p>
        <SplitBar splits={data.splits} />
      </Block>
    </>
  )
}
