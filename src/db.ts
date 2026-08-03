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

