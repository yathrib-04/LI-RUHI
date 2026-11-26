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

/** One month: a ring for each zikr, a part for each day. `mark` points out the day itself. */
export function AzkarCircle({ date, mark }: { date: string; mark: boolean }) {
  const t = useText()
  const saved = useLiveQuery(() => monthDays(date), [date]) ?? []
  const byDay = new Map(saved.map((d) => [parseKey(d.date).day, d]))
  const { month, day: shown } = parseKey(date)
  const marked = mark ? shown : 0
  const count = daysInMonth(date)
  const step = ((SPAN / count) * Math.PI) / 180
  const total = saved.reduce((sum, d) => sum + azkarTotal(d), 0)
  const name = t.months[month - 1]

  return (
    <svg className="circle" viewBox="-222 -216 444 432" role="img"
      aria-label={t.circleLabel(name, total)}>
      {Array.from({ length: count }, (_, i) => i + 1).map((day) => {
        const [x, y] = point(199, (day - 0.5) * step).split(' ')
        return (
          <g key={day}>
            {AZKAR.map((zikr, ring) => {
              const share = (byDay.get(day)?.azkar[zikr.id] ?? 0) / zikr.target
              const d = cell(day, ring, step)
              return (
                <g key={zikr.id}>
                  <path className="cell" d={d} />
                  {share > 0 && <path className="cell-done" d={d} opacity={share >= 1 ? 1 : 0.5} />}
                </g>
              )
            })}
            {(day === 1 || day % 5 === 0 || day === marked) && (
              <text className={day === marked ? 'day today' : 'day'} x={x} y={y} dy=".35em">{day}</text>
            )}
          </g>
        )
      })}
      <text className="month" y="-8">{name}</text>
      <text className="total" y="22">{total.toLocaleString('en')}</text>
    </svg>
  )
}
