import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { account } from './account'
import { TickRow } from './screens'
import type { Settings } from './settings'
import { isReady, isWaiting, leave } from './sync'
import { useText } from './text'

export function SettingsScreen({ dark, setDark, language, setLanguage }: Settings) {
  const t = useText()
  const [note, setNote] = useState('')
  const saved = useLiveQuery(async () => (await isReady()) && !(await isWaiting()))
  return (
    <>
      <TickRow on={dark} set={setDark}>{t.darkMode}</TickRow>
      <TickRow on={language === 'am'} set={(on) => setLanguage(on ? 'am' : 'en')}>አማርኛ</TickRow>
      <section>
        <h3>{t.account}</h3>
        <p>{account?.email}</p>
        <p className="ask">{saved === undefined ? '' : saved ? t.allSaved : t.notAllSaved}</p>
        <p className="hint left">{t.signOutHint}</p>
        <button className="button solid" onClick={() => {
          setNote(t.oneMoment)
          leave().catch(() => setNote(t.noInternet))
        }}>{t.signOut}</button>
        <p className="ask" role="status">{note}</p>
      </section>
    </>
  )
}
