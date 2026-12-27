import { useLayoutEffect, useRef, useState } from 'react'
import { FILM_HEIGHT, FILM_SECONDS, FILM_WIDTH, filmFrame, POSTER_TIME } from '../art/film'
import { HomeScene } from '../art/HomeScene'
import { BuiltBy, GitHubLink } from '../components/Credits'
import { Avatar } from '../components/examples/Avatar'
import { PEOPLE } from '../components/examples/people'
import { FilmDialog } from '../components/FilmDialog'
import { FaceIcon, FingerIcon, PlayIcon } from '../components/Icons'
import { QrDialog } from '../components/QrDialog'
import { column as pageColumn } from '../components/Page'
import { usePhone } from '../useMediaQuery'

const column = `relative ${pageColumn}`
const card =
  'flex min-h-[88px] items-center gap-3.5 rounded-[14px] bg-paper px-5 py-3 text-left transition-colors hover:bg-white short:min-h-[72px] short:py-2 phone:min-h-[52px] phone:gap-2.5 phone:px-3 phone:py-1.5'
const POSTER = filmFrame(POSTER_TIME, null)

function Words({ title, detail, always = false }: { title: string; detail: string; always?: boolean }) {
  return (
    <span className="min-w-0">
      <b className="block text-[19px] leading-[1.25] font-semibold phone:text-[16px]">{title}</b>
      <small
        className={`mt-0.5 block text-[15px] leading-[1.35] text-ink-2 phone:mt-0 phone:text-[13.5px] phone:leading-[1.3] ${always ? '' : 'phone:hidden'}`}
      >
        {detail}
      </small>
    </span>
  )
}

/** The way in for a first visit: a picture from the film, what it is, and how short it is. */
const WatchButton = ({ onClick }: { onClick: () => void }) => (
  <button
    className="group flex items-center gap-4 rounded-[16px] bg-main p-2 pr-6 text-left text-white transition-colors hover:bg-main-dark phone:w-full phone:gap-3 phone:rounded-[14px] phone:p-1.5 phone:pr-3"
    onClick={onClick}
  >
    <span aria-hidden="true" className="relative w-[152px] flex-none compact:w-[124px] overflow-clip rounded-[10px] short:w-[136px] phone:w-[min(88px,20vw)]! squat:w-[min(74px,20vw)]!">
      <svg
        viewBox={`0 0 ${FILM_WIDTH} ${FILM_HEIGHT}`}
        className="block aspect-video w-full font-sans"
        dangerouslySetInnerHTML={{ __html: POSTER }}
      />
      <span className="absolute inset-0 m-auto grid size-11 place-items-center rounded-[13px] bg-main transition-transform duration-200 ease-out group-hover:scale-110 phone:size-8 phone:rounded-[10px]">
        <PlayIcon className="size-6 phone:size-[18px]" />
      </span>
    </span>
    <span>
      <b className="block text-[21px] leading-[1.2] font-semibold whitespace-nowrap compact:text-[19px] phone:text-[min(17px,4.4vw)]">Watch the full walkthrough</b>
      <small className="mt-1 block text-[15.5px] leading-[1.35] phone:mt-0.5 phone:text-[13.5px] phone:leading-[1.25]">
        See how it works in {FILM_SECONDS} seconds.
      </small>
    </span>
  </button>
)

/** The page is one scene. Words on the wall, the ways to try it on the desk. */
export default function Home() {
  const phone = usePhone()
  const [dialog, setDialog] = useState<'film' | 'qr' | null>(null)
  const [wall, setWall] = useState({ top: 0, height: 0 })
  const above = useRef<HTMLDivElement>(null)
  const words = useRef<HTMLDivElement>(null)
  const tryFinger = () => (phone ? (location.hash = '#/finger') : setDialog('qr'))

  // before the first paint, so that the scene never jumps
  useLayoutEffect(() => {
    // On a phone the person stands under the words; on a computer beside them.
    const measure = () => {
      const top = phone ? words.current!.offsetHeight : 0
      setWall({ top, height: above.current!.offsetHeight - top })
    }
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(above.current!)
    watcher.observe(words.current!)
    return () => watcher.disconnect()
  }, [phone])

  return (
    <div className="relative flex flex-1 flex-col overflow-clip big:[zoom:1.25]">
      {/* pointer events pass through to the page, except on the scene's own button */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 [&>button]:pointer-events-auto [&>button]:z-1" style={{ top: wall.top }}>
        <HomeScene wall={wall.height} />
      </div>

      <div ref={above} className="pointer-events-none relative flex min-h-0 flex-1 flex-col justify-center phone:justify-start">
        <div className={column}>
          <div ref={words} className="pointer-events-auto max-w-[min(560px,44vw)] py-1.5 phone:max-w-none phone:pt-1 phone:pb-2">
            <h1 className="min-w-0 text-[min(54px,3.8vw,7vh)] leading-[1.12] phone:text-[clamp(23px,3.7vh,30px)]">
              Predict your blood pressure from your fingertip or face
            </h1>
            <p className="mt-3 max-w-[46ch] text-[19px] leading-[1.45] text-ink-2 short:mt-2.5 short:text-[17px] compact:text-[17px] tight:text-[16px] phone:mt-1.5 phone:text-[clamp(14px,2vh,16px)] phone:leading-[1.4]">
              This application records your pulse with a camera, then predicts your blood pressure with lightweight machine
              learning models.
              <span className="squat:hidden">
                {' '}
                They were trained and evaluated on hospital recordings processed for this project.
              </span>
            </p>
            <div className="mt-5 tight:mt-3 short:mt-3 phone:mt-2.5">
              <WatchButton onClick={() => setDialog('film')} />
            </div>
          </div>
        </div>
      </div>

      <div className="relative flex-none pt-8 pb-1 short:pt-7 short:pb-1 phone:pt-5 phone:pb-2 squat:pt-3.5 squat:pb-1">
        <div className={column}>
          <div className="grid grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)_minmax(0,1fr)] gap-3.5 phone:grid-cols-2 phone:gap-2">
            <button className={`${card} phone:col-span-2`} onClick={() => (location.hash = '#/examples')}>
              <span
                aria-hidden="true"
                className="flex flex-none [&>svg]:border-2 [&>svg]:border-paper squat:[&>svg:last-child]:hidden [&>svg:not(:first-child)]:-ml-4 phone:[&>svg:not(:first-child)]:-ml-6"
              >
                {PEOPLE.slice(0, 3).map((person) => (
                  <Avatar key={person.id} person={person} />
                ))}
              </span>
              <Words
                always
                title="Try it on real pulse recordings"
                detail="See the app’s prediction next to the person’s actual blood pressure. No camera needed."
              />
            </button>
            <button className={card} onClick={tryFinger}>
              <FingerIcon className="size-7 text-main phone:size-6" />
              <Words title="Try it with your finger" detail="Using your phone’s camera" />
            </button>
            <button className={card} onClick={() => (location.hash = '#/face')}>
              <FaceIcon className="size-7 text-main phone:size-6" />
              <Words title="Try it with your face" detail="Using your computer’s webcam" />
            </button>
          </div>
          <div className="mt-1.5 flex items-center gap-6 text-[15px] leading-[1.35] phone:mt-1.5 phone:block phone:text-[13px]">
            <span className="mr-auto">Your video stays on this device and is never saved.</span>{' '}
            <BuiltBy />
            <span className="phone:hidden">
              <GitHubLink />
            </span>
          </div>
        </div>
      </div>

      {dialog === 'qr' && <QrDialog offerWebcam onClose={() => setDialog(null)} />}
      {dialog === 'film' && (
        <FilmDialog onClose={() => setDialog(null)} onTryFinger={tryFinger} onExamples={() => (location.hash = '#/examples')} />
      )}
    </div>
  )
}
