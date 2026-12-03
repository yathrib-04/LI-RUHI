import { useEffect, useState } from 'react'
import { canRemind, isOn, sendTest, turnOff, turnOn } from './reminder'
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

