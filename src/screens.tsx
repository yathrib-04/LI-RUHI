import { useLiveQuery } from 'dexie-react-hooks'
import type { ReactNode } from 'react'
import { Azkar } from './AzkarScreen'
import { Book } from './BookScreen'
import { HABITS, SADAQAH } from './content'
import {
  addDuas, addTodos, allDuas, allTodos, birrOf, monthDays, removeDua, removeTodo, tickTodo,
  type Day, type Place,
} from './db'
import { AddLine, digits, Remove, SaveDay, TickRow, type Props } from './parts'
import type { CardId } from './Pictures'
import { Prayer } from './PrayerScreen'
import { useText } from './text'

const amount = (s: string) => s.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')

function Quran({ day, change, kept }: Props) {
  const t = useText()
  const place = (side: 'from' | 'to', title: string) => {
    const field = (key: keyof Place, name: string) => (
      <input className="line" placeholder={name} aria-label={`${title} ${name}`} autoComplete="off"
        inputMode={key === 'surah' ? 'text' : 'numeric'} value={day.quran[side][key]}
        onChange={(e) => {
          const value = key === 'surah' ? e.target.value : digits(e.target.value)
          change((d) => ({ ...d, quran: { ...d.quran, [side]: { ...d.quran[side], [key]: value } } }))
        }} />
    )
    return <div><h3>{title}</h3>{field('juz', t.juz)}{field('surah', t.surah)}{field('verse', t.verse)}</div>
  }
  return (
    <>
      <div className="places">{place('from', t.from)}{place('to', t.to)}</div>
      <div className="ayah">
        <p className="arabic" lang="ar" dir="rtl">لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ</p>
        <p>{t.ayah}</p>
        <p className="source">{t.ayahSource}</p>
      </div>
      <h3>{t.myReflection}</h3>
      <textarea className="lines four" aria-label={t.myReflection} value={day.quran.reflection}
        onChange={(e) => {
          const reflection = e.target.value
          change((d) => ({ ...d, quran: { ...d.quran, reflection } }))
        }} />
      <SaveDay day={day} kept={kept} words={(d) => d.quran} />
    </>
  )
}

function Habits({ day, change, kept }: Props) {
  const t = useText()
  const month = useLiveQuery(() => monthDays(day.date), [day.date]) ?? []
  const total = month.reduce((sum, d) => sum + birrOf(d), 0)
  const { kind, birr, own } = day.sadaqah
  const sadaqah = (part: Partial<Day['sadaqah']>) =>
    change((d) => ({ ...d, sadaqah: { ...d.sadaqah, ...part } }))
  return (
    <>
      {HABITS.map((id) => (
        <TickRow key={id} on={!!day.habits[id]}
          set={(on) => change((d) => ({ ...d, habits: { ...d.habits, [id]: on } }))}>{t.habits[id]}</TickRow>
      ))}
      {day.habits.sadaqah && (
        <>
          <p className="ask">{t.sadaqahType}</p>
          <div className="kinds">
            {SADAQAH.map((s) => (
              <button key={s} className={kind === s ? 'button solid' : 'button'}
                aria-pressed={kind === s} onClick={() => sadaqah({ kind: s })}>{t.kinds[s]}</button>
            ))}
          </div>
          {kind === 'birr' && (
            <>
              <label className="ask">{t.amountInBirr}
                <input className="line" inputMode="decimal" autoComplete="off" value={birr}
                  onChange={(e) => sadaqah({ birr: amount(e.target.value) })} />
              </label>
              <p className="month-birr">{t.thisMonthBirr(total)}</p>
            </>
          )}
          {kind === 'own' && (
            <label className="ask">{t.description}
              <input className="line" autoComplete="off" value={own}
                onChange={(e) => sadaqah({ own: e.target.value })} />
            </label>
          )}
          {(kind === 'birr' || kind === 'own') && <SaveDay key={kind} day={day} kept={kept} words={(d) => d.sadaqah[kind]} />}
        </>
      )}
    </>
  )
}

function Grateful({ day, change, kept }: Props) {
  const t = useText()
  return (
    <>
      <label className="ask">{t.thankful}
        <textarea className="lines eight" value={day.grateful}
          onChange={(e) => {
            const grateful = e.target.value
            change((d) => ({ ...d, grateful }))
          }} />
      </label>
      <SaveDay day={day} kept={kept} words={(d) => d.grateful} />
    </>
  )
}

function Todo() {
  const t = useText()
  const todos = useLiveQuery(allTodos) ?? []
  return (
    <>
      <AddLine placeholder={t.newTask} add={(text) => addTodos([{ text, done: false }])} />
      {todos.map((x) => (
        <div className="item" key={x.id}>
          <TickRow on={x.done} set={(on) => void tickTodo(x, on)}>{x.text}</TickRow>
          <Remove what={x.text} onClick={() => void removeTodo(x)} />
        </div>
      ))}
    </>
  )
}

function Dua() {
  const t = useText()
  const duas = useLiveQuery(allDuas) ?? []
  return (
    <>
      <AddLine placeholder={t.newDua} add={(text) => addDuas([{ text }])} />
      {duas.map((d) => (
        <div className="item" key={d.id}>
          <div className="row" dir="auto">{d.text}</div>
          <Remove what={d.text} onClick={() => void removeDua(d)} />
        </div>
      ))}
    </>
  )
}

export const SCREENS: Record<CardId, (props: Props) => ReactNode> = {
  prayer: Prayer, quran: Quran, azkar: Azkar, habits: Habits,
  book: Book, grateful: Grateful, todo: Todo, dua: Dua,
}
