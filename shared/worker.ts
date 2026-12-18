type Runtime = { ccall: (name: string, type: string, types: string[], args: string[]) => string }
let runtime: Promise<Runtime> | undefined

self.onmessage = async ({ data: { id, input, url } }) => {
  try {
    runtime ??= import(/* @vite-ignore */ url).then(module => module.default())
    const engine = await runtime
    const output = engine.ccall('run', 'string', ['string'], [input])
    self.postMessage({ id, output })
  } catch {
    self.postMessage({ id })
  }
}
