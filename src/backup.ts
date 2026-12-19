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

