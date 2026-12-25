import { GitHubLink } from '../components/Credits'
import { DataSection } from '../components/about/DataSection'
import { ModelSection } from '../components/about/ModelSection'
import { SectionNav, useCurrentSection } from '../components/about/SectionNav'
import { ExternalLink } from '../components/ExternalLink'
import { Page } from '../components/Page'
import { PERSONAL_SITE_URL } from '../links'

const heading = 'mt-[22px] mb-1 text-[20px]'
// links inside text: blue, underlined, with the small arrow on the same line
const textLink = 'inline! text-main underline [&_svg]:ml-1 [&_svg]:inline'

export default function About() {
  const current = useCurrentSection()
  return (
    <Page className="max-w-[1158px]! pt-7 pb-8 short:pt-4 short:pb-4 text-[17px] phone:pt-4 phone:pb-6">
      <div className="grid grid-cols-[130px_minmax(0,1fr)] gap-10 phone:block">
        <SectionNav current={current} className="sticky top-6 flex flex-col self-start phone:hidden" />
        <div>
          <h1 id="about" tabIndex={-1} className="scroll-mt-40">
            About
          </h1>
          <SectionNav className="mt-1 hidden gap-6 phone:flex" />
          <p className="mt-2.5 max-w-[70ch] text-ink-2 phone:text-[16px]">
            This is an educational website. It records your pulse with a camera and uses lightweight machine learning models
            to predict your blood pressure, so you can see how such a prediction is made and how far off it can be.
          </p>
          <div className="mt-2 grid grid-cols-2 gap-12 text-ink-2 phone:grid-cols-1 phone:gap-0">
            <section>
              <h2 className={`${heading} text-ink`}>Project expansions</h2>
              <ul className="list-disc pl-5">
                <li>Reading the pulse from a phone camera or a webcam.</li>
                <li>Running the machine learning models inside the browser, so video never leaves the device.</li>
                <li>This website.</li>
              </ul>
              <h2 className={`${heading} text-ink`}>Built by Kushagra Dhall</h2>
              <p className="flex gap-6">
                <ExternalLink href={PERSONAL_SITE_URL} className="min-h-10 text-main underline">
                  Personal website
                </ExternalLink>
                <span className="text-main [&>a]:underline">
                  <GitHubLink />
                </span>
              </p>
            </section>
            <section>
              <h2 className={`${heading} text-ink`}>Privacy</h2>
              <p>Your video stays on this device and is never saved.</p>
              <h2 className={`${heading} text-ink`}>Limits</h2>
              <p>
                This is an educational prototype. It is not intended for clinical use, diagnosis or treatment. Camera
                predictions have not been checked against a blood pressure monitor and can be far off.
              </p>
              <h2 className={`${heading} text-ink`}>Credits</h2>
              <p>This project started as a Break Through Tech AI Studio team project with Microsoft.</p>
              <p>
                Data source:{' '}
                <ExternalLink href="https://doi.org/10.24432/C5B602" className={textLink}>
                  UCI Cuff-Less Blood Pressure Estimation dataset
                </ExternalLink>
                ,{' '}
                <ExternalLink href="https://creativecommons.org/licenses/by/4.0/" className={textLink}>
                  shared under CC BY 4.0
                </ExternalLink>
                .
              </p>
            </section>
          </div>
          <DataSection />
          <ModelSection />
        </div>
      </div>
    </Page>
  )
}
