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

