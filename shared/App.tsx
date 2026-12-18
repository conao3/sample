import '@fontsource-variable/inter'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './common.css'
import { ArrowLeft, ArrowUpRight, Github } from 'lucide-react'
import metadata from './about.json'
import Demo from './Demo'

const about: typeof metadata & { repo?: string, version?: string, theme?: string } = metadata
const github = 'https://github.com/conao3/'
const source = github + 'sample' + (about.repo ? '/tree/master/demos/' + about.name.toLowerCase() : '')

export default function App() {
  return <>
    <header className="mast">
      <div className="wrap">
        <a className="brand" href="/"><img src="/favicon.svg" width="32" height="32" alt="" />Sample</a>
        <a href="https://s.conao3.com/" className="credit">by conao3</a>
        <a className="source" href={source}><Github size={17} /> Source <ArrowUpRight size={15} /></a>
      </div>
    </header>
    <main className="wrap" data-theme={about.theme}>
      {about.repo && <div className="intro">
        <a className="back" href="/"><ArrowLeft size={16} /> All examples</a>
        <a className="project" href={github + about.repo + '/tree/v' + about.version}>
          {about.name} <span>v{about.version}</span><ArrowUpRight size={15} />
        </a>
        <h1>{about.title}</h1>
        <p>{about.description}</p>
      </div>}
      <Demo />
      {about.repo && <p className="local">Runs locally in your browser with {about.name} / {about.name === 'leancents' ? 'Lean → TypeScript' : 'Lean → C → WebAssembly'} via <a href={github + 'lean-leanfran'}>leanfran</a></p>}
    </main>
    <footer>
      <div className="wrap">
        <a className="profile" href="https://s.conao3.com/"><img src="/icon.jpg" alt="" width="32" height="32" />conao3</a>
        <nav aria-label="More from conao3">
          <a href="https://s.conao3.com/">Blog</a>
          <a href="https://s.conao3.com/en/portfolio/">Portfolio</a>
          <a href="https://s.conao3.com/en/contributions/">Contributions</a>
          <a href="https://s.conao3.com/sites/">Sites</a>
          <a href={github}>GitHub</a>
          <a href="https://x.com/conao_3">X</a>
        </nav>
      </div>
    </footer>
  </>
}
