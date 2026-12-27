import { faceScene } from './hero'

/** Where the face goes: the same circle and box as during a scan. Never changes, so it is drawn once. */
const DRAWING = faceScene()

export const FaceInCircle = () => (
  <svg
    className="size-[min(340px,44vh)] flex-none phone:size-[min(180px,20vh)] squat:size-[min(130px,17vh)]"
    viewBox="0 0 200 200"
    role="img"
    aria-label="A face filling the circle, with a box around it"
    dangerouslySetInnerHTML={{ __html: DRAWING }}
  />
)
