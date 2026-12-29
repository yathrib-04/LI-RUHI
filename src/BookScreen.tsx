import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { parseKey } from './dates'
import { addBooks, allBooks, loadBook, removeBook, saveBook, type Book as OneBook, type BookContent } from './db'
import { AddLine, digits, Save, SaveDay, TickRow, type Props } from './parts'
import { useStored } from './stored'
import { useText, type Text } from './text'

type Edit = (part: Partial<BookContent>) => void

/** What someone can write about a book. */
const wordsOf = (b: OneBook | undefined) => b && [b.text, b.author, b.pages, b.page, b.finished, b.learned]

function finishedText({ year, month, day }: BookContent['finished'], t: Text, today: string): string {
  if (!month) return year
  return [day, t.months[Number(month) - 1], Number(year) === parseKey(today).year ? '' : year].filter(Boolean).join(' ')
}
const sortKey = ({ finished: { year, month, day } }: OneBook) =>
  `${year.padStart(4, '0')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`

/** The name, author and number of pages. A book always keeps a name. */
function About({ book, edit }: { book: OneBook; edit: Edit }) {
  const t = useText()
  const [empty, setEmpty] = useState(false)
  return (
    <>
      <label className="ask">{t.bookName}
        <input className="line" autoComplete="off" dir="auto" value={empty ? '' : book.text} onBlur={() => setEmpty(false)}
          onChange={(e) => {
            const text = e.target.value
            setEmpty(!text.trim())
            if (text.trim()) edit({ text })
          }} />
      </label>
      <label className="ask">{t.author}
        <input className="line" autoComplete="off" dir="auto" value={book.author} onChange={(e) => edit({ author: e.target.value })} />
      </label>
      <label className="ask">{t.pages}
        <input className="line" autoComplete="off" inputMode="numeric" value={book.pages}
          onChange={(e) => edit({ pages: digits(e.target.value) })} />
      </label>
    </>
  )
}

/** Asks first: what was written about the book goes with it. */
function RemoveBook({ uid }: { uid: string }) {
  const t = useText()
  const [asking, setAsking] = useState(false)
  if (!asking) return <button className="button" onClick={() => setAsking(true)}>{t.removeBook}</button>
  return (
    <div className="found" role="alert">
      <p>{t.removeBookAsk}</p>
      <div className="kinds">
        <button className="button solid" onClick={() => void removeBook(uid)}>{t.yesRemove}</button>
        <button className="button" onClick={() => setAsking(false)}>{t.cancel}</button>
      </div>
    </div>
  )
}

function ReadingNow({ uid, today, onPage, onFinished }: {
  uid: string; today: string; onPage: (page: string) => void; onFinished: () => void
}) {
  const t = useText()
  const { value: book, change, kept } = useStored(uid, loadBook, saveBook)
  const [editing, setEditing] = useState(false)
  if (!book) return null
  const edit: Edit = (part) => change((b) => ({ ...b, ...part }))
  const finish = () => {
    const [year, month, day] = Object.values(parseKey(today)).map(String)
    edit({ done: true, page: book.pages || book.page, finished: { year, month, day } })
    onFinished()
  }
  return (
    <div className="book">
      <div className="book-head">
        <p dir="auto">{book.text}{book.author && <span className="author">{book.author}</span>}</p>
        <button className="link" aria-expanded={editing} aria-label={`${editing ? t.close : t.edit}: ${book.text}`}
          onClick={() => setEditing(!editing)}>{editing ? t.close : t.edit}</button>
      </div>
      {editing && <div className="about"><About book={book} edit={edit} /></div>}
      <label className="stopped">{t.stoppedAt}
        <input className="line" inputMode="numeric" autoComplete="off" value={book.page}
          onChange={(e) => {
            const page = digits(e.target.value)
            edit({ page })
            onPage(page)
          }} />
        {book.pages && <span>{t.ofPages(book.pages)}</span>}
      </label>
      <Save name={`book:${uid}`} words={wordsOf(book)} kept={kept} read={async () => wordsOf(await loadBook(uid))}>
        <button className="button lined" onClick={finish}>{t.finishedIt}</button>
      </Save>
      {editing && <div className="end"><RemoveBook uid={uid} /></div>}
    </div>
  )
}

/** Everything about a book that was read. */
function Finished({ uid }: { uid: string }) {
  const t = useText()
  const { value: book, change, kept } = useStored(uid, loadBook, saveBook)
  const top = useRef<HTMLDivElement>(null)
  const there = !!book
  useEffect(() => {
    if (there) top.current?.scrollIntoView({ block: 'nearest' })
  }, [there])
  if (!book) return null
  const edit: Edit = (part) => change((b) => ({ ...b, ...part }))
  const { year, month, day } = book.finished
  const when = (part: Partial<BookContent['finished']>) => change((b) => ({ ...b, finished: { ...b.finished, ...part } }))
  return (
    <div className="about" ref={top}>
      <label className="ask">{t.whatILearned}
        <textarea className="lines four" dir="auto" value={book.learned} onChange={(e) => edit({ learned: e.target.value })} />
      </label>
      <fieldset className="ask">
        <legend>{t.finishedOn}</legend>
        <div className="when">
          <input className="line" inputMode="numeric" autoComplete="off" maxLength={2} placeholder={t.day} aria-label={t.day}
            value={day} onChange={(e) => when({ day: digits(e.target.value) })} />
          <select className="line" aria-label={t.month} value={month} onChange={(e) => when({ month: e.target.value })}>
            <option value="">{t.month}</option>
            {t.months.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
          </select>
          <input className="line" inputMode="numeric" autoComplete="off" maxLength={4} placeholder={t.year} aria-label={t.year}
            value={year} onChange={(e) => when({ year: digits(e.target.value) })} />
        </div>
      </fieldset>
      <About book={book} edit={edit} />
      <Save name={`book:${uid}`} words={wordsOf(book)} kept={kept} read={async () => wordsOf(await loadBook(uid))}>
        <button className="button lined"
          onClick={() => edit({ done: false, finished: { year: '', month: '', day: '' } })}>{t.stillReading}</button>
      </Save>
      <div className="end"><RemoveBook uid={uid} /></div>
    </div>
  )
}

function Books({ books, today, onPage }: { books: OneBook[]; today: string; onPage: (page: string) => void }) {
  const t = useText()
  // `at` keeps the opened book in its place while its date is being changed
  const [opened, setOpened] = useState<{ uid: string; at: string } | null>(null)
  const place = (b: OneBook) => (b.uid === opened?.uid ? opened.at : sortKey(b))
  const read = books.filter((b) => b.done).sort((a, b) => place(b).localeCompare(place(a)) || b.at - a.at)
  return (
    <>
      <section>
        <h3>{t.readingNow}</h3>
        {books.filter((b) => !b.done).map((b) => (
          <ReadingNow key={b.uid} uid={b.uid} today={today} onPage={onPage} onFinished={() => setOpened({ uid: b.uid, at: today })} />
        ))}
        <AddLine placeholder={t.newBook} add={(text) => addBooks([{ text }])} />
      </section>
      <section>
        <h3>{t.readBooks(read.length)}</h3>
        <AddLine placeholder={t.oldBook} add={async (text) => {
          const [uid] = await addBooks([{ text, done: true }])
          setOpened({ uid, at: '9999' })
        }} />
        {read.map((b) => {
          const open = b.uid === opened?.uid
          return (
            <div className="finished" key={b.uid}>
              <button className="read" aria-expanded={open} onClick={() => setOpened(open ? null : { uid: b.uid, at: sortKey(b) })}>
                <span dir="auto">{b.text}{b.author && <span className="author">{b.author}</span>}</span>
                <span>{open ? t.close : finishedText(b.finished, t, today)}</span>
              </button>
              {open && <Finished uid={b.uid} />}
            </div>
          )
        })}
      </section>
    </>
  )
}

/** The tick belongs to the day. The books are one lasting list, so they are only on today's card. */
export function Book({ day, isToday, change, kept }: Props) {
  const t = useText()
  const books = useLiveQuery(allBooks)
  const [hadPage] = useState(!!day.book.page) // written before there was a list of books
  const book = (part: Partial<typeof day.book>) => change((d) => ({ ...d, book: { ...d.book, ...part } }))
  return (
    <>
      <TickRow on={day.book.read} set={(read) => book({ read })}>{t.iRead}</TickRow>
      {(!isToday || (hadPage && books?.length === 0)) && (
        <>
          <label className="ask">{t.stoppedAt}
            <input className="line" inputMode="numeric" autoComplete="off" value={day.book.page}
              onChange={(e) => book({ page: digits(e.target.value) })} />
          </label>
          <SaveDay day={day} kept={kept} words={(d) => d.book.page} />
        </>
      )}
      {/* The day also notes the page, so it still shows in the calendar */}
      {isToday && books && <Books books={books} today={day.date} onPage={(page) => book({ page })} />}
    </>
  )
}
