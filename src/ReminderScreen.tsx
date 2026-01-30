import { useEffect, useRef, useState } from 'react'
import { canRemind, changeTime, isOn, savedTime, sendTest, turnOff, turnOn } from './reminder'
import { TickRow } from './screens'
import { useText } from './text'

export function ReminderScreen({ today }: { today: string }) {
  const t = useText()
  const [on, setOn] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  useEffect(() => {
    isOn().then(setOn, () => setOn(false))
  }, [])

  if (!canRemind()) return <p className="ask">{t.noReminder}</p>
  if (on === null) return null

  const run = async (action: () => Promise<string>) => {
    if (busy) return
    setBusy(true)
    setNote(t.oneMoment)
    setNote(await action().catch(() => t.noInternet))
    setOn(await isOn())
    setBusy(false)
  }
  const set = (want: boolean) => run(async () => {
    if (!want) {
      await turnOff()
      return ''
    }
    return (await turnOn(today)) ? '' : t.blocked
  })
  const test = () => run(async () => {
    await sendTest()
    return t.testComing
  })

  return (
    <>
      <TickRow on={on} set={set}>{t.remindMe}</TickRow>
      <p className="ask">“{t.reminderWords}”</p>
      <p className="hint left">{t.reminderHint}</p>
      {on && <button className="button solid" onClick={test}>{t.sendTest}</button>}
      <p className="ask" role="status">{note}</p>
    </>
  )
}
