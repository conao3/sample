/**
 * Extract a nested field's raw JSON token from a JSON object string without
 * passing numbers through JSON.parse (which rounds integers above 2^53 - 1).
 */
export function extractRawJsonField(json: string, path: readonly string[]): string | undefined {
  let start = 0;
  let end = json.length;
  for (const key of path) {
    const slice = findObjectFieldSlice(json, start, end, key);
    if (!slice) return undefined;
    [start, end] = slice;
  }
  return json.slice(start, end);
}

function skipWs(s: string, i: number, end: number): number {
  while (i < end && (s[i] === " " || s[i] === "\t" || s[i] === "\n" || s[i] === "\r")) i++;
  return i;
}

function scanStringEnd(s: string, i: number, end: number): number {
  i++; // opening quote
  while (i < end) {
    const ch = s[i];
    if (ch === "\\") {
      i += 2;
    } else if (ch === '"') {
      return i + 1;
    } else {
      i++;
    }
  }
  return -1;
}

function scanValueEnd(s: string, i: number, end: number): number {
  if (i >= end) return -1;
  const ch = s[i];
  if (ch === '"') return scanStringEnd(s, i, end);
  if (ch === "{" || ch === "[") {
    const close = ch === "{" ? "}" : "]";
    let depth = 0;
    while (i < end) {
      const c = s[i];
      if (c === '"') {
        i = scanStringEnd(s, i, end);
        if (i < 0) return -1;
        continue;
      }
      if (c === ch) depth++;
      else if (c === close) {
        depth--;
        if (depth === 0) return i + 1;
      }
      i++;
    }
    return -1;
  }
  while (i < end && !/[\s,}\]]/.test(s[i]!)) i++;
  return i;
}

function findObjectFieldSlice(
  s: string,
  start: number,
  end: number,
  targetKey: string,
): [number, number] | undefined {
  let i = skipWs(s, start, end);
  if (i >= end || s[i] !== "{") return undefined;
  i = skipWs(s, i + 1, end);
  while (i < end && s[i] !== "}") {
    if (s[i] !== '"') return undefined;
    const keyEnd = scanStringEnd(s, i, end);
    if (keyEnd < 0) return undefined;
    const key = JSON.parse(s.slice(i, keyEnd)) as string;
    i = skipWs(s, keyEnd, end);
    if (i >= end || s[i] !== ":") return undefined;
    const valStart = skipWs(s, i + 1, end);
    const valEnd = scanValueEnd(s, valStart, end);
    if (valEnd < 0) return undefined;
    if (key === targetKey) return [valStart, valEnd];
    i = skipWs(s, valEnd, end);
    if (i < end && s[i] === ",") i = skipWs(s, i + 1, end);
  }
  return undefined;
}
