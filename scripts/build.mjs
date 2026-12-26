// npm fallback for Node 24. Usage: node scripts/build.mjs [demo-name]
import { spawn } from 'node:child_process'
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
async function build(name) {
  const cwd = 'build/' + name
  rmSync(cwd, { recursive: true, force: true })
  cpSync('demos/' + name, cwd, { recursive: true, filter })
  cpSync('shared', cwd, { recursive: true, filter })
  writeFileSync(cwd + '/catalog.json', catalog)
  copyFileSync('site/about.json', cwd + '/site.json')

  // Demos build at the same time, so keep each one's output together.
  const output = []
  const run = (command, ...args) => new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: target ? 'inherit' : ['ignore', 'pipe', 'pipe'] })
    child.stdout?.on('data', chunk => output.push(chunk))
    child.stderr?.on('data', chunk => output.push(chunk))
    child.on('error', reject)
    child.on('close', (code, signal) => code === 0 ? resolve()
      : reject(new Error(name + ': ' + [command, ...args].join(' ') + ' failed (' + (signal ?? code) + ')')))
  })
  try {
    await run('npm', 'ci', '--ignore-scripts', '--no-audit', '--no-fund')
    await run(process.execPath, '--test')
    await run('npm', 'run', 'build')
  } finally {
    if (!target) process.stdout.write('\n== ' + name + ' ==\n' + Buffer.concat(output))
  }
}

const failures = (await Promise.allSettled(selected.map(build))).filter(result => result.status === 'rejected')
if (failures.length) throw new AggregateError(failures.map(result => result.reason), 'Build failed, dist is unchanged')

// Update the web root only once all selected pages have built successfully.
if (!target) rmSync('dist', { recursive: true, force: true })
cpSync('static', 'dist', { recursive: true })
for (const name of selected) {
  rmSync('dist/' + name, { recursive: true, force: true })
  cpSync('build/' + name + '/dist', 'dist/' + name, { recursive: true })
  if (name === home) copyFileSync('build/' + name + '/home/index.html', 'dist/index.html')
}
