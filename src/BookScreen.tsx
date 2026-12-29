import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { parseKey } from './dates'
import {
  addBooks, allBooks, loadBook, loadDraft, removeBook, saveBook, saveDraft, type Book as OneBook, type BookContent,
} from './db'
import { digits, SaveDay, type Props } from './parts'
import { useStored } from './stored'
import { saveNow } from './sync'
import { useText, type Text } from './text'

type When = BookContent['finished']
const NO_DATE: When = { year: '', month: '', day: '' }

function finishedText({ year, month, day }: When, t: Text, today: string): string {
  if (!month) return year
  return [day, t.months[Number(month) - 1], Number(year) === parseKey(today).year ? '' : year].filter(Boolean).join(' ')
}
const sortKey = ({ finished: { year, month, day } }: OneBook) =>
  `${year.padStart(4, '0')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`

/** Brings a book to the account now. Without internet it goes by itself later. */
const send = (uid: string) => { saveNow(`book:${uid}`).catch(() => {}) }

function NotSaved() {
  return <p className="small" role="alert">{useText().notSaved}</p>
}

/** Keeps everything but digits out of a number box, also "e", "-" and "." which it would take. */
const onlyDigits = (e: KeyboardEvent) => {
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !/\d/.test(e.key)) e.preventDefault()
}

/** One short answer: words, or a number of pages. */
function Field({ label, value, set, number, max, autoFocus }: {
  label: string; value: string; set: (value: string) => void; number?: boolean; max?: number; autoFocus?: boolean
}) {
  return (
    <label className="field">{label}
      {number ? (
        <input className="box" type="number" min={0} max={max} inputMode="numeric" autoComplete="off" value={value} onKeyDown={onlyDigits}
          onChange={(e) => { if (!e.target.validity.badInput) set(digits(e.target.value).replace(/^0+(?=\d)/, '').slice(0, 5)) }}
          onFocus={(e) => { if (e.target.value === '0') e.target.select() }} />
      ) : (
        <input className="box" autoComplete="off" autoFocus={autoFocus} dir="auto" value={value} onChange={(e) => set(e.target.value)} />
      )}
    </label>
  )
}

function Learned({ label, value, set, autoFocus }: { label: string; value: string; set: (value: string) => void; autoFocus?: boolean }) {
  return (
    <label className="field">{label}
      <textarea className="box" dir="auto" rows={4} autoFocus={autoFocus} value={value} onChange={(e) => set(e.target.value)} />
    </label>
  )
}

/** As much of the date as is remembered. */
function DateField({ label, value: { day, month, year }, set }: { label: string; value: When; set: (part: Partial<When>) => void }) {
  const t = useText()
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="when">
        <input className="box" inputMode="numeric" autoComplete="off" maxLength={2} placeholder={t.day} aria-label={t.day}
          value={day} onChange={(e) => set({ day: digits(e.target.value) })} />
        <select className="box" aria-label={t.month} value={month} onChange={(e) => set({ month: e.target.value })}>
          <option value="">{t.month}</option>
          {t.months.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
        </select>
        <input className="box" inputMode="numeric" autoComplete="off" maxLength={4} placeholder={t.year} aria-label={t.year}
          value={year} onChange={(e) => set({ year: digits(e.target.value) })} />
      </div>
    </fieldset>
  )
}

/** Asks first: what was written about the book goes with it. */
function RemoveBook({ uid }: { uid: string }) {
  const t = useText()
  const [asking, setAsking] = useState(false)
  if (!asking) return <button type="button" className="link" onClick={() => setAsking(true)}>{t.removeBook}</button>
  return (
    <div className="sure" role="alert">
      <p>{t.removeBookAsk}</p>
      <div className="does">
        <button type="button" className="button solid" onClick={() => void removeBook(uid)}>{t.yesRemove}</button>
        <button type="button" className="link" onClick={() => setAsking(false)}>{t.cancel}</button>
      </div>
    </div>
  )
}

/** Changes a book. Everything is stored while it is written; the button only closes. Without `all`: the lesson alone. */
function EditBook({ uid, all, close }: { uid: string; all: boolean; close: () => void }) {
  const t = useText()
  const { value: book, change, kept, failed } = useStored(uid, loadBook, saveBook)
  const [nameless, setNameless] = useState(false) // a book always keeps a name
  const form = useRef<HTMLFormElement>(null)
  const there = !!book
  useEffect(() => {
    if (there) form.current?.scrollIntoView({ block: 'nearest' })
  }, [there])
  if (!book) return null
  const edit = (part: Partial<BookContent>) => change((b) => ({ ...b, ...part }))
  const keep = async () => {
    if (!(await kept())) return
    send(uid)
    close()
  }
  return (
    <form className="sheet" ref={form} noValidate onSubmit={(e) => { e.preventDefault(); void keep() }}>
      {book.done && <Learned label={t.takeaway} value={book.learned} autoFocus set={(learned) => edit({ learned })} />}
      {all && (
        <>
          <Field label={t.bookTitle} value={nameless ? '' : book.text} set={(text) => {
            setNameless(!text.trim())
            if (text.trim()) edit({ text })
          }} />
          <Field label={t.totalPages} value={book.pages} number set={(pages) => edit({ pages })} />
          {book.done && <DateField label={t.dateFinished} value={book.finished}
            set={(part) => change((b) => ({ ...b, finished: { ...b.finished, ...part } }))} />}
        </>
      )}
      {failed && <NotSaved />}
      <div className="does"><button className="button solid">{t.save}</button></div>
      <div className="links">
        {book.done && (
          <button type="button" className="link" onClick={() => {
            edit({ done: false, finished: NO_DATE })
            void keep()
          }}>{t.backToReading}</button>
        )}
        {all && <RemoveBook uid={uid} />}
      </div>
    </form>
  )
}

/** A form that is not sent yet. Its words wait on this device, so an update or closing the app cannot lose them. */
function useDraft<T extends Record<string, string>>(name: string, empty: T) {
  const [words, setWords] = useState(empty)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    loadDraft(name).then((saved) => {
      if (!saved) return
      setWords((now) => ({ ...now, ...JSON.parse(saved) }))
      setOpen(true)
    }, () => {})
  }, [name])
  const write = (part: Partial<T>) => {
    const next = { ...words, ...part }
    setWords(next)
    saveDraft(name, Object.values(next).some(Boolean) ? JSON.stringify(next) : null).catch(() => {})
  }
  const clear = () => {
    setWords(empty)
    setOpen(false)
    saveDraft(name, null).catch(() => {})
  }
  return { words, write, clear, open, setOpen }
}

/** Adds a book. Only its name is needed. */
function BookForm({ name, setName, button, add, cancel, children }: {
  name: string; setName: (name: string) => void; button: string
  add: (text: string) => Promise<void>; cancel: () => void; children: ReactNode
}) {
  const t = useText()
  const [failed, setFailed] = useState(false)
  const busy = useRef(false)
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!name.trim()) return e.currentTarget.querySelector('input')?.focus()
    if (busy.current) return // a double tap is one book
    busy.current = true
    await add(name.trim()).catch(() => setFailed(true))
    busy.current = false
  }
  return (
    <form className="sheet" noValidate onSubmit={submit}>
      <Field label={t.bookTitle} value={name} set={setName} autoFocus={!name} />
      {children}
      {failed && <NotSaved />}
      <div className="does">
        <button className="button solid">{button}</button>
        <button type="button" className="link" onClick={cancel}>{t.cancel}</button>
      </div>
    </form>
  )
}

/** The ribbon gets longer with every page. Tapping the cover opens the form that corrects or removes the book. */
function Cover({ book, editing, onClick }: { book: OneBook; editing: boolean; onClick: () => void }) {
  const t = useText()
  const read = Number(book.pages) ? Math.min(1, Number(book.page) / Number(book.pages)) : 0.1
  return (
    <button className="cover" aria-label={`${t.edit}: ${book.text}`} aria-expanded={editing} onClick={onClick}>
      <span dir="auto">{book.text}</span>
      <i style={{ height: `${Math.max(5, 100 * read)}%` }} />
    </button>
  )
}

function Reading({ book, today, onPage, onFinished }: {
  book: OneBook; today: string; onPage: (page: string) => void; onFinished: () => void
}) {
  const t = useText()
  const { uid, text, page, pages } = book
  const [typed, setTyped] = useState<string | null>(null) // it counts once Update is tapped
  const [updated, setUpdated] = useState(false)
  const [refused, setRefused] = useState(false)
  const [editing, setEditing] = useState(false)
  const [failed, setFailed] = useState(false)
  const last = Number(pages) || undefined // without a number of pages there is no limit
  const beyond = (n: string) => !!last && Number(n) > last
  useEffect(() => setTyped((now) => (now === page ? null : now)), [page])
  useEffect(() => { // says so for a moment
    if (!updated) return
    const timer = setTimeout(() => setUpdated(false), 2000)
    return () => clearTimeout(timer)
  }, [updated])
  const store = async (part: Partial<BookContent>, then: () => void) => {
    try {
      await saveBook(uid, (b) => ({ ...b, ...part }))
      setFailed(false)
      then()
      send(uid)
    } catch {
      setFailed(true)
    }
  }
  const save = (e: FormEvent) => {
    e.preventDefault()
    const next = (typed ?? page).replace(/^0$/, '')
    setRefused(beyond(next))
    if (beyond(next)) return // the number stays in the box, to be corrected
    void store({ page: next }, () => {
      if (next) onPage(next)
      if (next === page) setTyped(null)
      setUpdated(true)
    })
  }
  const finish = () => {
    const [year, month, day] = Object.values(parseKey(today)).map(String)
    void store({ done: true, finished: { year, month, day } }, onFinished)
  }
  return (
    <div className="reading">
      <Cover book={book} editing={editing} onClick={() => setEditing(!editing)} />
      <div>
        <p className="name" dir="auto">{text}</p>
        {pages && <p className="small">{t.pageCount(pages)}</p>}
        {editing ? <EditBook uid={uid} all close={() => setEditing(false)} /> : (
          <>
            <form className="stopped" noValidate onSubmit={save}>
              <Field label={t.currentPage} value={typed ?? (page || '0')} number max={last}
                set={(next) => { setTyped(next); setUpdated(false); setRefused(false) }} />
              <button className="button solid" aria-live="polite">{updated ? t.saved : t.update}</button>
            </form>
            {refused && beyond(typed ?? page) && <p className="small beyond" role="alert">{t.beyondLast(pages)}</p>}
            {failed && <NotSaved />}
            <button className="link" onClick={finish}>{t.markFinished}</button>
          </>
        )}
      </div>
    </div>
  )
}

function StartBook() {
  const t = useText()
  const { words, write, clear, open, setOpen } = useDraft('start', { text: '', pages: '' })
  const cover = <div className="cover new" aria-hidden="true">+</div>
  if (!open) {
    return (
      <button className="reading start" onClick={() => setOpen(true)}>
        {cover}
        <span><span className="name">{t.addBook}</span><span className="small">{t.trackProgress}</span></span>
      </button>
    )
  }
  return (
    <div className="reading">
      {cover}
      <BookForm name={words.text} setName={(text) => write({ text })} button={t.startReading} cancel={clear}
        add={async (text) => {
          const [uid] = await addBooks([{ text, pages: words.pages }])
          clear()
          send(uid)
        }}>
        <Field label={t.totalPages} value={words.pages} number set={(pages) => write({ pages })} />
      </BookForm>
    </div>
  )
}

const HEIGHTS = [130, 140, 120, 150, 126] // five heights and four colors, so few books look the same

function Bookshelf({ books, today, onPage }: { books: OneBook[]; today: string; onPage: (page: string) => void }) {
  const t = useText()
  // `edit` is open below the shelf; `at` then keeps the book in its place while its date is being changed
  const [picked, setPicked] = useState<{ uid: string; edit?: 'lesson' | 'all'; at?: string } | null>(null)
  const { words, write, clear, open: adding, setOpen: setAdding } = useDraft('read', { text: '', day: '', month: '', year: '', learned: '' })
  const leaf = useRef<HTMLDivElement>(null)
  const place = (b: OneBook) => (b.uid === picked?.uid && picked.at) || sortKey(b)
  const read = books.filter((b) => b.done).sort((a, b) => place(b).localeCompare(place(a)) || b.at - a.at)
  const reading = books.filter((b) => !b.done)
  const shown = adding ? undefined : read.find((b) => b.uid === picked?.uid) ?? read[0]
  const edit = shown?.uid === picked?.uid ? picked?.edit : undefined
  useEffect(() => {
    if (picked || adding) leaf.current?.scrollIntoView({ block: 'nearest' })
  }, [picked, adding, shown?.uid])
  const pick = (next: typeof picked) => {
    setAdding(false)
    setPicked(next)
  }
  const when = shown && finishedText(shown.finished, t, today)
  return (
    <>
      <p className="small">{t.shelfCount(reading.length, read.length)}</p>
      <section>
        <h3>{t.readingNow}</h3>
        {reading.map((b) => (
          <Reading key={b.uid} book={b} today={today} onPage={onPage}
            onFinished={() => pick({ uid: b.uid, edit: 'lesson', at: today })} />
        ))}
        <StartBook />
      </section>
      <section>
        <h3>{t.finishedBooks}</h3>
        <div className="shelf">
          {read.map((b) => {
            const look = books.indexOf(b) // when it was added, so a book keeps its look
            return (
              <button key={b.uid} className={`spine color${look % 4}`} style={{ minHeight: HEIGHTS[look % 5] }}
                aria-pressed={b.uid === shown?.uid} onClick={() => pick({ uid: b.uid })}><span dir="auto">{b.text}</span></button>
            )
          })}
          <button className="spine new" style={{ minHeight: HEIGHTS[0] }} aria-pressed={adding} onClick={() => setAdding(true)}><span>+ {t.finishedBook}</span></button>
        </div>
        {shown && (
          <div className="leaf" ref={leaf}>
            <h3 dir="auto">{shown.text}</h3>
            {when && <p className="small">{t.finishedAt(when)}</p>}
            {edit ? <EditBook key={shown.uid} uid={shown.uid} all={edit === 'all'} close={() => setPicked({ uid: shown.uid })} /> : (
              <>
                <p className="small lesson-name">{t.takeaway}</p>
                <p className="lesson" dir="auto">{shown.learned.trim() || t.noTakeaway}</p>
                <button className="link" onClick={() => pick({ uid: shown.uid, edit: 'all', at: sortKey(shown) })}>
                  {shown.learned.trim() ? t.edit : t.addTakeaway}
                </button>
              </>
            )}
          </div>
        )}
        {adding && (
          <div className="leaf" ref={leaf}>
            <BookForm name={words.text} setName={(text) => write({ text })} button={t.addToShelf} cancel={clear}
              add={async (text) => {
                const { day, month, year, learned } = words
                const [uid] = await addBooks([{ text, learned, done: true, finished: { year, month, day } }])
                clear()
                setPicked({ uid })
                send(uid)
              }}>
              <DateField label={t.optional(t.dateFinished)} value={words} set={write} />
              <Learned label={t.optional(t.takeaway)} value={words.learned} set={(learned) => write({ learned })} />
            </BookForm>
          </div>
        )}
      </section>
    </>
  )
}

/** The page number belongs to the day. The books are one lasting list, so they are only on today's page. */
export function Book({ day, isToday, change, kept }: Props) {
  const t = useText()
  const books = useLiveQuery(allBooks)
  const book = (part: Partial<typeof day.book>) => change((d) => ({ ...d, book: { ...d.book, ...part } }))
  if (isToday) {
    // The day also notes the page, so it still shows in the calendar
    return books && <Bookshelf books={books} today={day.date} onPage={(page) => book({ page })} />
  }
  return (
    <>
      <label className="ask">{t.currentPage}
        <input className="line" inputMode="numeric" autoComplete="off" value={day.book.page}
          onChange={(e) => book({ page: digits(e.target.value) })} />
      </label>
      <SaveDay day={day} kept={kept} words={(d) => d.book.page} />
    </>
  )
}
