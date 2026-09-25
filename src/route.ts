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

