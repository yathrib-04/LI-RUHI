import { useEffect } from 'react'
import type { Answer, Doc } from '../box/types'
import { account, checkAccount, signOut } from './account'
import type { EntityTable } from 'dexie'
import { db, emptyDay, written, type Day, type Listed } from './db'
import { merge, same } from './merge'
import { forgetPlace } from './prayerTimes'
import { isOn, turnOff } from './reminder'

// Everything is written on this device first. This file carries it to the account and
// brings in what was written elsewhere, whenever there is internet.

type Content = Record<string, unknown> | null // null: removed
interface Kind {
  read: (id: string) => Promise<Content>
  write: (id: string, content: Content) => Promise<unknown>
  /** The id of the same thing added here before this device knew the account. */
  twin?: (content: Content) => Promise<string | undefined>
}

const LISTS = { todo: db.todos, dua: db.duas, book: db.books, azkar: db.azkar } as unknown as Record<string, EntityTable<Listed, 'id'>>

function list(name: string): Kind {
  const table = LISTS[name]
  const find = (uid: string) => table.where('uid').equals(uid).first()
  return {
    async read(uid) {
      const { id: _, uid: __, ...content } = (await find(uid)) ?? {} as Partial<Listed>
      return 'text' in content ? content : null
    },
    async write(uid, content) {
      const id = (await find(uid))?.id
      if (content) await table.put({ ...(id && { id }), uid, ...content } as Listed)
      else if (id) await table.delete(id)
    },
    async twin(content) {
      for (const item of await table.filter((x) => x.text === content?.text).toArray()) {
        if (await db.synced.get(`${name}:${item.uid}`)) continue
        await table.update(item.id, { at: content?.at as number })
        return item.uid
      }
    },
  }
}

/** What can be saved. A kind this version does not know stays in `synced` for a newer one. */
const KINDS: Record<string, Kind | undefined> = {
  day: {
    read: async (date) => ((await db.days.get(date)) as Content | undefined) ?? null,
    write: (date, content) => db.days.put({ ...emptyDay(date), ...content } as Day),
  },
  todo: list('todo'),
  dua: list('dua'),
  book: list('book'),
  azkar: { ...list('azkar'), twin: undefined }, // each day's counts hold on to its uid, so it can never change
}
const kindOf = (key: string): [Kind | undefined, string] => {
  const at = key.indexOf(':')
  return [KINDS[key.slice(0, at)], key.slice(at + 1)]
}
const readData = async (key: string) => {
  const [kind, id] = kindOf(key)
  const content = await kind?.read(id)
  return content ? JSON.stringify(content) : null
}
const parse = (data: string | null | undefined): Content => (data ? JSON.parse(data) : null)

const CURSOR = 'syncCursor', READY = 'syncReady'
const TABLES = [db.days, db.todos, db.duas, db.books, db.azkar, db.meta, db.outbox, db.synced]
const BATCH = 100, BATCH_SIZE = 1_000_000 // letters in one request; a single page may not be longer

/** True once everything the account had has arrived on this device. */
export const isReady = async () => !!(await db.meta.get(READY))
export const isWaiting = async () => (await db.outbox.count()) > 0
export const isWaitingFor = async (key: string) => !!(await db.outbox.get(key))

/** The next request: how far we are, and what changed here. */
function pack() {
  return db.transaction('rw', TABLES, async () => {
    const since = Number((await db.meta.get(CURSOR))?.value ?? 0)
    const changes: Doc[] = []
    if (!(await isReady())) return { since, changes } // first see what the account has
    let size = 0
    for (const row of await db.outbox.limit(BATCH).toArray()) {
      // What went out without an answer goes out again as it was: the server may have it already
      const data = row.sent === undefined ? await readData(row.key) : row.sent
      const length = data?.length ?? 0
      if (length > BATCH_SIZE) continue
      if (size + length > BATCH_SIZE) break
      size += length
      changes.push({ key: row.key, rev: (await db.synced.get(row.key))?.rev ?? 0, data })
      if (row.sent === undefined) await db.outbox.put({ key: row.key, sent: data })
    }
    return { since, changes }
  })
}

async function ask(body: { since: number; changes: Doc[] }): Promise<Answer> {
  const text = JSON.stringify({ account: account?.id, ...body })
  const response = await fetch('/api/sync', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: text,
    keepalive: text.length < 20_000, // so closing the app does not stop it
    signal: AbortSignal.timeout(30_000),
  })
  if (response.status === 401 || response.status === 409) await checkAccount(clearDevice) // signed out, deleted, or someone else
  if (!response.ok) throw new Error(`Saving answered ${response.status}`)
  return response.json()
}

/** Takes in one version from the account. Returns true if something changed here. */
async function take({ key, rev, data }: Doc): Promise<boolean> {
  const known = await db.synced.get(key)
  if (known && known.rev >= rev) return false
  await db.synced.put({ key, rev, data })
  const [kind, id] = kindOf(key)
  if (!kind) return false
  const theirs = parse(data)
  if (!known && theirs && kind.twin && !(await kind.read(id))) {
    const twin = await kind.twin(theirs)
    if (twin) {
      const name = key.slice(0, key.indexOf(':'))
      await LISTS[name].where('uid').equals(twin).modify({ uid: id })
      await db.outbox.delete(`${name}:${twin}`)
      await db.outbox.put({ key })
    }
  }
  const waiting = await db.outbox.get(key)
  const mine = await kind.read(id)
  let next = theirs
  if (waiting) {
    const base = waiting.sent === data ? theirs : parse(known?.data)
    next = mine && theirs ? merge(base, mine, theirs) as Content : null // removing wins
    if (same(next, theirs)) await db.outbox.delete(key)
    else await db.outbox.put({ key })
  }
  if (same(next, mine)) return false
  await kind.write(id, next)
  return true
}

const arrived = new EventTarget()
/** Tells when pages were changed by what came from the account. */
export function onArrived(action: () => void) {
  arrived.addEventListener('change', action)
  return () => arrived.removeEventListener('change', action)
}

async function unpack(changes: Doc[], answer: Answer) {
  const changed = await db.transaction('rw', TABLES, async () => {
    const sent = new Map(changes.map((c) => [c.key, c.data]))
    for (const [key, rev] of answer.saved) {
      const data = sent.get(key) ?? null
      await db.synced.put({ key, rev, data })
      if ((await readData(key)) === data) await db.outbox.delete(key)
      else await db.outbox.put({ key }) // written on since
    }
    let some = false
    for (const doc of answer.docs) some = (await take(doc)) || some
    await db.meta.put({ key: CURSOR, value: String(answer.cursor) })
    if (!answer.more) await db.meta.put({ key: READY, value: 'yes' })
    return some
  })
  if (changed) arrived.dispatchEvent(new Event('change'))
}

async function everything() {
  let more = true
  for (let round = 0; round < 500; round++) {
    const request = await pack()
    if (!more && !request.changes.length) return
    const answer = await ask(request)
    await unpack(request.changes, answer)
    more = answer.more
  }
}

let running: Promise<void> | null = null
/** Brings this device and the account together. One at a time, also across tabs. */
export function sync(): Promise<void> {
  running ??= (navigator.locks ? navigator.locks.request(`sync-${db.name}`, everything) : everything())
    .finally(() => { running = null })
  return running
}

/** Brings one page or book to the account now, also what was written while it was on its way. */
export async function saveNow(key: string) {
  for (let round = 0; round < 3; round++) {
    await sync()
    if (!(await isWaitingFor(key))) return
  }
}

export function useSync() {
  useEffect(() => {
    let timer = 0
    const now = () => {
      clearTimeout(timer)
      sync().catch(() => {}) // without internet: tried again later
    }
    const soon = () => {
      clearTimeout(timer)
      timer = window.setTimeout(now, 3000)
    }
    now()
    written.addEventListener('change', soon)
    addEventListener('online', now)
    addEventListener('focus', now)
    document.addEventListener('visibilitychange', now) // also when leaving, so the last words go out
    const often = setInterval(() => { if (!document.hidden) now() }, 300_000)
    return () => {
      clearTimeout(timer)
      clearInterval(often)
      written.removeEventListener('change', soon)
      removeEventListener('online', now)
      removeEventListener('focus', now)
      document.removeEventListener('visibilitychange', now)
    }
  }, [])
}

/** Takes this person's pages off the device and stops its reminder. */
export async function clearDevice() {
  if (await isOn()) await turnOff().catch(() => {})
  forgetPlace()
  await db.delete()
}

/** Signs out and takes the pages off this device, but only once the account has all of them. */
export async function leave() {
  await sync()
  if (await isWaiting()) throw new Error('Not everything is saved yet')
  await signOut(clearDevice)
}
