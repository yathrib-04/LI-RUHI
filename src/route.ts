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

