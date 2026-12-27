import { useEffect, useState } from 'react'
import { Avatar } from '../components/examples/Avatar'
import { PEOPLE } from '../components/examples/people'
import { PersonDetail, type Recording } from '../components/examples/PersonDetail'
import { secondaryButton } from '../components/button'
import { column, Desk, Page } from '../components/Page'

export default function Examples() {
  const [recordings, setRecordings] = useState<Recording[] | 'failed'>()
  const [picked, setPicked] = useState(PEOPLE[0])
  const [cleaned, setCleaned] = useState(true)

  const load = () => {
    setRecordings(undefined)
    fetch(`${import.meta.env.BASE_URL}data/examples.json`)
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then(setRecordings, () => setRecordings('failed'))
  }
  useEffect(load, [])

  // The picked person's row is the same paper as the sheet, so where they meet the corner is square.
  const corner =
    picked === PEOPLE[0] ? 'rounded-tl-none' : picked === PEOPLE[PEOPLE.length - 1] ? 'phone:rounded-tr-none' : ''

  return (
    <Page>
      <div className={`${column} flex items-start gap-14 pt-2 pb-4 compact:gap-8 short:pt-1 short:pb-3 phone:block phone:pt-1.5 phone:pb-3`}>
        <h1 className="max-w-[13em]">Try it on real pulse recordings</h1>
        <p className="mt-1 max-w-[66ch] text-[17px] leading-[1.45] text-ink-2 phone:text-[14.5px] phone:leading-[1.4]">
          Pick a person and press “Predict blood pressure”. You will see the app’s prediction next to their actual blood
          pressure, taken by a hospital monitor. The recordings are real and deidentified. The names and faces are
          fictional.
        </p>
      </div>
      <Desk className="grow phone:pb-[68px]">
        <div className="grid grid-cols-[210px_minmax(0,1fr)] items-start phone:grid-cols-[minmax(0,1fr)]">
          <ul aria-label="People" className="phone:grid phone:grid-cols-6">
            {PEOPLE.map((person) => (
              <li key={person.id}>
                <button
                  aria-pressed={picked === person}
                  onClick={() => setPicked(person)}
                  className={`flex w-full items-center gap-3.5 rounded-l-[14px] py-1.5 pr-3 pl-2.5 text-left text-[18px] short:py-1 phone:flex-col phone:gap-0.5 phone:rounded-t-[12px] phone:rounded-bl-none phone:px-0 phone:py-1.5 phone:text-[13px] ${picked === person ? 'bg-paper font-semibold' : 'hover:bg-desk-shade'}`}
                >
                  <Avatar person={person} />
                  <span>{person.name}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className={`min-w-0 rounded-[18px] bg-paper ${corner}`}>
            {Array.isArray(recordings) ? (
              <PersonDetail
                key={picked.id}
                person={picked}
                recording={recordings.find((r) => r.id === picked.id)!}
                cleaned={cleaned}
                onCleaned={setCleaned}
              />
            ) : (
              <div role="status" className="grid min-h-[380px] place-content-center p-6 text-center text-ink-2">
                {recordings === 'failed' ? (
                  <>
                    <p className="mb-3">The recordings did not load. Check your connection.</p>
                    <button className={secondaryButton} onClick={load}>
                      Try again
                    </button>
                  </>
                ) : (
                  'Getting ready'
                )}
              </div>
            )}
          </div>
        </div>
      </Desk>
    </Page>
  )
}
