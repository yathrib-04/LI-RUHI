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

