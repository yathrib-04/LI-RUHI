import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { AzkarCircle } from './AzkarCircle'
import { AZKAR, azkarTotal, HABITS, PRAYER_COLUMNS, PRAYERS, SADAQAH } from './content'
import { birrOf, db, monthDays, type Change, type Day, type Place } from './db'
import type { CardId } from './Pictures'
import { useText } from './text'

interface Props { day: Day; isToday: boolean; change: (c: Change) => void }

const digits = (s: string) => s.replace(/\D/g, '')
const amount = (s: string) => s.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')

