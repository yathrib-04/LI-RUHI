// Joins two versions of the same page, written on two devices. `base` is the version
// both started from. The rule: nothing anyone wrote or ticked is lost.

type Loose = Record<string, unknown>
const isObject = (v: unknown): v is Loose => !!v && typeof v === 'object'
const keysOf = (...all: unknown[]) => new Set(all.flatMap((v) => (isObject(v) ? Object.keys(v) : [])))

/** Not ticked, empty and missing all mean the same. */
export function same(a: unknown, b: unknown): boolean {
  if (!isObject(a) && !isObject(b)) return (a || null) === (b || null)
  return [...keysOf(a, b)].every((k) => same(isObject(a) ? a[k] : null, isObject(b) ? b[k] : null))
}

const LONG = new Set(['grateful', 'reflection', 'learned']) // written freely; other fields hold one short answer

export function merge(base: unknown, mine: unknown, theirs: unknown, name = ''): unknown {
  if (same(mine, base)) return theirs
  if (same(theirs, base)) return mine
  if (isObject(mine) && isObject(theirs)) {
    return Object.fromEntries([...keysOf(theirs, mine)].map((k) =>
      [k, merge(isObject(base) ? base[k] : undefined, mine[k], theirs[k], k)]))
  }
  if (typeof mine === 'boolean' || typeof theirs === 'boolean') return mine === true || theirs === true
  if (typeof mine === 'number' && typeof theirs === 'number') return Math.max(mine, theirs)
  if (LONG.has(name)) return mergeWords(String(base ?? ''), String(mine ?? ''), String(theirs ?? ''))
  return mine || theirs
}

const split = (text: string) => text.match(/\s+|\S+/g) ?? []

/** The part of `base` that became something else in `next`. */
function edit(base: string[], next: string[]) {
  let start = 0, end = 0
  const most = Math.min(base.length, next.length)
  while (start < most && base[start] === next[start]) start++
  while (end < most - start && base[base.length - 1 - end] === next[next.length - 1 - end]) end++
  return { start, end: base.length - end, words: next.slice(start, next.length - end) }
}

/** Edits in different places are both applied. In the same place, both are kept, one under the other. */
export function mergeWords(before: string, mine: string, theirs: string): string {
  if (mine.includes(theirs)) return mine
  if (theirs.includes(mine)) return theirs
  const base = split(before), m = edit(base, split(mine)), t = edit(base, split(theirs))
  const text = (words: string[]) => words.join('')
  if (m.end < t.start || t.end < m.start) {
    const [first, second] = m.start < t.start ? [m, t] : [t, m]
    return text([...base.slice(0, first.start), ...first.words, ...base.slice(first.end, second.start),
      ...second.words, ...base.slice(second.end)])
  }
  const start = Math.min(m.start, t.start), end = Math.max(m.end, t.end)
  const version = (e: typeof m) => text([...base.slice(start, e.start), ...e.words, ...base.slice(e.end, end)])
  return text(base.slice(0, start)) + version(t).trimEnd() + '\n' + version(m).trimStart() + text(base.slice(end))
}
