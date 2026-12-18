// From the repository root, regenerate after editing about.json or changing the routes:
// npm install --prefix .claude-dev/metadata --no-save --ignore-scripts --no-audit --no-fund @fontsource/noto-sans-jp@5.3.2 @resvg/resvg-js@2.6.2 satori@0.67.1
// node scripts/metadata.mjs
// The build only needs committed files. Run node scripts/metadata.mjs --check offline.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const base = 'https://sample.conao3.com'
const checking = process.argv.includes('--check')
const slugs = readdirSync('demos', { withFileTypes: true })
  .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
  .map(entry => entry.name).sort()
const pages = ['site', ...slugs].map(slug => {
  assert.match(slug, /^[a-z0-9-]+$/)
  const path = slug === 'site' ? 'site' : `demos/${slug}`
  const { title, name, description } = JSON.parse(readFileSync(`${path}/about.json`, 'utf8'))
  for (const field of [name, title, description]) {
    assert.ok(typeof field === 'string' && field.trim(), path)
    assert.doesNotMatch(field, /[\u00b7\u30fb\u2014\n]/u, path)
  }
  const url = slug === 'site' ? base + '/' : `${base}/${slug}/`
  return { name, title, description, slug, url }
})
function publish(file, contents) {
  const path = 'static/' + file
  if (checking) assert.equal(readFileSync(path, 'utf8'), contents, 'Regenerate ' + file)
  else writeFileSync(path, contents)
}

const agents = ['*', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User',
  'Claude-SearchBot', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot-Extended', 'CCBot']
publish('robots.txt', agents.map(agent => `User-agent: ${agent}
Content-Signal: search=yes, ai-input=yes, ai-train=no
Allow: /
`).join('\n') + `\nSitemap: ${base}/sitemap.xml\n`)

publish('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(page => `  <url><loc>${page.url}</loc></url>`).join('\n')}
</urlset>
`)

publish('llms.txt', `# Sample by conao3

> ${pages[0].description}

[Browse the examples](${base}/)

## Examples

${pages.slice(1).map(page => `- [${page.name}](${page.url}): ${page.description}`).join('\n')}

## Resources

- [Source code](https://github.com/conao3/sample)
- [Author's notes](https://s.conao3.com/)
- [More tools](https://s.conao3.com/sites/)
- [Sitemap](${base}/sitemap.xml)
`)

const cache = (paths, policy) => paths.map(path => `${path}\n  Cache-Control: public, ${policy}\n`).join('\n')
publish('_headers', `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Link: <${base}/sitemap.xml>; rel="sitemap"; type="application/xml", <${base}/llms.txt>; rel="describedby"; type="text/plain"

/llms.txt
  Content-Type: text/plain; charset=utf-8

/robots.txt
  Content-Type: text/plain; charset=utf-8

/sitemap.xml
  Content-Type: application/xml; charset=utf-8

${cache(['/assets/*', '/fonts/*', ...slugs.map(slug => `/${slug}/assets/*`)], 'max-age=31536000, immutable')}
${cache(['/og/*'], 'max-age=3600, stale-while-revalidate=604800')}
${cache(['/favicon.ico', '/favicon.svg', '/apple-touch-icon.png', '/icon.jpg'], 'max-age=86400, stale-while-revalidate=604800')}`)

const icon = radius => `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="${radius}" fill="#142b23"/>
  <path d="M4 20L16 26L28 20V23L16 29L4 23Z" fill="#56c698"/>
  <path d="M4 14L16 20L28 14V17L16 23L4 17Z" fill="#86e6b9"/>
  <path d="M4 10L16 4L28 10L16 16Z" fill="#cdfde0"/>
</svg>
`
publish('favicon.svg', icon(7))

// ICO directory with separate PNG payloads for browser and desktop sizes.
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(images.length, 4)
  let offset = header.length
  images.forEach((png, i) => {
    const start = 6 + i * 16
    header[start] = png.readUInt32BE(16)
    header[start + 1] = png.readUInt32BE(20)
    header.writeUInt16LE(1, start + 4)
    header.writeUInt16LE(32, start + 6)
    header.writeUInt32LE(png.length, start + 8)
    header.writeUInt32LE(offset, start + 12)
    offset += png.length
  })
  return Buffer.concat([header, ...images])
}

async function render() {
  const tools = createRequire(new URL('../.claude-dev/metadata/package.json', import.meta.url))
  const { Resvg } = tools('@resvg/resvg-js')
  const satori = tools('satori').default
  const fonts = [400, 700].map(weight => ({
    name: 'Noto Sans JP', weight,
    data: readFileSync(tools.resolve(`@fontsource/noto-sans-jp/files/noto-sans-jp-latin-${weight}-normal.woff`)),
  }))
  const png = (svg, width) => new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng()
  writeFileSync('static/apple-touch-icon.png', png(icon(0), 180))
  writeFileSync('static/favicon.ico', ico([16, 32].map(size => png(icon(7), size))))
  mkdirSync('static/og', { recursive: true })
  const avatar = 'data:image/jpeg;base64,' + readFileSync('static/icon.jpg').toString('base64')
  const box = (style, children) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } })
  const image = (src, width, height, style) => ({ type: 'img', props: { src, width, height, style } })
  const frame = (width, height, flip) => {
    const rotation = flip ? `rotate(180 ${width / 2} ${height / 2})` : ''
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <defs><linearGradient id="band" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop stop-color="#0cad8e"/><stop offset=".5" stop-color="#188edc"/><stop offset="1" stop-color="#5681ff"/>
      </linearGradient>
      <linearGradient id="fade"><stop offset=".75" stop-color="white"/><stop offset="1" stop-color="black"/></linearGradient>
      <linearGradient id="vertical" x1="0" y1="0" x2="0" y2="1" href="#fade"/>
      <mask id="ends"><rect width="${width}" height="78" fill="url(#fade)"/>
        <rect width="78" height="${height}" fill="url(#vertical)"/></mask></defs>
      <path transform="${rotation}" d="M0 0H${width}V38H78A40 40 0 0 0 38 78V${height}H0Z" fill="url(#band)" mask="url(#ends)"/>
    </svg>`
    const src = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
    return image(src, width, height, { position: 'absolute', ...(flip ? { bottom: 0, right: 0 } : { left: 0, top: 0 }) })
  }
  for (const page of pages) {
    const tree = box({
      width: '100%', height: '100%', boxSizing: 'border-box', padding: '86px 96px 72px', backgroundColor: '#111111', color: '#f2f2f2',
      fontFamily: 'Noto Sans JP', flexDirection: 'column', justifyContent: 'space-between',
    }, [
      frame(760, 420, false), frame(400, 220, true),
      box({ flexDirection: 'column', gap: 20 }, [
        box({ fontSize: 38, color: '#86e6b9', fontWeight: 700 }, page.name),
        box({ display: 'block', fontSize: page.title.length > 28 ? 60 : 70, fontWeight: 700, lineHeight: 1.2 }, page.title),
      ]),
      box({ justifyContent: 'space-between', alignItems: 'center', width: '100%' }, [
        box({ alignItems: 'center', gap: 24 }, [
          image(avatar, 88, 88, { borderRadius: 44 }),
          box({ fontSize: 38, fontWeight: 700 }, 'conao3'),
        ]),
        box({ fontSize: 34, color: '#afafaf' }, 'sample.conao3.com'),
      ]),
    ])
    const svg = await satori(tree, { width: 1200, height: 630, fonts })
    writeFileSync(`static/og/${page.slug}.png`, png(svg, 1200))
  }
}

if (!checking) await render()
function checkPNG(data, width, height) {
  assert.equal(data.readUInt32BE(0), 0x89504e47)
  assert.equal(data.readUInt32BE(16), width)
  assert.equal(data.readUInt32BE(20), height)
}
const favicon = readFileSync('static/favicon.ico')
assert.equal(favicon.readUInt16LE(4), 2)
for (const [index, size] of [16, 32].entries()) {
  checkPNG(favicon.subarray(favicon.readUInt32LE(18 + 16 * index)), size, size)
}
checkPNG(readFileSync('static/apple-touch-icon.png'), 180, 180)
for (const page of pages) checkPNG(readFileSync(`static/og/${page.slug}.png`), 1200, 630)
console.log(`Verified static metadata and icons for ${pages.length} pages.`)
