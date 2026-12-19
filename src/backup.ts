import Dexie from 'dexie'
import { useEffect, useState } from 'react'
import { db, emptyDay, type Day, type Place } from './db'
import { SADAQAH } from './content'

/** One backup file: every day, task and dua. */
export interface Backup {
  app: 'li-ruhi'
  version: 1
  savedAt: string
  days: Day[]
  todos: { text: string; done: boolean }[]
  duas: { text: string }[]
}

export async function makeBackup(): Promise<Backup> {
  return db.transaction('r', db.days, db.todos, db.duas, async () => ({
    app: 'li-ruhi', version: 1, savedAt: new Date().toISOString(),
    days: await db.days.toArray(),
    todos: (await db.todos.toArray()).map(({ text, done }) => ({ text, done })),
    duas: (await db.duas.toArray()).map(({ text }) => ({ text })),
  }))
}

// ---- Reading a file. It may have been changed by hand, so only known parts are taken.

export class NotOurs extends Error {}
export class Newer extends Error {}

type Loose = Record<string, unknown>
const object = (v: unknown): Loose => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Loose) : {})
const list = (v: unknown): Loose[] => (Array.isArray(v) ? v.map(object) : [])
const text = (v: unknown) => (typeof v === 'string' ? v : '')
const ticks = (v: unknown) =>
  Object.fromEntries(Object.entries(object(v)).filter((e): e is [string, boolean] => typeof e[1] === 'boolean'))
const counts = (v: unknown) =>
  Object.fromEntries(Object.entries(object(v)).filter((e): e is [string, number] => Number.isFinite(e[1])))
const place = (v: unknown): Place => {
  const p = object(v)
  return { juz: text(p.juz), surah: text(p.surah), verse: text(p.verse) }
}

