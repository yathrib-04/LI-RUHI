import { useEffect, useRef, useState } from 'react'
import type { CardId } from './Pictures'

export interface Route {
  screen: 'home' | CardId | 'day' | 'calendar' | 'week' | 'totals' | 'reminder' | 'backup' | 'settings'
  /** The day shown. Without one, the screen follows today. */
  date?: string
  year?: boolean // Totals: the whole year
}

const HOME: Route = { screen: 'home' }
const current = (): Route => (history.state?.route as Route | undefined) ?? HOME

/** Every opened screen is an entry in the browser history, so the phone's back button closes it. */
export function useRoute() {
  const [route, setRoute] = useState(current)
  const closing = useRef(false)
  useEffect(() => {
    const onPop = () => {
      closing.current = false
      setRoute(current())
    }
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [])

  const go = (how: 'pushState' | 'replaceState') => (next: Route) => {
    if (closing.current) return
    history[how]({ route: next }, '')
    setRoute(next)
  }
  const close = () => {
    if (closing.current) return // a double tap must not go back twice
    closing.current = true
    setTimeout(() => { closing.current = false }, 1000)
    history.back()
  }
  /** `open` goes one step deeper; `turn` changes the page in place. */
  return { route, open: go('pushState'), turn: go('replaceState'), close }
}
