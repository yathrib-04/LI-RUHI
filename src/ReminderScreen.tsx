import { useEffect, useRef, useState } from 'react'
import { canRemind, changeTime, isOn, savedTime, sendTest, turnOff, turnOn } from './reminder'
import { TickRow } from './parts'
import { useText } from './text'

// The same clock the time field uses on this phone, such as 7:45 PM or 19:45
const clock = (at: string) =>
  new Date(`2026-01-01T${at}`).toLocaleTimeString(navigator.language, { hour: 'numeric', minute: '2-digit' })

export function ReminderScreen({ today }: { today: string }) {
  const t = useText()
  const [on, setOn] = useState<boolean | null>(null)
  const [time, setTime] = useState('')
  const [note, setNote] = useState('')
  const busy = useRef(false)
  const saved = useRef('') // the time the backend has
  const wait = useRef(0)

  useEffect(() => {
    savedTime().then((at) => {
      saved.current = at
      setTime(at)
    }).catch(() => {}).then(isOn).then(setOn, () => setOn(false))
  }, [])

  if (!canRemind()) return <p className="ask">{t.noReminder}</p>
  if (on === null) return null

  const run = async (action: () => Promise<string>) => {
    if (busy.current) return
    busy.current = true
    setNote(t.pleaseWait)
    setNote(await action().catch(() => t.noInternet))
    setOn(await isOn())
    busy.current = false
  }
  const set = (want: boolean) => run(async () => {
    clearTimeout(wait.current)
    if (!want) {
      await turnOff()
      return ''
    }
    const at = time || saved.current
    if (!(await turnOn(today, at))) return t.blocked
    saved.current = at
    setTime(at)
    return t.timeSaved(clock(at))
  })
  const save = (at: string) => run(async () => {
    try {
      await changeTime(today, at)
    } catch (error) {
      setTime(saved.current) // show the time that still counts
      throw error
    }
    saved.current = at
    return on ? t.timeSaved(clock(at)) : ''
  })
  // Saves once they stop turning the clock, and after anything already under way
  const saveSoon = (at: string) => {
    wait.current = window.setTimeout(() => (busy.current ? saveSoon(at) : save(at)), 700)
  }
  const choose = (at: string) => {
    setTime(at)
    clearTimeout(wait.current)
    if (at && at !== saved.current) saveSoon(at)
  }
  const test = () => run(async () => {
    await sendTest()
    return t.testComing
  })

  return (
    <>
      <TickRow on={on} set={set}>{t.remindMe}</TickRow>
      <label className="ask">{t.reminderTime}
        <input className="line" type="time" required value={time} onChange={(e) => choose(e.target.value)}
          onBlur={() => { if (!time) setTime(saved.current) }} />
      </label>
      <p className="ask">“{t.reminderWords}”</p>
      <p className="hint left">{t.reminderHint}</p>
      {on && <button className="button solid" onClick={test}>{t.sendTest}</button>}
      <p className="ask" role="status">{note}</p>
    </>
  )
}
