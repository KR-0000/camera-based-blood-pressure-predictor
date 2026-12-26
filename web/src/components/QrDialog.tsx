import qrcode from 'qrcode-generator'
import { Dialog } from './Dialog'

/** The finger page of this website, wherever it is being served from. */
function fingerPageCode() {
  const code = qrcode(0, 'M') // 0: the smallest size that fits
  code.addData(`${location.origin}${location.pathname}#/finger`)
  code.make()
  const size = code.getModuleCount()
  let squares = ''
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) if (code.isDark(y, x)) squares += `M${x} ${y}h1v1h-1z`
  return { size, squares }
}

/** `offerWebcam`: also let a visitor without a phone at hand try the computer's own camera. */
export function QrDialog({ onClose, offerWebcam = false }: { onClose: () => void; offerWebcam?: boolean }) {
  const { size, squares } = fingerPageCode()
  return (
    <Dialog label="Use your phone" onClose={onClose} className="w-[420px] text-center">
      <svg
        viewBox={`-4 -4 ${size + 8} ${size + 8}`}
        role="img"
        aria-label="QR code that opens this website on your phone"
        shapeRendering="crispEdges"
        className="mx-auto mb-3 size-[220px] bg-white"
      >
        <path d={squares} fill="#000" />
      </svg>
      <p className="phone:px-4 phone:pb-4">
        Scan this code to open the finger scan on your phone. It reads your heart rate and, if the signal is clear
        enough, predicts your blood pressure.
      </p>
      {offerWebcam && (
        <>
          <a href="#/webcam" className="mt-3.5 inline-block text-[15px] text-main underline underline-offset-4">
            Use this computer's webcam instead (heart rate only)
          </a>
          <p className="mt-1 text-[14px] text-ink-2">
            This is the least steady option here. It may take a few tries, or not find a pulse at all.
          </p>
        </>
      )}
    </Dialog>
  )
}
