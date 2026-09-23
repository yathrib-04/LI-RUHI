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

