import { useRef, useState } from 'react'
import { useHotkey } from '@tanstack/react-hotkeys'
import { Button, Input, Link, SearchField } from 'react-aria-components'
import { ArrowUpRight, Search, X } from 'lucide-react'
import catalog from './catalog.json'
import { Illustration } from './Illustrations'
import './demo.css'

export default function Demo() {
  const [query, setQuery] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useHotkey('/', () => input.current?.focus(), { ignoreInputs: true, preventDefault: true })
  const terms = query.toLowerCase().trim().split(/\s+/)
  const projects = catalog.filter(project => {
    const text = [project.name, project.title, project.description, project.repo].join(' ').toLowerCase()
    return terms.every(term => text.includes(term))
  })

  return <div className="gallery">
    <div className="gallery-hero">
      <div>
        <h1>Interactive examples</h1>
        <p>Try Lean 4 libraries with your own inputs, right in your browser.</p>
      </div>
      <SearchField className="gallery-search" aria-label="Search examples" value={query} onChange={setQuery}>
        <Search size={18} aria-hidden/>
        <Input ref={input} placeholder="Search examples" aria-keyshortcuts="/" />
        {query ? <Button aria-label="Clear search"><X size={17} aria-hidden/></Button> : <kbd aria-hidden>/</kbd>}
      </SearchField>
    </div>
    <div role="status" className="gallery-announcement">
      {query && `${projects.length} ${projects.length === 1 ? 'example' : 'examples'} found`}
    </div>
    {projects.length > 0
      ? <ul className="gallery-grid">
          {projects.map(project =>
            <li key={project.repo}>
              <Link className="gallery-card" href={`/${project.name.toLowerCase()}/`}>
                <div className="gallery-art" data-theme={project.theme}>
                  <Illustration theme={project.theme} />
                </div>
                <div className="gallery-info">
                  <div className="gallery-name">
                    <h2>{project.name}</h2>
                    <span className="gallery-version">v{project.version}</span>
                  </div>
                  <p>{project.description}</p>
                  <div className="gallery-action">Open example <ArrowUpRight size={20} aria-hidden/></div>
                </div>
              </Link>
            </li>
          )}
        </ul>
      : <div className="gallery-empty">
          <h2>No matching examples</h2>
          <Button className="btn" onPress={() => { setQuery(''); input.current?.focus() }}>
            Show all examples
          </Button>
        </div>}
  </div>
}
