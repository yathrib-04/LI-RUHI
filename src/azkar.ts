import type { Day, Listed } from './db'
import { same } from './merge'
import type { Text } from './text'

// Everyone's own list of azkar, and what it was on any day

/** It is never deleted, only marked, because old days still need its name and its goals. */
export interface Dhikr extends Omit<Listed, 'id'> {
  id?: number // `text` is its name. Empty: one of the first eight, named in the app's language
  goals: Record<string, number> // how many each day, from that day on. '' is from the beginning
  removed: string // the day it was taken off the list, or ''
}

/** The list everyone starts with. One of these is stored only once it was changed. */
export const FIRST_AZKAR: Dhikr[] = Object.entries({
  subhanallah: 100, alhamdulillah: 100, allahuakbar: 100, lailaha: 100,
  astaghfirullah: 200, salawat: 200, bihamdihi: 100, lahawla: 100,
}).map(([uid, goal], at) => ({ uid, at, text: '', goals: { '': goal }, removed: '' }))

export const MOST_AZKAR = 12
export const TAP = 100 // what one tap adds at most

const givenName = (uid: string, t: Text) => t.azkar[uid as keyof Text['azkar']] ?? ''
export const nameOf = ({ uid, text }: Dhikr, t: Text) => text || givenName(uid, t)

const added = ({ goals }: Dhikr) => Object.keys(goals).sort()[0] ?? ''
/** The goal on this date, by the list alone. */
export function goalOn({ goals }: Dhikr, date: string): number {
  const last = Object.keys(goals).filter((from) => from <= date).sort().pop()
  return last === undefined ? 0 : goals[last]
}
/** The goal on this day. A day keeps the goals its counts were made with. */
export const goalFor = (z: Dhikr, day: Day) => z.goals[day.date] ?? day.goals?.[z.uid] ?? goalOn(z, day.date)

/** The list as it was on this date. */
export const listOn = (all: Dhikr[], date: string) =>
  all.filter((z) => added(z) <= date && (!z.removed || date < z.removed))
/** The rings of a month: its list at the end. What was removed is gone from that whole month on. */
export const ringsOf = (all: Dhikr[], date: string) => {
  const month = date.slice(0, 7)
  return all.filter((z) => added(z).slice(0, 7) <= month && (!z.removed || month < z.removed.slice(0, 7)))
}
/** How far a day's own list is. */
export function progress(all: Dhikr[], day: Day) {
  const list = listOn(all, day.date)
  return {
    said: list.reduce((n, z) => n + (day.azkar[z.uid] ?? 0), 0),
    goal: list.reduce((n, z) => n + goalFor(z, day), 0),
  }
}

// ---- Changing the list

/** What was changed in the form and is not saved yet. Numbers are as they were typed. */
export interface Edits {
  changed: Record<string, { text?: string; goal?: string; removed?: boolean }>
  added: { uid: string; text: string; goal: string }[]
}
export const NO_EDITS: Edits = { changed: {}, added: [] }

/** A whole number above 0, or 0 if it is not one. */
export const whole = (typed: string) => (/^\d{1,6}$/.test(typed) ? Number(typed) : 0)

/** The new ones that are not in the list yet. Right after Save they are in both for a moment. */
export const stillNew = (all: Dhikr[], { added }: Edits) => added.filter((x) => !all.some((z) => z.uid === x.uid))

/** The list with these edits. The circle shows it while it is edited, and Save stores it. */
export function edited(all: Dhikr[], edits: Edits, today: string, t: Text): Dhikr[] {
  const old = all.map((z) => {
    const { text, goal, removed } = edits.changed[z.uid] ?? {}
    const name = text === undefined || text.trim() === nameOf(z, t) ? z.text : text.trim()
    const number = goal === undefined ? goalOn(z, today) : whole(goal)
    const next = {
      ...z,
      text: name === givenName(z.uid, t) ? '' : name,
      goals: number === goalOn(z, today) ? z.goals : { ...z.goals, [today]: number },
      removed: z.removed || (removed ? today : ''),
    }
    return same(next, z) ? z : next
  })
  const now = Date.now()
  return [...old, ...stillNew(all, edits).map(({ uid, text, goal }, i) =>
    ({ uid, at: now + i, text: text.trim(), goals: { [today]: whole(goal) }, removed: '' }))]
}
