import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import {
  allowFolder, canUseFolder, chooseFolder, makeBackup, Newer, NotOurs, readBackup, restore,
  type Backup, type FolderState,
} from './backup'
import { dayKey, longDate } from './dates'
import { db } from './db'
import { useText } from './text'

export function BackupScreen({ today, folder, onRestored }: {
  today: string; folder: FolderState; onRestored: () => void
}) {
  const t = useText()
  const [found, setFound] = useState<Backup | null>(null)
  const [note, setNote] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const answer = useRef<HTMLDivElement>(null)
  const copies = useLiveQuery(() => db.copies.orderBy('at').reverse().primaryKeys()) ?? []
  const saved = useLiveQuery(() => db.meta.get('folderSaved'))?.value as string | undefined

  const when = (iso: string) => {
    const at = new Date(iso)
    return `${longDate(dayKey(at), t, today)}, ${at.toTimeString().slice(0, 5)}`
  }
  const run = (action: () => Promise<void>) => {
    setNote('')
    action().catch((e) => {
      if (e instanceof DOMException && e.name === 'AbortError') return // the picker was closed
      setNote(e instanceof NotOurs ? t.notOurs : e instanceof Newer ? t.newer : t.failed)
    })
  }
  const look = (json: string) => {
    setFound(readBackup(json))
    requestAnimationFrame(() => answer.current?.scrollIntoView({ block: 'nearest' }))
  }
  const download = () => run(async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await makeBackup())], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `li-ruhi-${today}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  })

  return (
    <>
      <h3>{t.myFile}</h3>
      <p className="hint left">{t.fileHint}</p>
      <div className="kinds">
        <button className="button solid" onClick={download}>{t.export}</button>
        <button className="button" onClick={() => input.current?.click()}>{t.import}</button>
      </div>
      <input ref={input} type="file" hidden aria-label={t.import} onChange={(e) => {
        const file = e.target.files?.[0]
        e.target.value = '' // so the same file can be chosen again
        setFound(null)
        if (file) run(async () => look(await file.text()))
      }} />
      <div ref={answer} role="status">
        {found && (
          <div className="found">
            <p>{t.found(found.days.length, found.todos.length, found.duas.length)}</p>
            <p className="hint left">{t.mergeHint}</p>
            <div className="kinds">
              <button className="button solid" onClick={() => run(async () => {
                await restore(found)
                setFound(null)
                setNote(t.broughtIn)
                onRestored()
              })}>{t.bringIn}</button>
              <button className="button" onClick={() => setFound(null)}>{t.cancel}</button>
            </div>
          </div>
        )}
        {note && <p className="ask">{note}</p>}
      </div>

      {canUseFolder() && (
        <section>
          <h3>{t.folder}</h3>
          <p className="hint left">{folder === 'asks' ? t.folderAsks : t.folderHint}</p>
          {folder !== 'none' && saved && <p className="hint left">{t.folderSaved(when(saved))}</p>}
          <div className="kinds">
            {folder === 'asks' && (
              <button className="button solid" onClick={() => run(async () => void (await allowFolder()))}>
                {t.allowSaving}
              </button>
            )}
            <button className={folder === 'none' ? 'button solid' : 'button'} onClick={() => run(chooseFolder)}>
              {folder === 'none' ? t.chooseFolder : t.otherFolder}
            </button>
          </div>
        </section>
      )}

      <section>
        <h3>{t.copies}</h3>
        <p className="hint left">{t.copiesHint}</p>
        {copies.length === 0 && <p>{t.noCopies}</p>}
        {copies.map((at) => (
          <div className="item" key={at}>
            <div className="row">{when(at)}</div>
            <button className="button" aria-label={`${t.open}: ${when(at)}`} onClick={() => run(async () => {
              const copy = await db.copies.get(at)
              if (copy) look(copy.data)
            })}>{t.open}</button>
          </div>
        ))}
      </section>
    </>
  )
}
