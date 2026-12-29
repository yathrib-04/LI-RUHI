import { useCallback, useEffect, useRef, useState } from 'react'
import { merge } from './merge'
import { onArrived } from './sync'

/**
 * Shows something stored on this device, such as a day or a book, and stores every change
 * at once. `load` and `save` must stay the same functions.
 */
export function useStored<T extends object>(
  id: string,
  load: (id: string) => Promise<T | undefined>,
  save: (id: string, change: (stored: T) => T) => Promise<unknown>,
) {
  const [now, setNow] = useState<{ id: string; value: T } | null>(null)
  const [failed, setFailed] = useState(false)
  const [round, setRound] = useState(0)
  const shown = useRef<{ id: string; value: T } | null>(null) // the newest version on the screen
  const base = useRef<T | null>(null) // the stored version it started from
  const saving = useRef(0)
  const last = useRef(Promise.resolve(true))
  const unsaved = useRef(false)
  const reload = useCallback(() => setRound((n) => n + 1), [])
  useEffect(() => onArrived(reload), [reload])
  useEffect(() => {
    let current = true
    load(id).then((value) => {
      // While words are still being saved, what was read is already old. It is read again after.
      if (!current || saving.current) return
      // Words that could not be stored stay on the screen
      if (unsaved.current && shown.current?.id === id) return
      unsaved.current = false
      base.current = value ?? null
      shown.current = value ? { id, value } : null
      setNow(shown.current)
    }, () => setFailed(true))
    return () => { current = false }
  }, [id, load, round])
  const change = useCallback((c: (value: T) => T) => {
    if (shown.current?.id !== id) return
    const after = c(shown.current.value)
    shown.current = { id, value: after }
    setNow(shown.current)
    saving.current++
    let before: T | null = null
    last.current = save(id, (stored) => {
      // Something from another device may have been stored that is not on the screen yet: it stays
      before = base.current
      base.current = after
      return merge(before, after, stored) as T
    }).then(() => true, () => {
      if (before && base.current === after) base.current = before
      return false
    })
    last.current.then((kept) => {
      unsaved.current = !kept
      setFailed(!kept)
      if (!--saving.current) reload()
    })
  }, [id, save, reload])
  /** True once everything on the screen is stored on this device. Tries again if it was not. */
  const kept = useCallback(async () => {
    if (await last.current) return true
    change((value) => value)
    return last.current
  }, [change])
  return { value: now?.id === id ? now.value : null, change, kept, failed, reload }
}
