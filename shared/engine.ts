let worker: Worker | undefined
let active: ((error: Error) => void) | undefined
let timer: number
let id = 0

// Each editor only needs the latest result. Keep the loaded runtime between edits.
export function runLean(input: string): Promise<string> {
  return new Promise((resolve, reject) => {
    active?.(new Error('Superseded'))
    clearTimeout(timer)
    if (input.includes('\0') || input.length > 65536) {
      reject(new RangeError('Input exceeds 65,536 characters or contains a NUL character.'))
      return
    }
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
