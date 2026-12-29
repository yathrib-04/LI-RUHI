import { useEffect, useRef, useState } from 'react'
import { PRAYER_COLUMNS, PRAYERS } from './content'
import { useMinute } from './dates'
import { Tick, TickRow, type Props } from './parts'
import {
  allCities, clock, findCities, locate, METHODS, MOST_MINUTES, prayerAt, savedPlace, savedTimeSettings, savePlace,
  saveTimeSettings, timesOf, type City, type Method, type TimeSettings, type Where,
} from './prayerTimes'
import { useText } from './text'

const MOST_CITIES = 100 // at once: thousands would make a small phone slow

/** For when the device does not say where it is. */
function Cities({ choose, cancel }: { choose: (city: City) => void; cancel: () => void }) {
  const t = useText()
  const [cities, setCities] = useState<City[]>()
  const [failed, setFailed] = useState(false)
  const [typed, setTyped] = useState('')
  const [countries] = useState(() => new Intl.DisplayNames(document.documentElement.lang, { type: 'region', style: 'short' }))
  useEffect(() => { allCities().then(setCities, () => setFailed(true)) }, [])
  const countryOf = ({ country }: City) => (country && countries.of(country)) || ''
  const found = cities && findCities(cities, typed, t.cityName, countryOf)
  return (
    <div className="cities">
      <p role="alert">{failed ? t.noInternet : t.chooseCity}</p>
      <input className="line" type="search" placeholder={t.searchCity} aria-label={t.searchCity} autoComplete="off"
        value={typed} onChange={(e) => setTyped(e.target.value)} />
      <ul>
        {found?.slice(0, MOST_CITIES).map((c) => (
          <li key={`${c.name} ${c.country}`}>
            <button onClick={() => choose(c)}><span>{t.cityName(c)}</span><span className="country">{countryOf(c)}</span></button>
          </li>
        ))}
        {found && (found.length === 0 || found.length > MOST_CITIES) && <li className="hint">{found.length ? t.moreCities : t.noCity}</li>}
      </ul>
      <button className="link" onClick={cancel}>{t.cancel}</button>
    </div>
  )
}

/** Everything counts at once. */
function Settings({ settings, set }: { settings: TimeSettings; set: (part: Partial<TimeSettings>) => void }) {
  const t = useText()
  return (
    <div className="time-settings">
      <label className="ask pick">{t.method}
        <select className="line" value={settings.method} onChange={(e) => set({ method: e.target.value as Method })}>
          {METHODS.map((m) => <option key={m} value={m}>{t.methods[m]}</option>)}
        </select>
      </label>
      <TickRow on={settings.hanafi} set={(hanafi) => set({ hanafi })}>{t.hanafiAsr}</TickRow>
      <p className="ask">{t.adjustTimes}</p>
      {PRAYERS.map(({ id }) => {
        const minutes = settings.minutes[id]
        const add = (by: number) => set({ minutes: { ...settings.minutes, [id]: minutes + by } })
        return (
          <div className="adjust" key={id}>
            <span>{t.prayers[id]}</span>
            <button className="button" aria-label={t.earlier(t.prayers[id])} disabled={minutes <= -MOST_MINUTES} onClick={() => add(-1)}>−</button>
            <span className="number" role="status">{t.minutes(minutes)}</span>
            <button className="button" aria-label={t.later(t.prayers[id])} disabled={minutes >= MOST_MINUTES} onClick={() => add(1)}>+</button>
          </div>
        )
      })}
    </div>
  )
}

/** The times only show what time it is. Ticking is always up to the person. */
export function Prayer({ day, isToday, change }: Props) {
  const t = useText()
  const minute = useMinute()
  const [where, setWhere] = useState(savedPlace)
  const [settings, setSettings] = useState(savedTimeSettings)
  const [finding, setFinding] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [changing, setChanging] = useState(false)
  const asked = useRef(0) // an answer that comes after a city was chosen no longer counts

  const keep = (place: Where) => {
    savePlace(place)
    setWhere(place)
    setChoosing(false)
  }
  const find = async () => {
    if (finding) return
    const mine = ++asked.current
    setFinding(true)
    const place = await locate().catch(() => null)
    setFinding(false)
    if (mine !== asked.current) return
    if (place) keep(place)
    else setChoosing(true)
  }
  const choose = ({ name, am, lat, lon, zone }: City) => {
    asked.current++
    keep({ name, am, lat, lon, zone })
  }

  const times = where && timesOf(day.date, where, settings)
  const now = where && isToday ? prayerAt(minute, where, settings) : null
  const current = now?.date === day.date ? now.current : undefined
  const left = now?.next && now.next.at - minute
  const city = where && ((where.name && t.cityName(where)) || t.myLocation)
  return (
    <>
      {now?.next && left && <p className="next-prayer">{t.prayerIn(t.prayers[now.next.id], Math.floor(left / 60), left % 60)}</p>}
      <button className="place" aria-label={city ? `${city}. ${t.updateLocation}` : undefined} onClick={find}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.5C8 17.7 5 13.9 5 10a7 7 0 0 1 14 0c0 3.9-3 7.7-7 11.5Z" /><circle cx="12" cy="10" r="2.7" /></svg>
        <span role="status">{finding ? t.pleaseWait : city ?? t.setLocation}</span>
      </button>
      {choosing && <Cities choose={choose} cancel={() => setChoosing(false)} />}
      <table className="prayer">
        <thead>
          <tr><td />{PRAYER_COLUMNS.map((c) => <th key={c} scope="col">{t.columns[c]}</th>)}</tr>
        </thead>
        <tbody>
          {PRAYERS.map((p) => (
            <tr key={p.id} aria-current={current === p.id ? 'time' : undefined}>
              <th scope="row">{t.prayers[p.id]}{times && <span className="at">{clock(times[p.id], where.zone)}</span>}</th>
              {PRAYER_COLUMNS.map((c) => {
                const key = `${p.id}.${c}`
                return (
                  <td key={c}>
                    {p.without === c ? '–' : (
                      <Tick on={!!day.prayer[key]} label={`${t.prayers[p.id]} ${t.columns[c]}`}
                        set={(on) => change((d) => ({ ...d, prayer: { ...d.prayer, [key]: on } }))} />
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <button className="link time-link" aria-expanded={changing} onClick={() => setChanging(!changing)}>{t.timeSettings}</button>
      {changing && (
        <Settings settings={settings} set={(part) => {
          const next = { ...settings, ...part }
          setSettings(next)
          saveTimeSettings(next)
        }} />
      )}
    </>
  )
}
