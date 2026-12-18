import { readFile, writeFile } from 'node:fs/promises'
import { html } from './dist-ssr/entry-server.js'
import about from './about.json' with { type: 'json' }

const slug = about.repo ? about.name.toLowerCase() : 'site'
const origin = 'https://sample.conao3.com'
const url = origin + (about.repo ? '/' + slug + '/' : '/')
const title = about.repo ? about.name + ' | ' + about.title : 'Sample | ' + about.title
const image = origin + '/og/' + slug + '.png'
const escape = s => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
const ld = {
  '@context': 'https://schema.org', '@type': about.repo ? 'WebApplication' : 'WebSite',
  url, name: about.name, description: about.description, image,
  author: { '@type': 'Person', name: 'conao3', url: 'https://s.conao3.com/' },
  ...(about.repo && { applicationCategory: 'DeveloperApplication', operatingSystem: 'Web', softwareVersion: about.version }),
}
const head = `<title>${escape(title)}</title>
  <link rel="canonical" href="${url}">
  <meta name="description" content="${escape(about.description)}">
  <meta name="keywords" content="Lean 4, leanfran, ${escape(about.name)}, interactive examples">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(about.description)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:creator" content="@conao_3">
  <script type="application/ld+json">${JSON.stringify(ld).replaceAll('<', '\\u003c')}</script>`
const page = await readFile('dist/index.html', 'utf8')
await writeFile('dist/index.html', page.replace('<!--metadata-->', () => head).replace('<!--content-->', () => html))
