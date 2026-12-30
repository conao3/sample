import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { html } from './dist-ssr/entry-server.js'
import about from './about.json' with { type: 'json' }
import catalog from './catalog.json' with { type: 'json' }
import site from './site.json' with { type: 'json' }

const origin = 'https://sample.conao3.com'
const author = { '@type': 'Person', name: 'conao3', url: 'https://s.conao3.com/' }
const escape = s => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

function head({ title, description, keyword, url, image, ld }) {
  return `<title>${escape(title)}</title>
  <link rel="canonical" href="${url}">
  <meta name="description" content="${escape(description)}">
  <meta name="keywords" content="Lean 4, leanfran, ${escape(keyword)}, interactive examples">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:creator" content="@conao_3">
  <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...ld }).replaceAll('<', '\\u003c')}</script>
  <meta name="google-adsense-account" content="ca-pub-6967466971667895">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6967466971667895" crossorigin="anonymous"></script>`
}

const slug = about.name.toLowerCase()
const url = origin + '/' + slug + '/'
const image = origin + '/og/' + slug + '.png'
const page = await readFile('dist/index.html', 'utf8')
const fill = metadata => page.replace('<!--metadata-->', () => head(metadata)).replace('<!--content-->', () => html)

await writeFile('dist/index.html', fill({
  title: about.name + ' | ' + about.title, description: about.description, keyword: about.name, url, image,
  ld: {
    '@type': 'WebApplication', url, name: about.name, description: about.description, image, author,
    applicationCategory: 'DeveloperApplication', operatingSystem: 'Web', softwareVersion: about.version,
  },
}))

if (catalog[0].name === about.name) {
  const home = origin + '/'
  const cover = origin + '/og/site.png'
  await mkdir('home', { recursive: true })
  await writeFile('home/index.html', fill({
    title: site.name + ' | ' + site.title, description: site.description, keyword: catalog.map(entry => entry.name).join(', '), url: home, image: cover,
    ld: { '@type': 'WebSite', url: home, name: site.name, description: site.description, image: cover, author },
  }))
}
