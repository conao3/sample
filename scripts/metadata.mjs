// From the repository root, regenerate after editing about.json or changing the routes:
// npm install --prefix .claude-dev/metadata --no-save --ignore-scripts --no-audit --no-fund @fontsource/ibm-plex-sans@5.3.0 @resvg/resvg-js@2.6.2 satori@0.67.1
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
assert.ok(!slugs.includes('site'), 'demos/site conflicts with the homepage image at /og/site.png')
const pages = ['site', ...slugs].map(slug => {
  assert.match(slug, /^[a-z0-9-]+$/)
  const path = slug === 'site' ? 'site' : `demos/${slug}`
  const { title, name, description } = JSON.parse(readFileSync(`${path}/about.json`, 'utf8'))
  for (const field of [name, title, description]) {
    assert.ok(typeof field === 'string' && field.trim(), path)
    assert.doesNotMatch(field, /[\u00b7\u30fb\u2014\n]/u, path)
  }
  if (slug !== 'site') assert.equal(name.toLowerCase(), slug, path + '/about.json name must match the directory ignoring case')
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

publish('ads.txt', `google.com, pub-6967466971667895, DIRECT, f08c47fec0942fa0
`)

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

/ads.txt
  Content-Type: text/plain; charset=utf-8

/sitemap.xml
  Content-Type: application/xml; charset=utf-8

${cache(['/fonts/*', ...slugs.map(slug => `/${slug}/assets/*`)], 'max-age=31536000, immutable')}
${cache(['/og/*'], 'max-age=3600, stale-while-revalidate=604800')}
${cache(['/favicon.ico', '/favicon.svg', '/apple-touch-icon.png', '/icon.jpg'], 'max-age=86400, stale-while-revalidate=604800')}`)

// The turnstile ⊢ reads as "proves" and stays legible at 16 px.
const icon = radius => `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="${radius}" fill="#18181b"/>
  <path d="M11 8v16M11 16h11" stroke="#ffffff" stroke-width="3" fill="none"/>
</svg>
`
publish('favicon.svg', icon(6))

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
  const fonts = [400, 600].map(weight => ({
    name: 'IBM Plex Sans', weight,
    data: readFileSync(tools.resolve(`@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-${weight}-normal.woff`)),
  }))
  const png = (svg, width) => new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng()
  writeFileSync('static/apple-touch-icon.png', png(icon(0), 180))
  writeFileSync('static/favicon.ico', ico([16, 32].map(size => png(icon(6), size))))
  mkdirSync('static/og', { recursive: true })
  const data = (type, bytes) => `data:${type};base64,` + Buffer.from(bytes).toString('base64')
  const avatar = data('image/jpeg', readFileSync('static/icon.jpg'))
  const mark = data('image/svg+xml', icon(6))
  const box = (style, children) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } })
  const image = (src, width, height, style) => ({ type: 'img', props: { src, width, height, style } })
  for (const page of pages) {
    const tree = box({
      width: '100%', height: '100%', boxSizing: 'border-box', padding: '72px 88px 64px', backgroundColor: '#ffffff', color: '#18181b',
      fontFamily: 'IBM Plex Sans', flexDirection: 'column', justifyContent: 'space-between', border: '2px solid #e4e4e7',
    }, [
      box({ alignItems: 'center', gap: 20, fontSize: 36, fontWeight: 600 }, [
        image(mark, 56, 56), 'Sample',
        ...(page.slug === 'site' ? [] : [box({ color: '#a1a1aa', fontWeight: 400 }, '/'), box({ color: '#71717a', fontWeight: 400 }, page.name)]),
      ]),
      box({ flexDirection: 'column', gap: 24 }, [
        box({ display: 'block', fontSize: page.title.length > 28 ? 64 : 72, fontWeight: 600, lineHeight: 1.15, letterSpacing: -1.5 }, page.title),
        ...(page.slug === 'site'
          ? [box({ gap: 16, fontSize: 28, color: '#71717a' },
              pages.slice(1).map(demo => box({ padding: '6px 14px', border: '2px solid #e4e4e7', borderRadius: 8, color: '#3f3f46' }, demo.name)))]
          : []),
      ]),
      box({ justifyContent: 'space-between', alignItems: 'center', width: '100%', paddingTop: 32, borderTop: '2px solid #e4e4e7' }, [
        box({ alignItems: 'center', gap: 20 }, [
          image(avatar, 64, 64, { borderRadius: 32 }),
          box({ fontSize: 32, fontWeight: 600 }, 'conao3'),
        ]),
        box({ fontSize: 30, color: '#71717a' }, 'sample.conao3.com'),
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
