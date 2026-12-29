import { useLiveQuery } from 'dexie-react-hooks'
import { AzkarCircle } from './AzkarCircle'
import { azkarTotal, didBook, didQuran, didThank, habitTicks, isWritten, prayerTicks, totalsOf } from './content'
import { addDays, addMonths, daysInMonth, longDate, parseKey, weekday } from './dates'
import { allAzkar, allBooks, daysFrom, monthDays, yearDays, type Day } from './db'
import { Picture, type CardId } from './Pictures'
import type { Route } from './route'
import { useText } from './text'

interface Props {
  route: Route
  today: string
  open: (r: Route) => void
  turn: (r: Route) => void
  close: () => void
}

/** Previous / All cards / Next, as on the cards. There is no next past today. */
function Turn({ earlier, later, close }: { earlier: () => void; later: (() => void) | null; close: () => void }) {
  const t = useText()
  return (
    <nav>
      <button className="button" onClick={earlier}>{t.previous}</button>
      <button className="button solid" onClick={close}>{t.allCards}</button>
      <button className="button" disabled={!later} onClick={later ?? undefined}>{t.next}</button>
    </nav>
  )
}

export function Calendar({ route, today, open, turn, close }: Props) {
  const t = useText()
  const shown = route.date ?? today
  const days = useLiveQuery(() => monthDays(shown), [shown]) ?? []
  const written = new Set(days.filter(isWritten).map((d) => d.date))
  const { year, month } = parseKey(shown)
  const first = `${shown.slice(0, 7)}-01`
  const dates = Array.from({ length: daysInMonth(shown) }, (_, i) => addDays(first, i))
  const to = (months: number) => turn({ ...route, date: addMonths(shown, months) })
  return (
    <>
      <h3 className="period">{t.months[month - 1]} {year}</h3>
      <div className="calendar">
        {t.shortDays.map((d) => <span key={d} className="weekday">{d}</span>)}
        {dates.map((date, i) => (
          <button key={date} disabled={date > today} aria-label={longDate(date, t, today)}
            aria-current={date === today ? 'date' : undefined}
            className={written.has(date) ? 'date written' : 'date'}
            style={i === 0 ? { gridColumnStart: weekday(first) + 1 } : undefined}
            onClick={() => open({ screen: 'day', date })}>{i + 1}</button>
        ))}
      </div>
      <p className="hint left">{t.calendarHint}</p>
      <Turn earlier={() => to(-1)} later={addMonths(shown, 1) <= today ? () => to(1) : null} close={close} />
    </>
  )
}

const Done = () => (
  <svg className="week-tick" viewBox="0 0 26 26" aria-label="✓"><path d="M7 13.5 11.3 17.5 19 9.5" /></svg>
)
const WEEK: { id: CardId; show: (d: Day) => number | boolean }[] = [
  { id: 'prayer', show: prayerTicks },
  { id: 'quran', show: (d) => didQuran(d) || !!d.habits.quran },
  { id: 'azkar', show: azkarTotal },
  { id: 'habits', show: habitTicks },
  { id: 'book', show: didBook },
  { id: 'grateful', show: didThank },
]

export function Week({ route, today, open, turn, close }: Props) {
  const t = useText()
  const last = route.date ?? today
  const first = addDays(last, -6)
  const saved = useLiveQuery(() => daysFrom(first, last), [first, last]) ?? []
  const byDate = new Map(saved.map((d) => [d.date, d]))
  const dates = Array.from({ length: 7 }, (_, i) => addDays(first, i))
  const short = (date: string) => `${parseKey(date).day} ${t.months[parseKey(date).month - 1]}`
  return (
    <>
      <h3 className="period">{short(first)} – {short(last)}</h3>
      <table className="prayer week">
        <thead>
          <tr>
            <td />
            {WEEK.map(({ id }) => <th key={id} scope="col" aria-label={t.cards[id]}><Picture of={id} /></th>)}
          </tr>
        </thead>
        <tbody>
          {dates.map((date) => {
            const day = byDate.get(date)
            return (
              <tr key={date} onClick={() => open({ screen: 'day', date })}>
                <th scope="row">
                  <button aria-label={longDate(date, t, today)}>{t.shortDays[weekday(date)]} {parseKey(date).day}</button>
                </th>
                {WEEK.map(({ id, show }) => {
                  const value = day ? show(day) : 0
                  return <td key={id}>{value === true ? <Done /> : value ? value.toLocaleString('en') : '–'}</td>
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="hint left">{t.weekHint}</p>
      <Turn close={close} earlier={() => turn({ ...route, date: addDays(last, -7) })}
        later={last < today ? () => turn({ ...route, date: addDays(last, 7) < today ? addDays(last, 7) : undefined }) : null} />
    </>
  )
}

export function Totals({ route, today, turn, close }: Props) {
  const t = useText()
  const shown = route.date ?? today
  const whole = !!route.year
  const days = useLiveQuery(() => (whole ? yearDays(shown) : monthDays(shown)), [whole, shown])
  const azkar = useLiveQuery(allAzkar) ?? []
  const { year, month } = parseKey(shown)
  const books = (useLiveQuery(allBooks) ?? []).filter(({ done, finished }) =>
    done && Number(finished.year) === year && (whole || Number(finished.month) === month)).length
  const totals = { ...totalsOf(days ?? []), books }
  const step = whole ? 12 : 1
  const nextStart = whole ? `${year + 1}-01-01` : addMonths(shown, 1)
  return (
    <>
      <div className="kinds middle">
        {[false, true].map((y) => (
          <button key={String(y)} className={whole === y ? 'button solid' : 'button'} aria-pressed={whole === y}
            onClick={() => turn({ ...route, year: y })}>{y ? t.year : t.month}</button>
        ))}
      </div>
      <h3 className="period">{whole ? year : `${t.months[month - 1]} ${year}`}</h3>
      <div className="beside">
        <div>
          {(Object.keys(t.totalRows) as (keyof typeof totals)[]).map((key) => (
            <div className="row total-row" key={key}>
              <span>{t.totalRows[key]}</span>
              <span className="number">{totals[key].toLocaleString('en', { maximumFractionDigits: 2 })}</span>
            </div>
          ))}
          {days && totals.days + books === 0 && <p className="ask">{t.nothingYet}</p>}
        </div>
        {!whole && <AzkarCircle date={shown} mark={shown === today} azkar={azkar} />}
      </div>
      <Turn close={close} earlier={() => turn({ ...route, date: addMonths(shown, -step) })}
        later={nextStart <= today ? () => {
          const next = addMonths(shown, step)
          turn({ ...route, date: next.slice(0, 7) >= today.slice(0, 7) ? undefined : next })
        } : null} />
    </>
  )
}
