import { useLiveQuery } from 'dexie-react-hooks'
import { AZKAR, azkarTotal } from './content'
import { daysInMonth, parseKey } from './dates'
import { monthDays } from './db'
import { useText } from './text'

const OUTER = 181, INNER = 78, SPAN = 330 // degrees used; the rest is the gap at the top left
const RING = (OUTER - INNER) / AZKAR.length

const point = (r: number, a: number) =>
  `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`

