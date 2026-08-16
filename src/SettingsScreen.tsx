import { useLiveQuery } from 'dexie-react-hooks'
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
        <p className="hint left">{t.signOutHint}</p>
        <button className="button solid" onClick={() => signOut().catch(() => setFailed(true))}>{t.signOut}</button>
        {failed && <p className="ask" role="status">{t.noInternet}</p>}
      </section>
    </>
  )
}
