import { useLiveQuery } from 'dexie-react-hooks'
import { useLayoutEffect, useRef } from 'react'
import { goalFor, nameOf, ringsOf, type Dhikr } from './azkar'
import { azkarTotal } from './content'
import { daysInMonth, parseKey } from './dates'
import { emptyDay, monthDays } from './db'
import { useText } from './text'

const OUTER = 181, INNER = 63, SPAN = 284 // degrees used; the names of the rings are in the gap at the top left
const LONGEST = 180 // room for a name

const point = (r: number, a: number) =>
  `${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`

/** The box of one day on a ring from `outer` to `inner`, or the first part of it. */
function cell(day: number, outer: number, inner: number, step: number, part = 1): string {
  // 1.5 units off each side keeps the white line between days even
  const o = 1.5 / outer, i = 1.5 / inner, from = (day - 1) * step
  const end = (off: number) => from + off + part * (step - 2 * off)
  return `M${point(outer, from + o)}A${outer} ${outer} 0 0 1 ${point(outer, end(o))}` +
    `L${point(inner, end(i))}A${inner} ${inner} 0 0 0 ${point(inner, from + i)}Z`
}

/** Ends where its ring starts. What is too long is cut and gets "…". */
function RingName({ name, y, size }: { name: string; y: number; size: number }) {
  const text = useRef<SVGTextElement>(null)
  useLayoutEffect(() => {
    let current = true
    const fit = () => {
      const it = text.current
      if (!it || !current) return
      it.textContent = name
      for (let letters = [...name]; letters.length && it.getComputedTextLength() > LONGEST;) {
        letters = letters.slice(0, -1)
        it.textContent = `${letters.join('').trimEnd()}…`
      }
    }
    fit()
    document.fonts.ready.then(fit) // the letters may have been those of another font
    return () => { current = false }
  }, [name, size])
  // An Arabic name starts at the ring and is cut at its other end
  const fromRight = /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(name)
  return (
    <text ref={text} className="ring-name" x="-5" y={y} dy=".34em" fontSize={size}
      style={fromRight ? { direction: 'rtl', textAnchor: 'start' } : { textAnchor: 'end' }} />
  )
}

/** One month: a ring for each dhikr of its list, a part for each day. `mark` points out the day itself. */
export function AzkarCircle({ date, mark, azkar }: { date: string; mark: boolean; azkar: Dhikr[] }) {
  const t = useText()
  const saved = useLiveQuery(() => monthDays(date), [date]) ?? []
  const byDay = new Map(saved.map((d) => [parseKey(d.date).day, d]))
  const { month, day: shown } = parseKey(date)
  const marked = mark ? shown : 0
  const count = daysInMonth(date)
  const step = ((SPAN / count) * Math.PI) / 180
  const total = saved.reduce((sum, d) => sum + azkarTotal(d), 0)
  const name = t.months[month - 1]
  const rings = ringsOf(azkar, date)
  const wide = (OUTER - INNER) / rings.length

  return (
    <svg className="circle" viewBox="-222 -216 444 432" role="img"
      aria-label={t.circleLabel(name, total)}>
      {rings.map((z, ring) => {
        const outer = OUTER - ring * wide, inner = outer - wide + 1.5
        return (
          <g key={z.uid}>
            <RingName name={nameOf(z, t)} y={-(outer + inner) / 2} size={Math.min(14, wide * 0.95)} />
            {Array.from({ length: count }, (_, i) => i + 1).map((day) => {
              const page = byDay.get(day) ?? emptyDay(`${date.slice(0, 8)}${String(day).padStart(2, '0')}`)
              const said = page.azkar[z.uid] ?? 0, goal = goalFor(z, page)
              const share = said && goal ? Math.min(1, said / goal) : 0
              return (
                <g key={day}>
                  <path className="cell" d={cell(day, outer, inner, step)} />
                  {share > 0 && <path className="cell-done" d={cell(day, outer, inner, step, share)} />}
                </g>
              )
            })}
          </g>
        )
      })}
      {Array.from({ length: count }, (_, i) => i + 1).map((day) => {
        if (![1, 5, 10, 15, 20, 25, count, marked].includes(day)) return null
        const [x, y] = point(202, (day - 0.5) * step).split(' ')
        return <text key={day} className={day === marked ? 'day today' : 'day'} x={x} y={y} dy=".35em">{day}</text>
      })}
      <text className="month" y="-6">{name}</text>
      <text className="total" y="19">{total.toLocaleString('en')}</text>
    </svg>
  )
}
