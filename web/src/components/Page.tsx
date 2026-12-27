import { BuiltBy, GitHubLink } from './Credits'

/** The header and every page keep to this column. */
export const column = 'mx-auto w-full max-w-[1360px] px-8 compact:px-5 phone:px-4'

/** A whole page: what is said stands on the wall, what is used lies on the desk below it. */
export const Page = ({ children }: { children: React.ReactNode }) => (
  <div className="flex min-w-0 flex-1 flex-col big:[zoom:1.25]">{children}</div>
)

/** The desk, to the bottom of the page. `foot` stands left of the credits. */
export function Desk({ children, foot, className = '' }: { children?: React.ReactNode; foot?: React.ReactNode; className?: string }) {
  return (
    // hidden with the header while the page lights a face
    <div data-chrome className={`desk flex flex-none flex-col ${className}`}>
      {children && <div className={`${column} flex-1 pt-5 phone:pt-3`}>{children}</div>}
      <div className={`${column} flex min-h-11 items-center gap-6 text-[15px] phone:min-h-0`}>
        <span className="mr-auto phone:mx-auto">{foot}</span>
        <span className="flex items-center gap-6 phone:hidden">
          <BuiltBy />
          <GitHubLink />
        </span>
      </div>
    </div>
  )
}
