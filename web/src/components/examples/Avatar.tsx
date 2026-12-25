import { portrait, type Person } from './people'

export function Avatar({ person }: { person: Person }) {
  return (
    <svg
      viewBox="10 6 100 100"
      aria-hidden="true"
      className="size-[52px] flex-none rounded-full bg-second phone:size-11"
      // our own fixed drawing text, never anything a visitor typed
      dangerouslySetInnerHTML={{ __html: portrait(person) }}
    />
  )
}
