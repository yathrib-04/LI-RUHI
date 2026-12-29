import {
  CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PolarCircleResolution, PrayerTimes,
} from 'adhan'
import { account } from './account'
import { PRAYERS } from './content'
import { addDays, daysBetween, parseKey } from './dates'

// Prayer times are worked out on this device. The place stays here too: it is never sent
// anywhere, and is not in the account or a backup.

export type PrayerId = (typeof PRAYERS)[number]['id']
export interface City { name: string; country: string; lat: number; lon: number; zone: string; am?: string }
/** Where the times are for. Without a name no city is near. */
export type Where = Omit<City, 'country'>

export const METHODS = [
  'MuslimWorldLeague', 'Egyptian', 'Karachi', 'UmmAlQura', 'Dubai', 'Qatar', 'Kuwait', 'MoonsightingCommittee',
  'NorthAmerica', 'Turkey', 'Tehran', 'Singapore',
] as const
export type Method = (typeof METHODS)[number]
export interface TimeSettings { method: Method; hanafi: boolean; minutes: Record<PrayerId, number> }
export const MOST_MINUTES = 30

const read = (key: string) => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null }
}
const write = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* it still applies until the app closes */ }
}

// Someone else who signs in on this device does not see it
const placeKey = `prayer-place:${account?.id}`
const isZone = (zone: unknown) => {
  try { return typeof zone === 'string' && !!new Intl.DateTimeFormat('en', { timeZone: zone }) } catch { return false }
}
export function savedPlace(): Where | null {
  const saved = read(placeKey)
  return Number.isFinite(saved?.lat) && Number.isFinite(saved?.lon) && isZone(saved.zone) ? saved : null
}
export const savePlace = (where: Where) => write(placeKey, where)
export function forgetPlace() {
  try { localStorage.removeItem(placeKey) } catch { /* then there was none */ }
}

export function savedTimeSettings(): TimeSettings {
  const saved = read('prayer-times')
  const minutes = (id: PrayerId) => Math.max(-MOST_MINUTES, Math.min(MOST_MINUTES, Math.round(Number(saved?.minutes?.[id])) || 0))
  return {
    method: METHODS.includes(saved?.method) ? saved.method : 'MuslimWorldLeague',
    hanafi: saved?.hanafi === true,
    minutes: Object.fromEntries(PRAYERS.map(({ id }) => [id, minutes(id)])) as TimeSettings['minutes'],
  }
}
export const saveTimeSettings = (settings: TimeSettings) => write('prayer-times', settings)

// Moments are whole minutes since 1970, as the times are
const dayAt = (minute: number, zone: string) => // en-CA writes it as YYYY-MM-DD
  new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(minute * 60_000)

/** Such as 5:24 AM, on the clock of that place. */
export const clock = (minute: number, zone: string) => (Number.isFinite(minute)
  ? new Date(minute * 60_000).toLocaleTimeString('en-US', { timeZone: zone, hour: 'numeric', minute: '2-digit' }).replace(/\s/, '\u00a0')
  : '–')

/** The five prayers and sunrise of one day. */
export function timesOf(date: string, { lat, lon, zone }: Where, { method, hanafi, minutes }: TimeSettings) {
  const place = new Coordinates(lat, lon)
  const how = CalculationMethod[method]()
  how.madhab = hanafi ? Madhab.Hanafi : Madhab.Shafi
  how.adjustments = { ...how.adjustments, ...minutes }
  // Far north and south, where the night is very short or the sun does not set
  how.highLatitudeRule = HighLatitudeRule.recommended(place)
  how.polarCircleResolution = PolarCircleResolution.AqrabBalad
  const on = (key: string) => {
    const { year, month, day } = parseKey(key)
    const found = new PrayerTimes(place, new Date(year, month - 1, day), how)
    const at = (time: Date) => Math.round(time.getTime() / 60_000)
    return {
      fajr: at(found.fajr), sunrise: at(found.sunrise), dhuhr: at(found.dhuhr),
      asr: at(found.asr), maghrib: at(found.maghrib), isha: at(found.isha),
    }
  }
  const times = on(date)
  // Beside the date line, the sun's day is not the calendar's
  const off = Number.isFinite(times.dhuhr) ? daysBetween(dayAt(times.dhuhr, zone), date) : 0
  return off ? on(addDays(date, off)) : times
}

/** The next prayer, and the one whose time it is now: none from sunrise to Dhuhr and from midnight to Fajr. */
export function prayerAt(minute: number, where: Where, settings: TimeSettings) {
  const date = dayAt(minute, where.zone)
  const today = timesOf(date, where, settings)
  const ends = { fajr: today.sunrise, dhuhr: today.asr, asr: today.maghrib, maghrib: today.isha, isha: Infinity } // the new day ends it
  const coming: { id: PrayerId; at: number }[] = [
    { id: 'isha', at: timesOf(addDays(date, -1), where, settings).isha }, // in summer it can be after midnight
    ...PRAYERS.map(({ id }) => ({ id, at: today[id] })),
    { id: 'fajr', at: timesOf(addDays(date, 1), where, settings).fajr },
  ]
  return {
    date,
    current: PRAYERS.find(({ id }) => today[id] <= minute && minute < ends[id])?.id,
    next: coming.find(({ at }) => at > minute),
  }
}

let list: Promise<City[]> | undefined
/** The app's own list, so finding a city needs no internet and tells nobody. */
export function allCities(): Promise<City[]> {
  list ??= import('./cities.txt?raw').then(({ default: text }) => {
    const cities: City[] = []
    let zone = ''
    for (const line of text.split('\n')) {
      if (line.startsWith('# ')) zone = line.slice(2)
      else if (line && !line.startsWith('=')) {
        const [name, country, lat, lon, am] = line.split('|')
        cities.push({ name, country, lat: Number(lat), lon: Number(lon), zone, am })
      }
    }
    return cities
  })
  list.catch(() => { list = undefined }) // tried again next time
  return list
}

const NEAR = 50 // km
function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const rad = Math.PI / 180
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2
  return 12_742 * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** Asks the device where it is. Fails if that is refused, or takes too long. */
export async function locate(): Promise<Where> {
  const { coords } = await new Promise<GeolocationPosition>((done, no) => {
    setTimeout(no, 30_000) // some browsers never answer when the question is waved away
    navigator.geolocation.getCurrentPosition(done, no, { timeout: 15_000 })
  })
  // About a kilometre: enough for the times, and no more than that is kept
  const spot = { lat: Number(coords.latitude.toFixed(2)), lon: Number(coords.longitude.toFixed(2)) }
  const cities = await allCities().catch(() => [])
  let nearest: City | undefined, least = NEAR
  for (const city of cities) {
    const away = km(spot, city)
    if (away < least) [nearest, least] = [city, away]
  }
  return { ...spot, zone: Intl.DateTimeFormat().resolvedOptions().timeZone, name: nearest?.name ?? '', am: nearest?.am }
}

// Amharic letters that sound the same are written either way: ሐ ኀ ሃ as ሀ, ሠ as ሰ, ዐ ኣ as አ, ፀ as ጸ
const SAME: [first: number, last: number, as: number][] = [
  [0x1210, 0x1216, 0x1200], [0x1280, 0x1286, 0x1200], [0x1220, 0x1226, 0x1230], [0x12d0, 0x12d6, 0x12a0], [0x1340, 0x1346, 0x1338],
]
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[\u1200-\u1346]/g, (letter) => {
  const code = letter.charCodeAt(0), row = SAME.find(([first, last]) => code >= first && code <= last)
  const as = row ? code - row[0] + row[2] : code
  return String.fromCharCode(as === 0x1203 ? 0x1200 : as === 0x12a3 ? 0x12a0 : as)
})

/** Cities that fit what is typed. Those on this device's own clock come first. */
export function findCities(cities: City[], typed: string, nameOf: (c: City) => string, countryOf: (c: City) => string): City[] {
  const words = plain(typed.trim())
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
  const rank = (c: City) => {
    const names = [c.name, c.am ?? ''].map(plain)
    const fits = !words || names.some((n) => n.startsWith(words)) ? 0
      : names.some((n) => n.includes(words)) ? 2 : plain(countryOf(c)).startsWith(words) ? 4 : NaN
    return fits + (c.zone === timeZone ? 0 : 1)
  }
  const order = new Intl.Collator(document.documentElement.lang)
  return cities.map((c) => ({ c, at: rank(c), name: nameOf(c) })).filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at || order.compare(a.name, b.name)).map((x) => x.c)
}
