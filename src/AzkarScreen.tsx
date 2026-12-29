import { useLiveQuery } from 'dexie-react-hooks'
import { goalFor, listOn, nameOf, progress, TAP, type Dhikr } from './azkar'
import { AzkarCircle } from './AzkarCircle'
import { allAzkar } from './db'
import type { Props } from './parts'
import { useText } from './text'

export function Azkar({ day, isToday, change }: Props) {
  const t = useText()
  const all = useLiveQuery(allAzkar)
  if (!all) return null
  const list = listOn(all, day.date)
  const { said, goal } = progress(all, day)

  const press = (z: Dhikr) =>
    change((d) => {
      const n = d.azkar[z.uid] ?? 0, most = goalFor(z, d)
      const added = n < most ? Math.min(TAP, most - n) : -n // a tap on a finished one starts it again
      return { ...d, azkar: { ...d.azkar, [z.uid]: n + added }, goals: { ...d.goals, [z.uid]: most } }
    })

  return (
    <>
      <p className="today-total">{isToday ? t.todayAzkar(said, goal) : t.thatDayAzkar(said, goal)}</p>
      <p className="hint">{t.tapAfter}</p>
      <div className="beside azkar">
        <div>
          {list.map((z) => {
            const n = day.azkar[z.uid] ?? 0, most = goalFor(z, day)
            return (
              <button key={z.uid} className="zikr" onClick={() => press(z)}>
                <span dir="auto">{nameOf(z, t)}</span>
                <span className={n >= most ? 'count done' : 'count'}>
                  {n >= most && '✓ '}{n.toLocaleString('en')} / {most.toLocaleString('en')}
                </span>
              </button>
            )
          })}
        </div>
        <AzkarCircle date={day.date} mark azkar={all} />
      </div>
    </>
  )
}
