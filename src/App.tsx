import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BackupScreen } from './BackupScreen'
import { useAutoBackup } from './backup'
import { CARDS, isCard, isWritten, status } from './content'
import { longDate, useToday } from './dates'
import { allAzkar, allBooks, allTodos, loadDay, saveDay, visit, type Change, type Day } from './db'
import { Calendar, Totals, Week } from './past'
import { Picture, type CardId } from './Pictures'
import { hasReminder, keepOn } from './reminder'
import { ReminderScreen } from './ReminderScreen'
import { useRoute, type Route } from './route'
import { SCREENS } from './screens'
import { SettingsScreen } from './SettingsScreen'
import { useSettings } from './settings'
import { useStored } from './stored'
import { isReady, useSync } from './sync'
import { LANGUAGES, TextContext, useText } from './text'

/** The white box every opened screen sits in. The bookshelf has no box. */
function Paper({ title, close, shelf, children }: { title: string; close: () => void; shelf?: boolean; children: ReactNode }) {
  const t = useText()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [])
  return (
    <main className={shelf ? 'paper bookshelf' : 'paper'}>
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
  const azkar = useLiveQuery(allAzkar)
  const todos = useLiveQuery(allTodos) ?? []
  const books = useLiveQuery(allBooks) ?? []
  return (
    <main className="cards">
      {cardsFor(route).map((c) => (
        <button key={c.id} className={c.soft ? 'card soft' : 'card'}
          onClick={() => open({ screen: c.id, date: route.date })}>
          <Picture of={c.id} />
          <span className="name">{t.cards[c.id]}</span>
          <span>{status(c.id, day, azkar, todos, route.date ? null : books, t)}</span>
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
  const isToday = day.date === today
  const shelf = id === 'book' && isToday // a past day has only its own page number
  const step = (by: number) =>
    turn({ ...route, screen: cards[(at + by + cards.length) % cards.length].id })
  return (
    <Paper title={shelf ? t.myBookshelf : t.cards[id]} close={close} shelf={shelf}>
      <Screen day={day} isToday={isToday} change={change} kept={kept} />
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
  const { value: day, change, kept, failed, reload } = useStored(date, loadDay, saveDay)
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
