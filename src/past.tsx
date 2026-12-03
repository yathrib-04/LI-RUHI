import { useLiveQuery } from 'dexie-react-hooks'
import { AzkarCircle } from './AzkarCircle'
import { azkarTotal, didBook, didQuran, didThank, habitTicks, isWritten, prayerTicks, totalsOf } from './content'
import { addDays, addMonths, daysInMonth, longDate, parseKey, weekday } from './dates'
import { daysFrom, monthDays, yearDays, type Day } from './db'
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
