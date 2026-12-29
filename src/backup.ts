import Dexie from 'dexie'
import { useEffect, useState } from 'react'
import {
  addBooks, addDuas, addTodos, allAzkar, allBooks, allDuas, allTodos, db, emptyDay, note, type BookContent, type Day, type Place,
} from './db'
import { FIRST_AZKAR, type Dhikr } from './azkar'
import { SADAQAH } from './content'
import { merge, same } from './merge'
import { sync } from './sync'

/** One backup file: every day, task, dua and book, and the list of azkar. */
export interface Backup {
  app: 'li-ruhi'
  version: 1
  savedAt: string
  days: Day[]
  todos: { text: string; done: boolean }[]
  duas: { text: string }[]
  books: BookContent[]
  azkar: Dhikr[] // only what was changed or added; the days name them by uid
}

export async function makeBackup(): Promise<Backup> {
  return db.transaction('r', [db.days, db.todos, db.duas, db.books, db.azkar], async () => ({
    app: 'li-ruhi', version: 1, savedAt: new Date().toISOString(),
    days: await db.days.toArray(),
    todos: (await allTodos()).map(({ text, done }) => ({ text, done })),
    duas: (await allDuas()).map(({ text }) => ({ text })),
    books: (await allBooks()).map(({ id: _, uid: __, at: ___, ...book }) => book),
    azkar: (await db.azkar.toArray()).map(({ id: _, ...dhikr }) => dhikr),
  }))
}

export function saveFile(name: string, content: object) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(content)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Everything the account has about this person, in a file that Backup can open again. */
export async function downloadData(today: string) {
  await sync()
  const response = await fetch('/api/account')
  if (!response.ok) throw new Error(`Account data answered ${response.status}`)
  saveFile(`li-ruhi-my-data-${today}.json`, { ...(await makeBackup()), account: await response.json() })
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

function readDay(raw: Loose): Day | null {
  const date = text(raw.date)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return null
  const quran = object(raw.quran), sadaqah = object(raw.sadaqah), book = object(raw.book)
  return {
    ...emptyDay(date),
    prayer: ticks(raw.prayer),
    quran: { from: place(quran.from), to: place(quran.to), reflection: text(quran.reflection) },
    azkar: counts(raw.azkar),
    goals: counts(raw.goals),
    habits: ticks(raw.habits),
    sadaqah: {
      kind: SADAQAH.find((k) => k === sadaqah.kind) ?? null, birr: text(sadaqah.birr), own: text(sadaqah.own),
    },
    book: { read: book.read === true, page: text(book.page) },
    grateful: text(raw.grateful),
  }
}

function readBook(raw: Loose): BookContent {
  const { year, month, day } = object(raw.finished)
  return {
    text: text(raw.text), author: text(raw.author), pages: text(raw.pages), page: text(raw.page), done: raw.done === true,
    finished: { year: text(year), month: text(month), day: text(day) }, learned: text(raw.learned),
  }
}

function readDhikr(raw: Loose): Dhikr {
  const goals = Object.entries(counts(raw.goals)).filter(([from, n]) => /^(\d{4}-\d{2}-\d{2})?$/.test(from) && Number.isInteger(n) && n > 0)
  return {
    uid: text(raw.uid), at: Number(raw.at) || 0, text: text(raw.text), goals: Object.fromEntries(goals),
    removed: /^\d{4}-\d{2}-\d{2}$/.test(text(raw.removed)) ? text(raw.removed) : '',
  }
}
/** It needs a goal, and a name unless it is one of the first eight. */
const isDhikr = ({ uid, text, goals }: Dhikr) =>
  Object.keys(goals).length > 0 && /^[\w-]{1,60}$/.test(uid) && (!!text.trim() || FIRST_AZKAR.some((z) => z.uid === uid))

export function readBackup(json: string): Backup {
  let raw: Loose
  try {
    raw = object(JSON.parse(json))
  } catch {
    throw new NotOurs()
  }
  if (raw.app !== 'li-ruhi' || !Array.isArray(raw.days)) throw new NotOurs()
  if (typeof raw.version !== 'number' || raw.version > 1) throw new Newer()
  return {
    app: 'li-ruhi', version: 1, savedAt: text(raw.savedAt),
    days: list(raw.days).map(readDay).filter((d) => d !== null),
    todos: list(raw.todos).map((x) => ({ text: text(x.text), done: x.done === true })).filter((x) => x.text),
    duas: list(raw.duas).map((x) => ({ text: text(x.text) })).filter((x) => x.text),
    // Files from before there were books, or an own list of azkar, have none
    books: list(raw.books).map(readBook).filter((x) => x.text),
    azkar: list(raw.azkar).map(readDhikr).filter(isDhikr),
  }
}

/** Brings a backup in. Days in it replace the same days here; nothing else is removed. */
export async function restore(backup: Backup) {
  await keepCopy() // so this can be undone too
  await db.transaction('rw', [db.days, db.todos, db.duas, db.books, db.azkar, db.outbox], async () => {
    await db.days.bulkPut(backup.days)
    await note([...new Set(backup.days.map((d) => `day:${d.date}`))])
    const tasks = new Set((await db.todos.toArray()).map((x) => x.text))
    await addTodos(backup.todos.filter((x) => !tasks.has(x.text)))
    const duas = new Set((await db.duas.toArray()).map((x) => x.text))
    await addDuas(backup.duas.filter((x) => !duas.has(x.text)))
    const nameOf = (x: BookContent) => `${x.text}\n${x.author}`
    const books = new Set((await db.books.toArray()).map(nameOf))
    await addBooks(backup.books.filter((x) => !books.has(nameOf(x))))
    // A changed list here stays as it is; the file only adds to it what it does not say
    const here = await allAzkar()
    for (const dhikr of backup.azkar) {
      const mine = here.find((z) => z.uid === dhikr.uid)
      const next = mine ? merge(FIRST_AZKAR.find((z) => z.uid === dhikr.uid), mine, { ...dhikr, id: mine.id }) as Dhikr : dhikr
      if (mine && same(next, mine)) continue
      const { id, ...content } = next
      await db.azkar.put({ ...(id && { id }), ...content })
      await note([`azkar:${dhikr.uid}`])
    }
  })
}

// ---- Copies inside the app

const KEEP = 14

export async function keepCopy() {
  const backup = await makeBackup()
  if (!backup.days.length && !backup.todos.length && !backup.duas.length && !backup.books.length && !backup.azkar.length) return
  await db.transaction('rw', db.copies, async () => {
    await db.copies.put({ at: backup.savedAt, data: JSON.stringify(backup) })
    const all = await db.copies.orderBy('at').primaryKeys()
    await db.copies.bulkDelete(all.slice(0, -KEEP))
  })
}

async function dailyCopy(today: string) {
  if ((await db.meta.get('lastCopy'))?.value === today) return
  await keepCopy()
  await db.meta.put({ key: 'lastCopy', value: today })
}

// ---- A folder on the phone, where the browser allows it

type Permission = { mode: 'readwrite' }
type Folder = FileSystemDirectoryHandle & {
  queryPermission(p: Permission): Promise<PermissionState>
  requestPermission(p: Permission): Promise<PermissionState>
}
const picker = (globalThis as { showDirectoryPicker?: (o: object) => Promise<FileSystemDirectoryHandle> })
export const canUseFolder = () => 'showDirectoryPicker' in picker

export type FolderState = 'none' | 'ready' | 'asks'

const folder = async () => (await db.meta.get('folder'))?.value as Folder | undefined

export async function folderState(): Promise<FolderState> {
  const chosen = canUseFolder() ? await folder() : undefined
  if (!chosen) return 'none'
  return (await chosen.queryPermission({ mode: 'readwrite' })) === 'granted' ? 'ready' : 'asks'
}

export async function chooseFolder() {
  const chosen = await picker.showDirectoryPicker!({ id: 'li-ruhi', mode: 'readwrite' })
  await db.meta.put({ key: 'folder', value: chosen })
  await db.meta.delete('folderSaved')
  await saveToFolder()
}

export async function allowFolder(): Promise<boolean> {
  if ((await (await folder())?.requestPermission({ mode: 'readwrite' })) !== 'granted') return false
  await saveToFolder()
  return true
}

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

/** One file for each weekday, so a damaged file never costs more than a day. */
async function saveToFolder() {
  if ((await folderState()) !== 'ready') return
  const backup = await makeBackup()
  const local = new Date()
  const name = `li-ruhi-${DAYS[local.getDay()]}.json`
  const file = await (await (await folder())!.getFileHandle(name, { create: true })).createWritable()
  await file.write(JSON.stringify(backup))
  await file.close()
  await db.meta.put({ key: 'folderSaved', value: backup.savedAt })
}

/** Keeps the daily copy and the folder up to date. Tells if the folder needs permission again. */
export function useAutoBackup(today: string): FolderState {
  const [state, setState] = useState<FolderState>('none')
  useEffect(() => {
    let timer = 0
    const save = () => saveToFolder().catch(() => {}).then(folderState).then(setState).catch(() => {})
    dailyCopy(today).catch(() => {})
    save()
    const changed = (parts: object) => {
      const keys = Object.keys(parts)
      if (keys.some((k) => k.includes('/meta/'))) folderState().then(setState, () => {})
      if (!keys.some((k) => /\/(days|todos|duas|books|azkar)\//.test(k))) return
      clearTimeout(timer)
      timer = window.setTimeout(save, 3000)
    }
    Dexie.on('storagemutated', changed)
    return () => {
      clearTimeout(timer)
      Dexie.on.storagemutated.unsubscribe(changed)
    }
  }, [today])
  return state
}

