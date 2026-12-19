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

