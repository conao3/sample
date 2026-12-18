// npm fallback for Node 24. Usage: node scripts/build.mjs [site|demo-name]
import { execFileSync } from 'node:child_process'
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const demos = readdirSync('demos', { withFileTypes: true })
  .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
  .map(entry => entry.name).sort()
const pages = ['site', ...demos]
const [target, ...extra] = process.argv.slice(2)
if (extra.length || (target !== undefined && !pages.includes(target))) {
  throw new Error('Usage: node scripts/build.mjs [' + pages.join('|') + ']')
}

// Match webSource in flake.nix. No workspace, hoisting or symlinks between packages.
const ignored = new Set(['node_modules', 'build', 'lake-manifest.json', 'lean-toolchain', 'lakefile.toml', 'deps.hash'])
function filter(path) {
  const name = basename(path)
  return !ignored.has(name) && !name.startsWith('.') && !name.startsWith('dist') &&
    (!name.endsWith('.lean') || name === 'DemoBridge.lean') && !name.endsWith('.tsbuildinfo')
}

const selected = target ? [target] : pages
for (const name of selected) {
  const cwd = 'build/' + name
  const source = name === 'site' ? name : 'demos/' + name
  rmSync(cwd, { recursive: true, force: true })
  cpSync(source, cwd, { recursive: true, filter })
  cpSync('shared', cwd, { recursive: true, filter })
  if (name === 'site') {
    const catalog = demos.map(slug => JSON.parse(readFileSync('demos/' + slug + '/about.json', 'utf8')))
    writeFileSync(cwd + '/catalog.json', JSON.stringify(catalog))
  }

  const options = { cwd, stdio: 'inherit' }
  execFileSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], options)
  execFileSync(process.execPath, ['--test'], options)
  execFileSync('npm', ['run', 'build'], options)
}

// Update the web root only once all selected pages have built successfully.
if (!target) rmSync('dist', { recursive: true, force: true })
cpSync('static', 'dist', { recursive: true })
for (const name of selected) {
  const output = name === 'site' ? 'dist' : 'dist/' + name
  if (target && name !== 'site') rmSync(output, { recursive: true, force: true })
  cpSync('build/' + name + '/dist', output, { recursive: true })
}
