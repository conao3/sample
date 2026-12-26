let worker: Worker | undefined
let active: ((error: Error) => void) | undefined
let timer: number
let id = 0

export class InputError extends Error {}

export function checkInput(input: string) {
  if (input.includes('\0')) throw new InputError('Input contains a NUL character.')
  // With the `u` flag, a surrogate range only matches surrogates outside a valid pair.
  if (/[\ud800-\udfff]/u.test(input)) throw new InputError('Input contains an unpaired surrogate.')
  if (input.length > 65536) throw new InputError('Input is too long.')
}

// Each editor only needs the latest result. Keep the loaded runtime between edits.
export function runLean(input: string): Promise<string> {
  return new Promise((resolve, reject) => {
    active?.(new Error('Superseded'))
    clearTimeout(timer)
    checkInput(input)
    const current = worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    const request = ++id
    active = reject
    const fail = () => {
      clearTimeout(timer)
      current.terminate()
      active = worker = undefined
      reject(new Error('Lean execution failed'))
    }
    current.onerror = fail
    current.onmessage = ({ data }) => {
      if (data.id !== request) return
      if (typeof data.output !== 'string') return fail()
      clearTimeout(timer)
      active = undefined
      resolve(data.output)
    }
    timer = window.setTimeout(fail, 15000)
    current.postMessage({ input, id: request, url: new URL(import.meta.env.BASE_URL + 'engine/engine.mjs', location.origin).href })
  })
}
