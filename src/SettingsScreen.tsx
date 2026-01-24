import { useState } from 'react'
import { account, signOut } from './account'
import { TickRow } from './screens'
import type { Settings } from './settings'
import { useText } from './text'

export function SettingsScreen({ dark, setDark, language, setLanguage }: Settings) {
  const t = useText()
  const [failed, setFailed] = useState(false)
  return (
    <>
      <TickRow on={dark} set={setDark}>{t.darkMode}</TickRow>
      <TickRow on={language === 'am'} set={(on) => setLanguage(on ? 'am' : 'en')}>አማርኛ</TickRow>
      <section>
        <h3>{t.account}</h3>
        <p>{account?.email}</p>
    </>
  )
}
