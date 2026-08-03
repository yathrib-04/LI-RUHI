import Dexie, { type EntityTable } from 'dexie'
import { daysBetween } from './dates'

export interface Place { juz: string; surah: string; verse: string }
export type SadaqahKind = 'birr' | 'melkam' | 'helping' | 'own'

