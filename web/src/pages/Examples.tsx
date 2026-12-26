import { useEffect, useState } from 'react'
import { Avatar } from '../components/examples/Avatar'
import { PEOPLE } from '../components/examples/people'
import { PersonDetail, type Recording } from '../components/examples/PersonDetail'
import { secondaryButton } from '../components/button'
import { Page } from '../components/Page'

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

  return (
    <Page className="pt-[22px] pb-[18px] short:pt-3 short:pb-2 phone:pt-3 phone:pb-[76px]">
      <h1>Try it on real pulse recordings</h1>
      <p className="mt-1 text-ink-2 phone:text-[14.5px] phone:leading-[1.4]">
        Pick a person and press “Predict blood pressure”. You will see the app's prediction next to their actual blood
        pressure, taken by a hospital monitor. The recordings are real and deidentified. The names and faces are fictional.
      </p>
      <div className="mt-4 grid grid-cols-[200px_minmax(0,1fr)] items-start gap-5 phone:mt-2.5 phone:grid-cols-[minmax(0,1fr)] phone:gap-2.5">
        <ul aria-label="People" className="grid gap-1 phone:grid-cols-6 phone:gap-0.5">
          {PEOPLE.map((person) => (
            <li key={person.id}>
              <button
                aria-pressed={picked === person}
                onClick={() => setPicked(person)}
                className={`flex w-full items-center gap-3 rounded-[10px] px-2 py-1.5 text-left hover:bg-second phone:flex-col phone:gap-0.5 phone:px-0 phone:py-1 phone:text-[13px] ${picked === person ? 'bg-second font-semibold' : ''}`}
              >
                <Avatar person={person} />
                <span>{person.name}</span>
              </button>
            </li>
          ))}
        </ul>
        {Array.isArray(recordings) ? (
          <PersonDetail
            key={picked.id}
            person={picked}
            recording={recordings.find((r) => r.id === picked.id)!}
            cleaned={cleaned}
            onCleaned={setCleaned}
          />
        ) : (
          <div role="status" className="rounded-xl bg-white p-6 text-center text-ink-2">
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
    </Page>
  )
}
