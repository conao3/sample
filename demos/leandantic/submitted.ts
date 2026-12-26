type RawJson = { rawJSON?: (text: string) => unknown }

/**
 * JSON.parse that keeps each number's source text, so JSON.stringify prints integers
 * beyond 2^53 as submitted. Browsers without JSON.rawJSON show the rounded number.
 */
export function parseSubmitted(input: string) {
  const { rawJSON } = JSON as RawJson
  return JSON.parse(input, (_key, value, context?: { source?: string }) =>
    typeof value === 'number' && rawJSON && context?.source ? rawJSON(context.source) : value)
}
