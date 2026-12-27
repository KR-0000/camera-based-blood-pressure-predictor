import { GitHubLink } from '../components/Credits'
import { DataSection } from '../components/about/DataSection'
import { ModelSection } from '../components/about/ModelSection'
import { SectionNav, useCurrentSection } from '../components/about/SectionNav'
import { ExternalLink } from '../components/ExternalLink'
import { column, Desk, Page } from '../components/Page'
import { PERSONAL_SITE_URL } from '../links'

const heading = 'mt-5 mb-1 text-[19px] text-ink first:mt-0'
// links inside text: underlined, with the small arrow held to the last word by a word joiner
const textLink = 'inline! text-main underline [&_svg]:ml-1 [&_svg]:inline'

export default function About() {
  const current = useCurrentSection()
  return (
    <Page>
      <div className={`${column} pt-3 pb-10 text-[17px] phone:pt-1.5 phone:pb-7 phone:text-[16px]`}>
        <h1 id="about" tabIndex={-1} className="scroll-mt-40">
          About
        </h1>
        <SectionNav className="mt-1 flex gap-6" />
        <div className="mt-3 grid grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,4fr)] gap-14 text-ink-2 compact:gap-8 phone:grid-cols-1 phone:gap-5">
          <p className="text-[21px] leading-[1.5] text-ink compact:text-[19px] phone:text-[17px]">
            This is an educational prototype. It records your pulse with a camera and uses lightweight machine learning models
            to predict your blood pressure, so you can see how such a prediction is made and how far off it can be.
          </p>
          <div>
            <h2 className={heading}>Project expansions</h2>
            <ul className="list-disc pl-5">
              <li>Reading the pulse from a phone camera or a webcam.</li>
              <li>Running the machine learning models inside the browser, so video never leaves the device.</li>
              <li>This website.</li>
            </ul>
            <h2 className={heading}>Built by Kushagra Dhall</h2>
            <p className="flex gap-6">
              <ExternalLink href={PERSONAL_SITE_URL} className="min-h-10 text-main underline">
                Personal website
              </ExternalLink>
              <span className="text-main [&>a]:underline">
                <GitHubLink />
              </span>
            </p>
          </div>
          <div>
            <h2 className={heading}>Privacy</h2>
            <p>Your video stays on this device and is never saved.</p>
            <h2 className={heading}>Limits</h2>
            <p>
              This is an educational prototype. It is not intended for clinical use, diagnosis or treatment. Camera
              predictions have not been checked against a blood pressure monitor and can be far off.
            </p>
            <h2 className={heading}>Credits</h2>
            <p>This project started as a Break Through Tech AI Studio team project with Microsoft.</p>
            <p>
              Data source:{' '}
              <ExternalLink href="https://doi.org/10.24432/C5B602" className={textLink}>
                UCI Cuff-Less Blood Pressure Estimation dataset{'\u2060'}
              </ExternalLink>
              ,{' '}
              <ExternalLink href="https://creativecommons.org/licenses/by/4.0/" className={`${textLink} whitespace-nowrap`}>
                shared under CC BY 4.0
              </ExternalLink>
              .
            </p>
          </div>
        </div>
      </div>
      <Desk className="pb-3">
        <div className="grid grid-cols-[132px_minmax(0,1fr)] gap-6 pt-3 text-[17px] phone:block phone:pt-1 phone:text-[16px]">
          <SectionNav current={current} className="sticky top-6 flex flex-col self-start phone:hidden" />
          <div className="grid min-w-0 gap-6 phone:gap-4">
            <DataSection />
            <ModelSection />
          </div>
        </div>
      </Desk>
    </Page>
  )
}
