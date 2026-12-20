// npm fallback for Node 24. Usage: node scripts/build.mjs [demo-name]
import { execFileSync } from 'node:child_process'
import { copyFileSync, cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const demos = readdirSync('demos', { withFileTypes: true })
  .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
  .map(entry => entry.name).sort()
// The site root serves the first example with the site description.
const home = demos[0]
const [target, ...extra] = process.argv.slice(2)
if (extra.length || (target !== undefined && !demos.includes(target))) {
  throw new Error('Usage: node scripts/build.mjs [' + demos.join('|') + ']')
}

// Match webSource in flake.nix. No workspace, hoisting or symlinks between packages.
const ignored = new Set(['node_modules', 'build', 'lake-manifest.json', 'lean-toolchain', 'lakefile.toml', 'deps.hash'])
function filter(path) {
  const name = basename(path)
  return !ignored.has(name) && !name.startsWith('.') && !name.startsWith('dist') &&
    (!name.endsWith('.lean') || name === 'DemoBridge.lean') && !name.endsWith('.tsbuildinfo')
}

const catalog = JSON.stringify(demos.map(slug => JSON.parse(readFileSync('demos/' + slug + '/about.json', 'utf8'))))
const selected = target ? [target] : demos
for (const name of selected) {
  const cwd = 'build/' + name
  rmSync(cwd, { recursive: true, force: true })
  cpSync('demos/' + name, cwd, { recursive: true, filter })
  cpSync('shared', cwd, { recursive: true, filter })
  writeFileSync(cwd + '/catalog.json', catalog)
  copyFileSync('site/about.json', cwd + '/site.json')

  const options = { cwd, stdio: 'inherit' }
  execFileSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], options)
  execFileSync(process.execPath, ['--test'], options)
  execFileSync('npm', ['run', 'build'], options)
}

// Update the web root only once all selected pages have built successfully.
if (!target) rmSync('dist', { recursive: true, force: true })
cpSync('static', 'dist', { recursive: true })
for (const name of selected) {
  rmSync('dist/' + name, { recursive: true, force: true })
  cpSync('build/' + name + '/dist', 'dist/' + name, { recursive: true })
  if (name === home) copyFileSync('build/' + name + '/home/index.html', 'dist/index.html')
}
