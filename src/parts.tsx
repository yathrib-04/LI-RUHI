import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { loadDay, type Change, type Day } from './db'
import { isWaitingFor, saveNow } from './sync'
import { useText } from './text'

// Pieces that several screens are made of

/** What every card gets. */
export interface Props { day: Day; isToday: boolean; change: (c: Change) => void; kept: () => Promise<boolean> }

export const digits = (s: string) => s.replace(/\D/g, '')
/** Keeps everything but digits out of a number box, also "e", "-" and "." which it would take. */
export const onlyDigits = (e: KeyboardEvent) => {
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !/\d/.test(e.key)) e.preventDefault()
}

export function Tick({ on, label, set }: { on: boolean; label: string; set: (on: boolean) => void }) {
  return (
    <button className="tick" role="checkbox" aria-checked={on} aria-label={label} onClick={() => set(!on)}>
      <span className="ring">
        <svg viewBox="0 0 26 26" aria-hidden="true"><path d="M7 13.5 11.3 17.5 19 9.5" /></svg>
      </span>
    </button>
  )
}

export function TickRow({ on, set, children }: { on: boolean; set: (on: boolean) => void; children: string }) {
  return (
    <div className="row" onClick={() => set(!on)}>
      <span onClick={(e) => e.stopPropagation()}><Tick on={on} label={children} set={set} /></span>
      <span>{children}</span>
    </div>
  )
}

/**
 * Words are saved while they are written. This button brings them to the account at once
 * and says so.
 */
export function Save({ name, words, kept, read, children }: {
  name: string // what the account calls it, such as "day:2026-12-29"
  words: unknown // what is written here now, so it knows when there is more to save
  kept: () => Promise<boolean>
  read: () => Promise<unknown> // the same words, as this device has stored them
  children?: ReactNode // other buttons beside it
}) {
  const t = useText()
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState('') // the words as they were then
  const [failed, setFailed] = useState(false)
  const waiting = useLiveQuery(() => isWaitingFor(name), [name])
  const done = saved === JSON.stringify(words)

  const save = async () => {
    if (busy) return
    setBusy(true)
    const stored = await kept()
    if (stored) {
      // With slow internet, do not keep anyone waiting: it goes on by itself
      await Promise.race([saveNow(name).catch(() => {}), new Promise((r) => setTimeout(r, 6000))])
      setSaved(JSON.stringify(await read())) // with what another device wrote, if anything
    }
    setFailed(!stored)
    setBusy(false)
  }
  return (
    <div className="save">
      <div className="kinds">
        <button className={done && !busy ? 'button done' : 'button solid'} onClick={save}>
          {busy ? t.pleaseWait : done ? t.saved : t.save}
          {done && !busy && <svg viewBox="0 0 26 26" aria-hidden="true"><path d="M7 13.5 11.3 17.5 19 9.5" /></svg>}
        </button>
        {children}
      </div>
      <span role="status">{busy ? '' : failed ? t.notSaved : done && waiting ? t.savedHere : ''}</span>
    </div>
  )
}

/** The Save button of a day's page. `words` picks what this card writes. */
export function SaveDay({ day, kept, words }: Pick<Props, 'day' | 'kept'> & { words: (day: Day) => unknown }) {
  return <Save name={`day:${day.date}`} words={words(day)} kept={kept} read={async () => words(await loadDay(day.date))} />
}

export function AddLine({ placeholder, add }: { placeholder: string; add: (text: string) => Promise<unknown> }) {
  const t = useText()
  const [text, setText] = useState('')
  return (
    <form className="add" onSubmit={async (e) => {
      e.preventDefault()
      const value = text.trim()
      if (!value) return
      setText('')
      try {
        await add(value)
      } catch (error) {
        setText(value)
        throw error
      }
    }}>
      <input className="line" placeholder={placeholder} aria-label={placeholder} autoComplete="off"
        value={text} onChange={(e) => setText(e.target.value)} />
      <button className="button">{t.add}</button>
    </form>
  )
}

export function Remove({ what, onClick }: { what: string; onClick: () => void }) {
  const t = useText()
  return <button className="remove" aria-label={t.remove(what)} onClick={onClick}>×</button>
}
