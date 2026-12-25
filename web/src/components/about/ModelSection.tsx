import { Bars } from './Bars'
import { Block, figureTitle, note, text } from './Block'
import data from './data.json'
import { ModelDiagram } from './ModelDiagram'
import { RangeColumns } from './RangeColumns'
import { SectionHeading } from './SectionHeading'

const GUESSES = [
  { key: 'guess', label: 'Always guessing the same typical value' },
  { key: 'cnn', label: 'Short CNN' },
  { key: 'resnet', label: 'ResNet' },
  { key: 'both', label: 'Both together (this website)' },
] as const

const PANELS = ['Systolic', 'Diastolic']
const worst = Math.max(...Object.values(data.errors).flat()) // one scale for both panels
const { cuts, groups } = data.systolicRanges

export function ModelSection() {
  return (
    <>
      <SectionHeading id="the-models">The models</SectionHeading>

      <Block title="Two networks, one answer">
        <p className={text}>
          Both are small one-dimensional convolutional neural networks (CNNs). They slide learned filters along the
          signal to find pulse shapes, then turn those shapes into two numbers.
        </p>
        <ModelDiagram />
        <p className={`${text} mt-4`}>
          During training, the ResNet also learned to name the pressure range (for example, 121 to 140).
          Its share is larger because it makes smaller errors.
        </p>
      </Block>

      <Block title="How far off are they?">
        <p className={text}>
          Average error on {data.splits.validation.toLocaleString('en-US')} validation pieces from 1,769 recordings the
          models did not train on.
        </p>
        <p className={`${note} mt-1`}>Error in mmHg. Lower is better.</p>
        <div className="mt-3 grid grid-cols-2 gap-10 phone:grid-cols-1 phone:gap-6">
          {PANELS.map((panel, i) => (
            <div key={panel}>
              <h4 className={`${figureTitle} mb-2`}>{panel}</h4>
              <Bars
                bars={GUESSES.map(({ key, label }) => ({ label, value: data.errors[key][i], strong: key === 'both' }))}
                max={worst}
                format={(value) => value.toFixed(2)}
              />
            </div>
          ))}
        </div>
        <p className={`${note} mt-4`}>
          The validation recordings also helped choose the models, so new recordings may score a little worse. This exact
          pair has not been scored on the test group yet. All of these are finger sensor recordings, not camera recordings.
        </p>
      </Block>

      <Block title="Where they struggle">
        <p className={text}>
          Predictions are best near the typical pressure and worst at the extremes. Low pressures are predicted too high,
          and high pressures too low, partly because there were fewer examples to learn from.
        </p>
        <RangeColumns />
        <p className={`${text} mt-4 text-ink`}>
          Above {cuts[cuts.length - 1]} mmHg, the average prediction is {Math.round(-groups[groups.length - 1].bias)} too
          low.
        </p>
      </Block>
    </>
  )
}
