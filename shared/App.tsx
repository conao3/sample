import './common.css'
import { Github } from 'lucide-react'
import about from './about.json'
import catalog from './catalog.json'
import Demo from './Demo'
import { Mark } from './Page'

const slug = (name: string) => name.toLowerCase()
const links = [
  ['Blog', 'https://s.conao3.com/'],
  ['Portfolio', 'https://s.conao3.com/en/portfolio/'],
  ['Contributions', 'https://s.conao3.com/en/contributions/'],
  ['Sites', 'https://s.conao3.com/sites/'],
  ['GitHub', 'https://github.com/conao3/'],
  ['X', 'https://x.com/conao_3'],
]
const more = <nav className="links" aria-label="More from conao3">
  {links.map(([label, href]) => <a key={label} href={href}>{label}</a>)}
</nav>

export default function App() {
  return <div className="bench">
    <header className="top">
      <a className="brand" href="/"><Mark size={24} />Sample</a>
      <span className="tagline">Lean 4 libraries you can run in your browser</span>
      <a className="source" href={'https://github.com/conao3/sample/tree/master/demos/' + slug(about.name)}>
        <Github size={16} aria-hidden />Source
      </a>
      <a className="profile" href="https://s.conao3.com/">
        <img src="/icon.jpg" alt="" width="22" height="22" /><span>conao3</span>
      </a>
    </header>
    <nav className="rail" aria-label="Examples">
      <div className="rail-head"><span>Examples</span><span>{catalog.length}</span></div>
      <ul>
        {catalog.map(entry => <li key={entry.name}>
          <a href={'/' + slug(entry.name) + '/'} aria-current={entry.name === about.name ? 'page' : undefined}>
            <span className="rail-name"><b>{entry.name}</b><span>v{entry.version}</span></span>
            <span className="rail-title">{entry.title}</span>
          </a>
        </li>)}
      </ul>
      <div className="rail-foot">
        <p>Each example calls the proved Lean code itself, compiled to TypeScript or WebAssembly. It runs locally in your browser.</p>
        {more}
      </div>
    </nav>
    <nav className="switch" aria-label="Examples">
      {catalog.map(entry => <a key={entry.name} href={'/' + slug(entry.name) + '/'}
        aria-current={entry.name === about.name ? 'page' : undefined}>{entry.name}</a>)}
    </nav>
    <main className="main">
      <Demo />
      <footer className="foot">{more}</footer>
    </main>
  </div>
}
