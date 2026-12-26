import { useState } from 'react'
import { Loop } from '../art/Loop'
import { Avatar } from '../components/examples/Avatar'
import { PEOPLE } from '../components/examples/people'
import { BuiltBy } from '../components/Credits'
import { FilmDialog } from '../components/FilmDialog'
import { FaceIcon, FingerIcon } from '../components/Icons'
import { Page } from '../components/Page'
import { QrDialog } from '../components/QrDialog'
import { usePhone } from '../useMediaQuery'

const tryButton =
  'flex min-h-[68px] items-center gap-3 rounded-[10px] bg-second px-3.5 py-2.5 text-left text-[#15396b] transition-colors hover:bg-second-hover short:min-h-[60px] short:py-1.5 phone:min-h-[52px] phone:py-1.5'

function TryButton(props: { icon: React.ReactNode; title: string; detail: string; onClick: () => void }) {
  return (
    <button className={tryButton} onClick={props.onClick}>
      {props.icon}
      <span>
        <b className="block text-[18px] leading-[1.3] font-semibold phone:text-[17px]">{props.title}</b>
        <small className="block text-[14px] leading-[1.35] text-ink-2">{props.detail}</small>
      </span>
    </button>
  )
}

export default function Home() {
  const phone = usePhone()
  const [dialog, setDialog] = useState<'film' | 'qr' | null>(null)

  // A finger scan needs a phone, so on a computer show the way to one.
  const tryFinger = () => (phone ? (location.hash = '#/finger') : setDialog('qr'))

  return (
    <Page className="min-[901px]:pb-2.5">
      <div className="grid flex-1 grid-cols-[minmax(0,600px)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] items-center gap-10 phone:flex phone:flex-col phone:items-stretch phone:gap-0">
        <div className="min-w-0 py-3 short:py-1.5 phone:pt-[clamp(6px,1.6vh,18px)] phone:pb-0">
          <h1 className="text-[min(40px,max(30px,5.2vh))] leading-[1.16] phone:text-[clamp(23px,3.8vh,30px)]">
            Predict your blood pressure from your fingertip or face
          </h1>
          <p className="mt-3 max-w-[58ch] text-ink-2 short:mt-2 phone:mt-1.5 phone:text-[clamp(14.5px,2.1vh,16px)] phone:leading-[1.4]">
            This application records your pulse with a camera, then uses lightweight machine learning models to predict
            your blood pressure.
          </p>
          <div className="mt-5 grid gap-3 short:mt-3 short:gap-2.5 phone:mt-[clamp(8px,1.6vh,16px)] phone:gap-2">
            <button
              className="flex w-full items-center gap-[18px] rounded-[10px] bg-main p-3 text-left text-white transition-colors hover:bg-main-dark short:px-2.5 short:py-2 phone:gap-3 phone:px-2.5 phone:py-2"
              onClick={() => (location.hash = '#/examples')}
            >
              <span
                aria-hidden="true"
                className="flex -space-x-4 phone:-space-x-6 squat:[&>svg:last-child]:hidden [&>svg]:border-2 [&>svg]:border-main"
              >
                {PEOPLE.slice(0, 3).map((person) => (
                  <Avatar key={person.id} person={person} />
                ))}
              </span>
              <span>
                <b className="block text-[23px] leading-tight font-semibold phone:text-[18px]">Try it on real pulse recordings</b>
                <small className="mt-0.5 block text-[16px] leading-[1.35] phone:text-[14px]">
                  See the app's prediction next to the person's actual blood pressure. No camera needed.
                </small>
              </span>
            </button>
            <div className="grid grid-cols-2 gap-3 phone:grid-cols-1 phone:gap-2">
              <TryButton
                icon={<FingerIcon className="size-[26px]" />}
                title="Try it with your finger"
                detail="Heart rate, using your phone's camera"
                onClick={tryFinger}
              />
              <TryButton
                icon={<FaceIcon className="size-[26px]" />}
                title="Try it with your face"
                detail={phone ? "Using your phone's front camera" : "Using your computer's webcam"}
                onClick={() => (location.hash = '#/face')}
              />
            </div>
            <p className="text-center text-[15px] leading-[1.35] text-ink-2 phone:text-[13px]">
              Your video stays on this device and is never saved.
            </p>
            <p className="hidden text-center text-[13px] leading-[1.2] text-ink-2 phone:block">
              <BuiltBy />
            </p>
          </div>
        </div>
        {/* the animation takes only the space the words and buttons leave */}
        <div className="relative min-h-0 min-w-0 self-stretch phone:min-h-[56px] phone:flex-1">
          <div className="absolute inset-0">
            <Loop onWalkthrough={() => setDialog('film')} />
          </div>
        </div>
      </div>

      {dialog === 'qr' && <QrDialog offerWebcam onClose={() => setDialog(null)} />}
      {dialog === 'film' && (
        <FilmDialog
          onClose={() => setDialog(null)}
          onTryFinger={() => (phone ? (location.hash = '#/finger') : setDialog('qr'))}
          onExamples={() => (location.hash = '#/examples')}
        />
      )}
    </Page>
  )
}
