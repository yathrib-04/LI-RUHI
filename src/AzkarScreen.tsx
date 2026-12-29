import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  edited, goalFor, goalOn, listOn, MOST_AZKAR, nameOf, NO_EDITS, progress, stillNew, TAP, whole, type Dhikr, type Edits,
} from './azkar'
import { AzkarCircle } from './AzkarCircle'
import { allAzkar, keepTap, loadDraft, saveAzkar, saveDraft, takeTap, todaysTaps, type Tap } from './db'
import { digits, onlyDigits, type Props } from './parts'
import { useText } from './text'

/** The changes to the list that are not saved yet. They wait on this device, so an update or closing the app cannot lose them. */
function useEdits(isToday: boolean) {
  const [edits, setEdits] = useState<Edits | null>(null) // null: the form is closed
  useEffect(() => {
    if (!isToday) return
    loadDraft('azkar').then((saved) => { if (saved) setEdits((now) => now ?? JSON.parse(saved)) }, () => {})
  }, [isToday])
  const write = (next: Edits) => {
    setEdits(next)
    saveDraft('azkar', JSON.stringify(next)).catch(() => {})
  }
  const close = () => {
    setEdits(null)
    saveDraft('azkar', null).catch(() => {})
  }
  return { edits, open: () => setEdits(NO_EDITS), write, close }
}

/** Asks first, in place of the row. */
function RemoveAsk({ name, yes, no }: { name: string; yes: () => void; no: () => void }) {
  const t = useText()
  return (
    <div className="sure" role="alert">
      <p>{t.removeDhikrAsk(name)}</p>
      <div className="does">
        <button type="button" className="button solid" onClick={yes}>{t.yesRemove}</button>
        <button type="button" className="link" onClick={no}>{t.cancel}</button>
      </div>
    </div>
  )
}

function EditList({ all, today, edits, write, close }: {
  all: Dhikr[]; today: string; edits: Edits; write: (edits: Edits) => void; close: () => void
}) {
  const t = useText()
  const [asking, setAsking] = useState('') // the uid of the one that may be removed
  const [problem, setProblem] = useState<'' | 'dhikrNeeds' | 'notSaved'>('')
  const form = useRef<HTMLFormElement>(null)
  const fresh = useRef('') // the row that was just added gets the cursor
  const { changed } = edits, added = stillNew(all, edits)

  const rows = [
    ...listOn(all, today).filter((z) => !changed[z.uid]?.removed).map((z) => ({
      uid: z.uid, name: nameOf(z, t), isNew: false,
      text: changed[z.uid]?.text ?? nameOf(z, t), goal: changed[z.uid]?.goal ?? String(goalOn(z, today)),
    })),
    ...added.map((x) => ({ ...x, name: x.text, isNew: true })),
  ]
  const edit = (uid: string, isNew: boolean, part: { text?: string; goal?: string }) => {
    setProblem('')
    write(isNew
      ? { changed, added: added.map((x) => (x.uid === uid ? { ...x, ...part } : x)) }
      : { changed: { ...changed, [uid]: { ...changed[uid], ...part } }, added })
  }
  const remove = (uid: string, isNew: boolean) => {
    setAsking('')
    setProblem('')
    write(isNew
      ? { changed, added: added.filter((x) => x.uid !== uid) }
      : { changed: { ...changed, [uid]: { removed: true } }, added })
  }
  const add = () => {
    fresh.current = crypto.randomUUID()
    write({ changed, added: [...added, { uid: fresh.current, text: '', goal: String(TAP) }] })
  }
  const save = async (e: FormEvent) => {
    e.preventDefault()
    const wrong = rows.findIndex((x) => !x.text.trim() || !whole(x.goal))
    if (wrong >= 0) {
      setProblem('dhikrNeeds')
      setAsking('')
      const at = `[data-uid="${rows[wrong].uid}"] input${rows[wrong].text.trim() ? '[type=number]' : ''}`
      return form.current?.querySelector<HTMLInputElement>(at)?.focus()
    }
    // With what may have arrived from another device meanwhile
    await saveAzkar(today, (stored) => edited(stored, edits, today, t)).then(close, () => setProblem('notSaved'))
  }

  return (
    <form className="my-azkar" ref={form} noValidate onSubmit={save}>
      {rows.map(({ uid, name, isNew, text, goal }) => (asking === uid ? (
        <RemoveAsk key={uid} name={name} yes={() => remove(uid, isNew)} no={() => setAsking('')} />
      ) : (
        <div className="dhikr" key={uid} data-uid={uid}>
          <input className="box" autoComplete="off" dir="auto" aria-label={t.dhikrName} value={text} maxLength={120}
            autoFocus={uid === fresh.current} onChange={(e) => edit(uid, isNew, { text: e.target.value })} />
          <input className="box" type="number" min={1} step={1} inputMode="numeric" autoComplete="off" aria-label={`${t.dhikrGoal}: ${text}`}
            value={goal} onKeyDown={onlyDigits}
            onChange={(e) => { if (!e.target.validity.badInput) edit(uid, isNew, { goal: digits(e.target.value).slice(0, 6) }) }} />
          <button type="button" className="box" aria-label={t.remove(text)} disabled={rows.length === 1}
            onClick={() => (isNew ? remove(uid, true) : setAsking(uid))}>×</button>
        </div>
      )))}
      {rows.length < MOST_AZKAR
        ? <button type="button" className="link" onClick={add}>+ {t.addDhikr}</button>
        : <p className="hint left">{t.mostAzkar(MOST_AZKAR)}</p>}
      {problem && <p role="alert">{t[problem]}</p>}
      <div className="ends">
        <button className="button solid">{t.save}</button>
        <button type="button" className="link" onClick={close}>{t.cancel}</button>
      </div>
    </form>
  )
}

export function Azkar({ day, isToday, change }: Props) {
  const t = useText()
  const stored = useLiveQuery(allAzkar)
  const taps = useLiveQuery(todaysTaps) ?? []
  const { edits, open, write, close } = useEdits(isToday)
  if (!stored) return <div className="beside azkar" /> // so the page has its width from the start
  const all = edits ? edited(stored, edits, day.date, t) : stored // the circle shows changes while they are made
  const list = listOn(all, day.date)
  const { said, goal } = progress(all, day)

  const press = (z: Dhikr) => {
    let added = 0
    change((d) => {
      const n = d.azkar[z.uid] ?? 0, most = goalFor(z, d)
      added = n < most ? Math.min(TAP, most - n) : -n // a tap on a finished one starts it again
      return { ...d, azkar: { ...d.azkar, [z.uid]: n + added }, goals: { ...d.goals, [z.uid]: most } }
    })
    void keepTap({ date: day.date, uid: z.uid, added })
  }
  const onThisPage = (x: Tap) => x.date === day.date && list.some((z) => z.uid === x.uid)
  const undo = async () => {
    const last = await takeTap(onThisPage)
    if (last) change((d) => ({ ...d, azkar: { ...d.azkar, [last.uid]: Math.max(0, (d.azkar[last.uid] ?? 0) - last.added) } }))
  }

  return (
    <>
      <p className="today-total">{isToday ? t.todayAzkar(said, goal) : t.thatDayAzkar(said, goal)}</p>
      <p className="hint">{edits ? t.nameAndNumber : t.tapAfter}</p>
      <div className="beside azkar">
        {edits ? <EditList all={stored} today={day.date} edits={edits} write={write} close={close} /> : (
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
            <div className="ends">
              {isToday && <button className="link" onClick={open}>{t.setAzkar}</button>}
              {taps.some(onThisPage) && <button className="link undo" onClick={undo}>{t.undo}</button>}
            </div>
          </div>
        )}
        <AzkarCircle date={day.date} mark azkar={all} />
      </div>
    </>
  )
}
