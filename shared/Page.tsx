import type { ReactNode } from 'react'
import about from './about.json'

export function Mark({ size }: { size: number }) {
  return <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
    <rect width="32" height="32" rx="6" fill="#18181b" />
    <path d="M11 8v16M11 16h11" stroke="#fff" strokeWidth="3" fill="none" />
  </svg>
}

/** Title, actions and the library release that runs this page. */
export function PageHead({ children }: { children?: ReactNode }) {
  return <div className="head">
    <div>
      <h1>{about.title}</h1>
      <p className="meta">
        <a href={'https://github.com/conao3/' + about.repo + '/releases/tag/v' + about.version}>
          {about.name} <span className="mono">v{about.version}</span>
        </a> · {about.runtime}
      </p>
    </div>
    {children && <div className="actions">{children}</div>}
  </div>
}

export function Section({ title, children }: { title: ReactNode, children: ReactNode }) {
  return <section className="section">
    <h2>{title}</h2>
    {children}
  </section>
}
