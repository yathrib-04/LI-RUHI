import { useLiveQuery } from 'dexie-react-hooks'
import { AZKAR, azkarTotal } from './content'
import { daysInMonth, parseKey } from './dates'
import { monthDays } from './db'
import { useText } from './text'

const OUTER = 181, INNER = 78, SPAN = 330 // degrees used; the rest is the gap at the top left
const RING = (OUTER - INNER) / AZKAR.length

const point = (r: number, a: number) =>
  `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`

function cell(day: number, ring: number, step: number): string {
  const outer = OUTER - ring * RING, inner = outer - RING + 1.5
  const from = (day - 1) * step, to = day * step
  // 1.5 units off each side keeps the white line between days even
  const o = 1.5 / outer, i = 1.5 / inner
  return `M${point(outer, from + o)}A${outer} ${outer} 0 0 1 ${point(outer, to - o)}` +
    `L${point(inner, to - i)}A${inner} ${inner} 0 0 0 ${point(inner, from + i)}Z`
}

