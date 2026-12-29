import { birrOf, type Day } from './db'
import type { CardId } from './Pictures'
import type { Text } from './text'

/**
 * `nav`: these cards have Previous / All cards / Next at the bottom.
 * `list`: one lasting list, not part of a day's page.
 */
export const CARDS: { id: CardId; soft?: boolean; nav?: boolean; list?: boolean }[] = [
  { id: 'prayer', nav: true },
  { id: 'quran', soft: true, nav: true },
  { id: 'azkar', soft: true, nav: true },
  { id: 'habits' },
  { id: 'book' },
  { id: 'grateful', soft: true },
  { id: 'todo', soft: true, list: true },
  { id: 'dua', list: true },
]
export const isCard = (id: string): id is CardId => CARDS.some((c) => c.id === id)

export const PRAYER_COLUMNS = ['qabliya', 'badiya', 'khushoo', 'ontime'] as const
export const PRAYERS = [
  { id: 'fajr', without: 'badiya' },
  { id: 'dhuhr', without: '' },
  { id: 'asr', without: 'badiya' },
  { id: 'maghrib', without: 'qabliya' },
  { id: 'isha', without: 'qabliya' },
] as const
export const AZKAR = [
  { id: 'subhanallah', target: 100 },
  { id: 'alhamdulillah', target: 100 },
  { id: 'allahuakbar', target: 100 },
  { id: 'lailaha', target: 100 },
  { id: 'astaghfirullah', target: 200 },
  { id: 'salawat', target: 200 },
  { id: 'bihamdihi', target: 100 },
  { id: 'lahawla', target: 100 },
] as const
export const HABITS = ['tahajjud', 'morning', 'evening', 'quran', 'dua', 'sadaqah'] as const
export const SADAQAH = ['birr', 'melkam', 'helping', 'own'] as const

const ticked = (ticks: Record<string, boolean>) => Object.values(ticks).filter(Boolean).length

export const prayerTicks = (day: Day) => ticked(day.prayer)
export const habitTicks = (day: Day) => ticked(day.habits)
export const azkarTotal = (day: Day) => Object.values(day.azkar).reduce((a, b) => a + b, 0)
export const didQuran = ({ quran: { from, to, reflection } }: Day) =>
  [...Object.values(from), ...Object.values(to), reflection].some((s) => s.trim())
export const didBook = ({ book }: Day) => book.read || !!book.page
export const didThank = (day: Day) => !!day.grateful.trim()

/** True if anything at all was written or ticked that day. */
export const isWritten = (day: Day) =>
  prayerTicks(day) + habitTicks(day) + azkarTotal(day) > 0 || didQuran(day) || didBook(day) || didThank(day)

export function totalsOf(days: Day[]): Record<Exclude<keyof Text['totalRows'], 'books'>, number> {
  const sum = (f: (d: Day) => number | boolean) => days.reduce((n, d) => n + Number(f(d)), 0)
  return {
    days: sum(isWritten), prayers: sum(prayerTicks), azkar: sum(azkarTotal), habits: sum(habitTicks),
    quran: sum((d) => didQuran(d) || !!d.habits.quran),
    grateful: sum(didThank), birr: sum(birrOf),
  }
}

/** The small line under each card's name. The books are a lasting list: a past day has only its page number. */
export function status(id: CardId, day: Day, todos: { done: boolean }[], books: { done: boolean }[] | null, t: Text): string {
  switch (id) {
    case 'prayer': return t.outOf(prayerTicks(day), 16)
    case 'quran': return t.readAndReflect
    case 'azkar': return t.outOf(azkarTotal(day), 1000)
    case 'habits': return t.outOf(habitTicks(day), HABITS.length)
    case 'book': {
      if (!books) return t.onPage(day.book.page || '–')
      const reading = books.filter((x) => !x.done).length
      return reading ? t.reading(reading) : t.startNew
    }
    case 'grateful': return t.dailyGratitude
    case 'todo': return todos.length ? t.outOf(todos.filter((x) => x.done).length, todos.length) : t.addATask
    case 'dua': return t.personalDuas
  }
}
