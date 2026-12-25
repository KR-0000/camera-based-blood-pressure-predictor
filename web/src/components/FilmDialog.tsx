import { FilmPlayer } from '../art/FilmPlayer'
import { Dialog } from './Dialog'

interface Props {
  onClose: () => void
  onTryFinger: () => void
  onExamples: () => void
}

export function FilmDialog({ onClose, onTryFinger, onExamples }: Props) {
  return (
    <Dialog
      label="A short example"
      onClose={onClose}
      // As wide as fits while the 16:9 picture and its controls stay on screen.
      className="w-[min(960px,calc(100vw-24px),calc((100dvh-150px)*16/9+32px))] [&>div]:px-4 [&>div]:pb-4 phone:[&>div]:px-2"
    >
      <FilmPlayer onTryFinger={onTryFinger} onExamples={onExamples} />
    </Dialog>
  )
}
