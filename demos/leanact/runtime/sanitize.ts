// leanfran's TypeScript runtime throws `LeanValidationError` when a JS string
// crossing the boundary contains a lone UTF-16 surrogate. Strings arriving
// from the DOM (IME composition, pasted content, synthetic events) are not
// guaranteed to be well-formed, so every text payload is sanitized before it
// reaches `program.dispatch`.

/**
 * Replaces lone UTF-16 surrogates in `value` with U+FFFD while leaving valid
 * surrogate pairs (such as emoji) intact.
 */
export function sanitizeLeanString(value: string): string {
  // With the `u` flag, a surrogate range only matches surrogates outside a valid pair.
  return value.replace(/[\ud800-\udfff]/gu, "\ufffd")
}
