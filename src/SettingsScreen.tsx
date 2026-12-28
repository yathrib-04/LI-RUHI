import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { account, deleteAccount } from './account'
import { downloadData } from './backup'
import { TickRow } from './screens'
import type { Settings } from './settings'
import { clearDevice, isReady, isWaiting, leave } from './sync'
import { useText } from './text'

export function SettingsScreen({ today, dark, setDark, language, setLanguage }: Settings & { today: string }) {
  const t = useText()
  const [note, setNote] = useState<{ under: 'account' | 'data' | 'delete'; text: string } | null>(null)
  const [asking, setAsking] = useState(false)
  const saved = useLiveQuery(async () => (await isReady()) && !(await isWaiting()))
  const run = (under: 'account' | 'data' | 'delete', action: () => Promise<void>, done = '') => {
    setNote({ under, text: t.oneMoment })
    action().then(() => setNote({ under, text: done }), () => setNote({ under, text: t.noInternet }))
  }
  const says = (under: string) => <p className="ask" role="status">{note?.under === under && note.text}</p>
  return (
    <>
      <TickRow on={dark} set={setDark}>{t.darkMode}</TickRow>
      <TickRow on={language === 'am'} set={(on) => setLanguage(on ? 'am' : 'en')}>አማርኛ</TickRow>
      <section>
        <h3>{t.account}</h3>
        <p>{account?.email}</p>
        <p className="ask">{saved === undefined ? '' : saved ? t.allSaved : t.notAllSaved}</p>
        <p className="hint left">{t.signOutHint}</p>
        <button className="button solid" onClick={() => run('account', leave)}>{t.signOut}</button>
        {says('account')}
      </section>
      <section>
        <h3>{t.myData}</h3>
        <p className="hint left">{t.myDataHint}</p>
        <div className="kinds">
          <button className="button solid" onClick={() => run('data', () => downloadData(today), t.dataSaved)}>{t.downloadData}</button>
          <a className="button" href="/privacy">{t.privacy}</a>
        </div>
        {says('data')}
      </section>
      <section>
        <h3>{t.deleteAccount}</h3>
        {asking ? (
          <div className="found" role="alert">
            <p>{t.deleteAsk}</p>
            <div className="kinds">
              <button className="button solid" onClick={() => run('delete', () => deleteAccount(clearDevice))}>{t.deleteYes}</button>
              <button className="button" onClick={() => { setAsking(false); setNote(null) }}>{t.cancel}</button>
            </div>
          </div>
        ) : (
          <>
            <p className="hint left">{t.deleteHint}</p>
            <button className="button" onClick={() => setAsking(true)}>{t.deleteAccount}</button>
          </>
        )}
        {says('delete')}
      </section>
    </>
  )
}
