/**
 * Replaces lone UTF-16 surrogates in every string field with U+FFFD.
 * The generated API throws on them, and DOM input is not guaranteed to be well-formed.
 */
export function wellFormed<T extends object>(fields: T): T {
  // With the `u` flag, a surrogate range only matches surrogates outside a valid pair.
  return Object.fromEntries(Object.entries(fields).map(([key, value]) =>
    [key, typeof value === 'string' ? value.replace(/[\ud800-\udfff]/gu, '\ufffd') : value])) as T
}
