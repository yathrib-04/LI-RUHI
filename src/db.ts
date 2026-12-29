import Dexie, { type EntityTable } from 'dexie'
import { databaseName } from './account'
import { FIRST_AZKAR, type Dhikr } from './azkar'
import { dayKey, daysBetween } from './dates'

export interface Place { juz: string; surah: string; verse: string }
export type SadaqahKind = 'birr' | 'melkam' | 'helping' | 'own'

export interface Day {
  date: string // YYYY-MM-DD
  prayer: Record<string, boolean> // "fajr.qabliya"
  quran: { from: Place; to: Place; reflection: string }
  azkar: Record<string, number> // how many of each were said, by its uid
  goals?: Record<string, number> // and the goal it had that day. Days from before the own lists have none
  habits: Record<string, boolean>
  sadaqah: { kind: SadaqahKind | null; birr: string; own: string }
  book: { read: boolean; page: string }
  grateful: string
}
// `uid` is the same on every device; `at` is when it was added, and keeps the order
export interface Listed { id: number; uid: string; at: number; text: string }
export interface Todo extends Listed { done: boolean }
export type Dua = Listed
/** `text` is its name. Only that is needed. */
export interface BookContent {
  text: string; author: string; pages: string; page: string
  done: boolean
  finished: { year: string; month: string; day: string } // as much of it as is remembered
  learned: string
}
export type Book = Listed & BookContent
interface Meta { key: string; value: string | FileSystemDirectoryHandle }
export interface Copy { at: string; data: string } // a whole backup file, kept in the app

/** Something changed here that the account does not have yet. `sent` is what went out without an answer so far. */
interface Waiting { key: string; sent?: string | null }
/** What the account has, as this device last saw it. */
interface Synced { key: string; rev: number; data: string | null }

// To add something later (such as the Ramadan plan), add a version(6) with the new
// table, and its kind to KINDS in sync.ts. Existing days are carried over untouched.
const db = new Dexie(databaseName()) as Dexie & {
  days: EntityTable<Day, 'date'>
  todos: EntityTable<Todo, 'id'>
  duas: EntityTable<Dua, 'id'>
  books: EntityTable<Book, 'id'>
  azkar: EntityTable<Dhikr, 'id'>
  meta: EntityTable<Meta, 'key'>
  copies: EntityTable<Copy, 'at'>
  outbox: EntityTable<Waiting, 'key'>
  synced: EntityTable<Synced, 'key'>
}
db.version(1).stores({ days: 'date', todos: '++id', duas: '++id', meta: 'key' })
db.version(2).stores({ copies: 'at' })
db.version(3).stores({ todos: '++id, &uid, at', duas: '++id, &uid, at', outbox: 'key', synced: 'key' })
  .upgrade(async (tx) => {
    // Everything written before there were accounts has to go to the account too
    const keys = (await tx.table('days').toCollection().primaryKeys()).map((date) => `day:${date}`)
    for (const [table, kind] of [['todos', 'todo'], ['duas', 'dua']]) {
      await tx.table(table).toCollection().modify((item) => {
        item.uid = crypto.randomUUID()
        item.at = item.id
        keys.push(`${kind}:${item.uid}`)
      })
    }
    await tx.table('outbox').bulkAdd(keys.map((key) => ({ key })))
  })
db.version(4).stores({ books: '++id, &uid, at' }).upgrade(async (tx) => {
  // Books added on a newer device may have come here before this version knew them
  for (const { key, data } of await tx.table('synced').where('key').startsWith('book:').toArray() as Synced[]) {
    if (data) await tx.table('books').add({ ...JSON.parse(data), uid: key.slice('book:'.length) })
  }
})
db.version(5).stores({ azkar: '++id, &uid, at' }).upgrade(async (tx) => {
  for (const { key, data } of await tx.table('synced').where('key').startsWith('azkar:').toArray() as Synced[]) {
    if (data) await tx.table('azkar').add({ ...JSON.parse(data), uid: key.slice('azkar:'.length) })
  }
})
export { db }

export function emptyDay(date: string): Day {
  const place = () => ({ juz: '', surah: '', verse: '' })
  return {
    date,
    prayer: {},
    quran: { from: place(), to: place(), reflection: '' },
    azkar: {},
    goals: {},
    habits: {},
    sadaqah: { kind: null, birr: '', own: '' },
    book: { read: false, page: '' },
    grateful: '',
  }
}

export async function loadDay(date: string): Promise<Day> {
  return (await db.days.get(date)) ?? emptyDay(date)
}

export type Change = (day: Day) => Day

/** Tells sync.ts that something is waiting for the account. */
export const written = new EventTarget()

/** Notes what has to go to the account, in the same transaction as the change itself. */
export async function note(keys: string[]) {
  const there = await db.outbox.bulkGet(keys)
  await db.outbox.bulkAdd(keys.filter((_, i) => !there[i]).map((key) => ({ key })))
  written.dispatchEvent(new Event('change'))
}

/** Applies one change to the stored day, so nothing else in it can be lost. */
export function saveDay(date: string, change: Change) {
  return db.transaction('rw', db.days, db.outbox, async () => {
    await db.days.put(change(await loadDay(date)))
    await note([`day:${date}`])
  })
}

const listed = <T>(items: T[]) => items.map((item, i) => ({ ...item, uid: crypto.randomUUID(), at: Date.now() + i }))

export const allTodos = () => db.todos.orderBy('at').toArray()
export const addTodos = (items: Pick<Todo, 'text' | 'done'>[]) => db.transaction('rw', db.todos, db.outbox, async () => {
  const added = listed(items)
  await db.todos.bulkAdd(added)
  await note(added.map((x) => `todo:${x.uid}`))
})
export const tickTodo = ({ id, uid }: Todo, done: boolean) => db.transaction('rw', db.todos, db.outbox, async () => {
  if (await db.todos.update(id, { done })) await note([`todo:${uid}`])
})
export const removeTodo = ({ id, uid }: Todo) => db.transaction('rw', db.todos, db.outbox, async () => {
  await db.todos.delete(id)
  await note([`todo:${uid}`])
})

export const allDuas = () => db.duas.orderBy('at').toArray()
export const addDuas = (items: Pick<Dua, 'text'>[]) => db.transaction('rw', db.duas, db.outbox, async () => {
  const added = listed(items)
  await db.duas.bulkAdd(added)
  await note(added.map((x) => `dua:${x.uid}`))
})
export const removeDua = ({ id, uid }: Dua) => db.transaction('rw', db.duas, db.outbox, async () => {
  await db.duas.delete(id)
  await note([`dua:${uid}`])
})

export const allBooks = () => db.books.orderBy('at').toArray()
export const loadBook = (uid: string) => db.books.where('uid').equals(uid).first()
/** Returns their uids. */
export const addBooks = (items: (Pick<Book, 'text'> & Partial<BookContent>)[]) => db.transaction('rw', db.books, db.outbox, async () => {
  const empty = { author: '', pages: '', page: '', done: false, finished: { year: '', month: '', day: '' }, learned: '' }
  const added = listed(items.map((x) => ({ ...empty, ...x })))
  await db.books.bulkAdd(added)
  await note(added.map((x) => `book:${x.uid}`))
  return added.map((x) => x.uid)
})
/** Applies one change to the stored book. If it was removed meanwhile, it stays removed. */
export const saveBook = (uid: string, change: (book: Book) => Book) => db.transaction('rw', db.books, db.outbox, async () => {
  const book = await loadBook(uid)
  if (!book) return
  await db.books.put(change(book))
  await note([`book:${uid}`])
})
export const removeBook = (uid: string) => db.transaction('rw', db.books, db.outbox, async () => {
  await db.books.where('uid').equals(uid).delete()
  await note([`book:${uid}`])
})

/** Everyone's own list, with what was removed from it. */
export async function allAzkar(): Promise<Dhikr[]> {
  const stored = await db.azkar.toArray()
  const untouched = FIRST_AZKAR.filter((z) => !stored.some((x) => x.uid === z.uid))
  return [...untouched, ...stored].sort((a, b) => a.at - b.at)
}
/** Applies one change to the list. Today's counts get the new goals; older days keep theirs. */
export const saveAzkar = (today: string, change: (all: Dhikr[]) => Dhikr[]) => db.transaction('rw', db.azkar, db.days, db.outbox, async () => {
  const before = await allAzkar()
  const changed = change(before).filter((z) => !before.includes(z))
  await db.azkar.bulkPut(changed)
  await note(changed.map((z) => `azkar:${z.uid}`))
  const day = await db.days.get(today)
  const counted = changed.filter((z) => z.goals[today] && day?.azkar[z.uid])
  if (!day || !counted.length) return
  await db.days.put({ ...day, goals: { ...day.goals, ...Object.fromEntries(counted.map((z) => [z.uid, z.goals[today]])) } })
  await note([`day:${today}`])
})

/** A tap on the azkar, made `on` a day on the page of `date`. `added` is below 0 if it set the count back to 0. */
export interface Tap { date: string; on: string; uid: string; added: number }
/** Today's taps, so they can be taken back one by one until the day ends. They stay on this device only. */
export async function todaysTaps(): Promise<Tap[]> {
  const { value } = (await db.meta.get('lastTap')) ?? {}
  const taps: Tap[] = value ? [JSON.parse(value as string)].flat() : [] // it was a single one at first
  return taps.filter((x) => x.on === dayKey())
}
const putTaps = (taps: Tap[]) => db.meta.put({ key: 'lastTap', value: JSON.stringify(taps) })
export const keepTap = (tap: Omit<Tap, 'on'>) => db.transaction('rw', db.meta, async () => {
  await putTaps([...await todaysTaps(), { ...tap, on: dayKey() }])
})
/** Takes the newest of these taps out, so each one can be taken back only once. */
export const takeTap = (which: (tap: Tap) => boolean) => db.transaction('rw', db.meta, async () => {
  const taps = await todaysTaps()
  const at = taps.map(which).lastIndexOf(true)
  if (at < 0) return
  const [tap] = taps.splice(at, 1)
  await putTaps(taps)
  return tap
})

/** Words of a form that is not sent yet, such as a new book. They stay on this device only. */
export const loadDraft = async (name: string) => (await db.meta.get(`draft:${name}`))?.value as string | undefined
export const saveDraft = async (name: string, words: string | null) => {
  if (words) await db.meta.put({ key: `draft:${name}`, value: words })
  else await db.meta.delete(`draft:${name}`)
}

/** The saved days from one date to another, both included. */
export function daysFrom(first: string, last: string): Promise<Day[]> {
  return db.days.where('date').between(first, last, true, true).toArray()
}
export const monthDays = (date: string) => daysFrom(`${date.slice(0, 7)}-01`, `${date.slice(0, 7)}-31`)
export const yearDays = (date: string) => daysFrom(`${date.slice(0, 4)}-01-01`, `${date.slice(0, 4)}-12-31`)

/** The amount given on a day: only what the Sadaqah card shows as birr. */
export function birrOf(day: Day): number {
  if (!day.habits.sadaqah || day.sadaqah.kind !== 'birr') return 0
  return Number(day.sadaqah.birr) || 0
}

/** Notes today's visit; true if at least one whole day was missed before it. */
export function visit(today: string): Promise<boolean> {
  return db.transaction('rw', db.meta, async () => {
    const last = (await db.meta.get('lastVisit'))?.value as string | undefined
    if (last !== today) {
      if (last && daysBetween(last, today) > 1) await db.meta.put({ key: 'welcomeBack', value: today })
      await db.meta.put({ key: 'lastVisit', value: today })
    }
    return (await db.meta.get('welcomeBack'))?.value === today
  })
}
