import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { BackupScreen } from './BackupScreen'
import { useAutoBackup } from './backup'
import { CARDS, isCard, isWritten, status } from './content'
import { longDate, useToday } from './dates'
import { allTodos, loadDay, saveDay, visit, type Change, type Day } from './db'
import { merge } from './merge'
import { Calendar, Totals, Week } from './past'
import { Picture, type CardId } from './Pictures'
import { hasReminder, keepOn } from './reminder'
import { ReminderScreen } from './ReminderScreen'
import { useRoute, type Route } from './route'
import { SCREENS } from './screens'
import { SettingsScreen } from './SettingsScreen'
import { useSettings } from './settings'
import { isReady, onArrived, useSync } from './sync'
import { LANGUAGES, TextContext, useText } from './text'

function useDay(date: string) {
  const [day, setDay] = useState<Day | null>(null)
  const [failed, setFailed] = useState(false)
  const [round, setRound] = useState(0)
  const shown = useRef<Day | null>(null) // the newest version on the screen
  const base = useRef<Day | null>(null) // the stored version it started from
  const saving = useRef(0)
  const last = useRef(Promise.resolve(true))
  const unsaved = useRef(false)
  const reload = useCallback(() => setRound((n) => n + 1), [])
  useEffect(() => onArrived(reload), [reload])
  useEffect(() => {
    let current = true
    loadDay(date).then((d) => {
      // While words are still being saved, what was read is already old. It is read again after.
      if (!current || saving.current) return
      // Words that could not be stored stay on the screen
      if (unsaved.current && shown.current?.date === date) return
      unsaved.current = false
      shown.current = base.current = d
      setDay(d)
    }, () => setFailed(true))
    return () => { current = false }
  }, [date, round])
  const change = useCallback((c: Change) => {
    if (shown.current?.date !== date) return
    const after = c(shown.current)
    shown.current = after
    setDay(after)
    saving.current++
    let before: Day | null = null
    last.current = saveDay(date, (stored) => {
      // Something from another device may have been stored that is not on the screen yet: it stays
      before = base.current
      base.current = after
      return merge(before, after, stored) as Day
    }).then(() => true, () => {
      if (before && base.current === after) base.current = before
      return false
    })
    last.current.then((kept) => {
      unsaved.current = !kept
      setFailed(!kept)
      if (!--saving.current) reload()
    })
  }, [date, reload])
  /** True once everything on the screen is stored on this device. Tries again if it was not. */
  const kept = useCallback(async () => {
    if (await last.current) return true
    change((d) => d)
    return last.current
  }, [change])
  return { day: day?.date === date ? day : null, change, kept, failed, reload }
}

/** The white box every opened screen sits in. */
function Paper({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const t = useText()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [])
  return (
    <main className="paper">
      <button className="button" onClick={close}>← {t.back}</button>
      <h2 ref={heading} tabIndex={-1}>{title}</h2>
      {children}
    </main>
  )
}

interface PageProps {
  route: Route; day: Day; today: string
  change: (c: Change) => void
  kept: () => Promise<boolean>
  open: (r: Route) => void
  turn: (r: Route) => void
  close: () => void
}

/** The cards of today, or of a past day. The lasting lists are only on today's. */
const cardsFor = (route: Route) => CARDS.filter((c) => !route.date || !c.list)

function Cards({ route, day, open }: Pick<PageProps, 'route' | 'day' | 'open'>) {
  const t = useText()
  const todos = useLiveQuery(allTodos) ?? []
  return (
    <main className="cards">
      {cardsFor(route).map((c) => (
        <button key={c.id} className={c.soft ? 'card soft' : 'card'}
          onClick={() => open({ screen: c.id, date: route.date })}>
          <Picture of={c.id} />
          <span className="name">{t.cards[c.id]}</span>
          <span>{status(c.id, day, todos, t)}</span>
        </button>
      ))}
    </main>
  )
}

function OpenCard({ id, route, day, today, change, kept, turn, close }: Omit<PageProps, 'open'> & { id: CardId }) {
  const t = useText()
  const cards = cardsFor(route)
  const at = cards.findIndex((c) => c.id === id)
  const nav = cards[at]?.nav
  const Screen = SCREENS[id]
  const step = (by: number) =>
    turn({ ...route, screen: cards[(at + by + cards.length) % cards.length].id })
  return (
    <Paper title={t.cards[id]} close={close}>
      <Screen day={day} isToday={day.date === today} change={change} kept={kept} />
      {nav && (
        <nav>
          <button className="button" onClick={() => step(-1)}>{t.previous}</button>
          <button className="button solid" onClick={close}>{t.allCards}</button>
          <button className="button" onClick={() => step(1)}>{t.next}</button>
        </nav>
      )}
    </Paper>
  )
}

export function App() {
  const settings = useSettings()
  const t = LANGUAGES[settings.language]
  const today = useToday()
  const { route, open, turn, close } = useRoute()
  const { screen } = route
  const onPage = screen === 'day' || isCard(screen)
  const date = (onPage && route.date) || today
  const { day, change, kept, failed, reload } = useDay(date)
  const folder = useAutoBackup(today)
  const ready = useLiveQuery(isReady)
  useSync()
  const [welcome, setWelcome] = useState(false)

  useEffect(() => {
    visit(today).then(setWelcome, () => {})
    keepOn(today).catch(() => {}) // offline: tried again next time
  }, [today])
  useEffect(() => {
    // Ask the phone not to clear our storage when it runs low on space
    navigator.storage?.persist?.().catch(() => {})
  }, [])

  const page = { route, today, change, kept, open, turn, close }
  const paper = (title: string, children: ReactNode) =>
    <Paper key={screen} title={title} close={close}>{children}</Paper>

  const content = () => {
    switch (screen) {
      case 'calendar': return paper(t.calendar, <Calendar {...page} />)
      case 'week': return paper(t.sevenDays, <Week {...page} />)
      case 'totals': return paper(t.totals, <Totals {...page} />)
      case 'reminder': return paper(t.reminder, <ReminderScreen today={today} />)
      case 'backup': return paper(t.backup, <BackupScreen today={today} folder={folder} onRestored={reload} />)
      case 'settings': return paper(t.settings, <SettingsScreen today={today} {...settings} />)
    }
    if (!day) return null
    if (isCard(screen)) return <OpenCard key={screen + date} id={screen} day={day} {...page} />
    if (screen === 'day') {
      return (
        <>
          <button className="button day-back" onClick={close}>← {t.back}</button>
          {!isWritten(day) && date !== today && <p className="quiet">{t.quietDay}</p>}
          <Cards route={route} day={day} open={open} />
        </>
      )
    }
    const links: [Route['screen'], string][] = [
      ['calendar', t.calendar], ['week', t.sevenDays], ['totals', t.totals],
      ...(hasReminder ? [['reminder', t.dailyReminder] as [Route['screen'], string]] : []),
      ['backup', folder === 'asks' ? t.saveBackup : t.backup], ['settings', t.settings],
    ]
    return (
      <>
        {ready === false && <p className="quiet" role="status">{navigator.onLine ? t.pagesComing : t.pagesLater}</p>}
        <Cards route={route} day={day} open={open} />
        <footer>
          {links.map(([to, name]) => (
            <button key={to} className={to === 'backup' && folder === 'asks' ? 'button asks' : 'button'}
              onClick={() => open({ screen: to })}>{name}</button>
          ))}
        </footer>
      </>
    )
  }

  return (
    <TextContext.Provider value={t}>
      <div className="page">
        <header>
          <div>
            <h1>Li Ruhi</h1>
            <p>{longDate(date, t, today)}</p>
            {welcome && screen === 'home' && <p className="welcome">{t.welcomeBack}</p>}
          </div>
          <span className="arabic" lang="ar" dir="rtl">لروحي</span>
        </header>
        {failed && <p role="alert">{t.notSaved}</p>}
        {content()}
      </div>
    </TextContext.Provider>
  )
}
