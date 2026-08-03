import Dexie, { type EntityTable } from 'dexie'
import { daysBetween } from './dates'

export interface Place { juz: string; surah: string; verse: string }
export type SadaqahKind = 'birr' | 'melkam' | 'helping' | 'own'

export interface Day {
  date: string // YYYY-MM-DD
  prayer: Record<string, boolean> // "fajr.qabliya"
  quran: { from: Place; to: Place; reflection: string }
  azkar: Record<string, number>
  habits: Record<string, boolean>
  sadaqah: { kind: SadaqahKind | null; birr: string; own: string }
  book: { read: boolean; page: string }
  grateful: string
}
export interface Todo { id: number; text: string; done: boolean }
export interface Dua { id: number; text: string }
interface Meta { key: string; value: string | FileSystemDirectoryHandle }
export interface Copy { at: string; data: string } // a whole backup file, kept in the app

// To add something later (such as the Ramadan plan), add a version(3) with
// the new table. Existing days are carried over untouched.
const db = new Dexie('li-ruhi') as Dexie & {
  days: EntityTable<Day, 'date'>
  todos: EntityTable<Todo, 'id'>
  duas: EntityTable<Dua, 'id'>
  meta: EntityTable<Meta, 'key'>
  copies: EntityTable<Copy, 'at'>
}
db.version(1).stores({ days: 'date', todos: '++id', duas: '++id', meta: 'key' })
db.version(2).stores({ copies: 'at' })
export { db }

export function emptyDay(date: string): Day {
  const place = () => ({ juz: '', surah: '', verse: '' })
  return {
    date,
    prayer: {},
    quran: { from: place(), to: place(), reflection: '' },
    azkar: {},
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

/** Applies one change to the stored day, so nothing else in it can be lost. */
export function saveDay(date: string, change: Change) {
  return db.transaction('rw', db.days, async () => {
    await db.days.put(change(await loadDay(date)))
  })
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

