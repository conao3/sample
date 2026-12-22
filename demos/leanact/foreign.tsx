import { Check, LoaderCircle, Plus, Trash2, X, type LucideIcon } from 'lucide-react'
import type { ForeignRegistry } from './runtime/render.ts'

const icons: Record<string, LucideIcon> = { loader: LoaderCircle, plus: Plus, trash: Trash2, x: X }
const tones: Record<string, string> = { done: 'state ok', busy: 'state', plain: 'state' }

/** React components that the Lean view refers to by name. */
export const foreign: ForeignRegistry = {
  Icon({ props }) {
    const name = String(props.name)
    const Glyph = icons[name]!
    return <Glyph size={16} aria-hidden className={name === 'loader' ? 'spin' : undefined} />
  },
  Status({ props }) {
    const tone = String(props.tone)
    return <span className={tones[tone]}>
      {tone === 'done' && <Check size={16} aria-hidden />}
      {tone === 'busy' && <LoaderCircle size={16} aria-hidden className="spin" />}
      {props.label}
    </span>
  },
}
