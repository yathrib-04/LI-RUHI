// Joins two versions of the same page, written on two devices. `base` is the version
// both started from. The rule: nothing anyone wrote or ticked is lost.

type Loose = Record<string, unknown>
const isObject = (v: unknown): v is Loose => !!v && typeof v === 'object'
const keysOf = (...all: unknown[]) => new Set(all.flatMap((v) => (isObject(v) ? Object.keys(v) : [])))

