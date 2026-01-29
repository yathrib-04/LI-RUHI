export const isTime = (time: unknown): time is string =>
  typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)

const clocks = new Map<string, Intl.DateTimeFormat>()
function clock(zone: string): Intl.DateTimeFormat {
  let found = clocks.get(zone)
  if (!found) {
    found = new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    })
    clocks.set(zone, found)
  }
  return found
}

export function isZone(zone: unknown): zone is string {
  try {
    return typeof zone === 'string' && zone.length < 60 && !!clock(zone)
  } catch {
    return false
  }
}

/** What a clock in that zone shows, written as if it were UTC. */
function shown(at: number, zone: string): number {
  const p = Object.fromEntries(clock(zone).formatToParts(at).map(({ type, value }) => [type, Number(value)]))
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
}

/** The next moment after `after` when a clock in `zone` shows `time`. Follows summer time. */
export function nextTime(time: string, zone: string, after: number): number {
  const [hour, minute] = time.split(':').map(Number)
  const today = new Date(shown(after, zone))
  for (let days = 0; ; days++) {
    const wanted = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + days, hour, minute)
    // The zone's distance from UTC depends on the moment itself, so correct the guess twice
    let at = wanted - (shown(wanted, zone) - wanted)
    at = wanted - (shown(at, zone) - at)
    if (at > after) return at
  }
}
