import './common.css'
import { useEffect } from 'react'
import { CodeXml } from 'lucide-react'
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
  ['Privacy Policy', 'https://s.conao3.com/en/privacy/'],
]
const more = <nav className="links" aria-label="More from conao3">
  {links.map(([label, href]) => <a key={label} href={href}>{label}</a>)}
</nav>

export default function App() {
  useEffect(() => {
    const ins = document.querySelector<HTMLElement>('ins.adsbygoogle')
    if (!ins || ins.dataset.adsbygooglePushed === 'true') return
    ins.dataset.adsbygooglePushed = 'true'
    try {
      const target = window as Window & { adsbygoogle?: unknown[] }
      target.adsbygoogle = target.adsbygoogle || []
      target.adsbygoogle.push({})
    } catch {}
  }, [])
  return <div className="bench">
    <header className="top">
      <a className="brand" href="/"><Mark size={24} />Sample</a>
      <span className="tagline">Lean 4 libraries you can run in your browser</span>
      <a className="source" href={'https://github.com/conao3/sample/tree/master/demos/' + slug(about.name)}>
        <CodeXml size={16} aria-hidden />Source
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
        <p>Each example runs verified Lean code compiled to TypeScript or WebAssembly.</p>
        {more}
      </div>
    </nav>
    <nav className="switch" aria-label="Examples">
      {catalog.map(entry => <a key={entry.name} href={'/' + slug(entry.name) + '/'}
        aria-current={entry.name === about.name ? 'page' : undefined}>{entry.name}</a>)}
    </nav>
    <main className="main">
      <Demo />
      <aside className="ad-slot" aria-label="Advertisements">
        <span className="ad-slot-label">Advertisements</span>
        <ins className="adsbygoogle" style={{ display: 'block' }} data-ad-client="ca-pub-6967466971667895" data-ad-slot="3754437666" data-ad-format="auto" data-full-width-responsive="true" />
      </aside>
      <footer className="foot">{more}</footer>
    </main>
  </div>
}
