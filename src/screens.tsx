import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { AzkarCircle } from './AzkarCircle'
import { AZKAR, azkarTotal, HABITS, PRAYER_COLUMNS, PRAYERS, SADAQAH } from './content'
import {
  addDuas, addTodos, allDuas, allTodos, birrOf, loadDay, monthDays, removeDua, removeTodo, tickTodo,
  type Change, type Day, type Place,
} from './db'
import type { CardId } from './Pictures'
import { isDayWaiting, saveNow } from './sync'
import { useText } from './text'

interface Props { day: Day; isToday: boolean; change: (c: Change) => void; kept: () => Promise<boolean> }

const digits = (s: string) => s.replace(/\D/g, '')
const amount = (s: string) => s.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')

function Tick({ on, label, set }: { on: boolean; label: string; set: (on: boolean) => void }) {
  return (
    <button className="tick" role="checkbox" aria-checked={on} aria-label={label} onClick={() => set(!on)}>
      <span className="ring">
        <svg viewBox="0 0 26 26" aria-hidden="true"><path d="M7 13.5 11.3 17.5 19 9.5" /></svg>
      </span>
    </button>
  )
}

export function TickRow({ on, set, children }: { on: boolean; set: (on: boolean) => void; children: string }) {
  return (
    <div className="row" onClick={() => set(!on)}>
      <span onClick={(e) => e.stopPropagation()}><Tick on={on} label={children} set={set} /></span>
      <span>{children}</span>
    </div>
  )
}

/**
 * Words are saved while they are written. This button brings them to the account at once
 * and says so. `words` picks what this card writes, so it knows when there is more to save.
 */
function Save({ day, kept, words }: Pick<Props, 'day' | 'kept'> & { words: (day: Day) => unknown }) {
  const t = useText()
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState('') // the words as they were then
  const [failed, setFailed] = useState(false)
  const waiting = useLiveQuery(() => isDayWaiting(day.date), [day.date])
  const done = saved === JSON.stringify(words(day))

  const save = async () => {
    if (busy) return
    setBusy(true)
    const stored = await kept()
    if (stored) {
      // With slow internet, do not keep anyone waiting: it goes on by itself
      await Promise.race([saveNow(day.date).catch(() => {}), new Promise((r) => setTimeout(r, 6000))])
      setSaved(JSON.stringify(words(await loadDay(day.date)))) // with what another device wrote, if anything
    }
    setFailed(!stored)
    setBusy(false)
  }
  return (
    <div className="save">
      <button className={done && !busy ? 'button done' : 'button solid'} onClick={save}>
        {busy ? t.oneMoment : done ? t.saved : t.save}
        {done && !busy && <svg viewBox="0 0 26 26" aria-hidden="true"><path d="M7 13.5 11.3 17.5 19 9.5" /></svg>}
      </button>
      <span role="status">{busy ? '' : failed ? t.notSaved : done && waiting ? t.savedHere : ''}</span>
    </div>
  )
}

function Prayer({ day, change }: Props) {
  const t = useText()
  return (
    <table className="prayer">
      <thead>
        <tr><td />{PRAYER_COLUMNS.map((c) => <th key={c} scope="col">{t.columns[c]}</th>)}</tr>
      </thead>
      <tbody>
        {PRAYERS.map((p) => (
          <tr key={p.id}>
            <th scope="row">{t.prayers[p.id]}</th>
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
  )
}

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
      <Save day={day} kept={kept} words={(d) => d.quran} />
    </>
  )
}

function Azkar({ day, isToday, change }: Props) {
  const t = useText()
  const total = azkarTotal(day)
  return (
    <>
      <p className="today-total">{isToday ? t.todayAzkar(total) : t.thatDayAzkar(total)}</p>
      <p className="hint">{t.tapAfter}</p>
      {AZKAR.map(({ id, target }) => {
        const said = day.azkar[id] ?? 0
        return (
          <button key={id} className="zikr" onClick={() =>
            // A tap on a finished row starts it again, to undo a mistake
            change((d) => {
              const n = d.azkar[id] ?? 0
              return { ...d, azkar: { ...d.azkar, [id]: n >= target ? 0 : n + 100 } }
            })}>
            <span>{t.azkar[id]}</span>
            <span className={said >= target ? 'count done' : 'count'}>{said} / {target}</span>
          </button>
        )
      })}
      <AzkarCircle date={day.date} mark />
    </>
  )
}

function Habits({ day, isToday, change, kept }: Props) {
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
          <p className="ask">{isToday ? t.whatKindToday : t.whatKindThatDay}</p>
          <div className="kinds">
            {SADAQAH.map((s) => (
              <button key={s} className={kind === s ? 'button solid' : 'button'}
                aria-pressed={kind === s} onClick={() => sadaqah({ kind: s })}>{t.kinds[s]}</button>
            ))}
          </div>
          {kind === 'birr' && (
            <>
              <label className="ask">{t.howManyBirr}
                <input className="line" inputMode="decimal" autoComplete="off" value={birr}
                  onChange={(e) => sadaqah({ birr: amount(e.target.value) })} />
              </label>
              <p className="month-birr">{t.thisMonthBirr(total)}</p>
            </>
          )}
          {kind === 'own' && (
            <label className="ask">{t.whatDidYouDo}
              <input className="line" autoComplete="off" value={own}
                onChange={(e) => sadaqah({ own: e.target.value })} />
            </label>
          )}
          {(kind === 'birr' || kind === 'own') && <Save key={kind} day={day} kept={kept} words={(d) => d.sadaqah[kind]} />}
        </>
      )}
    </>
  )
}

function Book({ day, change, kept }: Props) {
  const t = useText()
  const book = (part: Partial<Day['book']>) => change((d) => ({ ...d, book: { ...d.book, ...part } }))
  return (
    <>
      <TickRow on={day.book.read} set={(read) => book({ read })}>{t.iRead}</TickRow>
      <label className="ask">{t.stoppedAt}
        <input className="line" inputMode="numeric" autoComplete="off" value={day.book.page}
          onChange={(e) => book({ page: digits(e.target.value) })} />
      </label>
      <Save day={day} kept={kept} words={(d) => d.book.page} />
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
      <Save day={day} kept={kept} words={(d) => d.grateful} />
    </>
  )
}

function AddLine({ placeholder, add }: { placeholder: string; add: (text: string) => Promise<unknown> }) {
  const t = useText()
  const [text, setText] = useState('')
  return (
    <form className="add" onSubmit={async (e) => {
      e.preventDefault()
      const value = text.trim()
      if (!value) return
      setText('')
      try {
        await add(value)
      } catch (error) {
        setText(value)
        throw error
      }
    }}>
      <input className="line" placeholder={placeholder} aria-label={placeholder} autoComplete="off"
        value={text} onChange={(e) => setText(e.target.value)} />
      <button className="button">{t.add}</button>
    </form>
  )
}

function Remove({ what, onClick }: { what: string; onClick: () => void }) {
  const t = useText()
  return <button className="remove" aria-label={t.remove(what)} onClick={onClick}>×</button>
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
      <AddLine placeholder={t.askAllah} add={(text) => addDuas([{ text }])} />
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
