import { useEffect, useState } from 'react'
import type { Text } from './text'

/** A calendar day on this device, as YYYY-MM-DD. */
export function dayKey(d = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

export function parseKey(key: string) {
  const [year, month, day] = key.split('-').map(Number)
  return { year, month, day }
}

const local = (key: string) => {
  const { year, month, day } = parseKey(key)
  return new Date(year, month - 1, day)
}

/** 0 is Sunday. */
export const weekday = (key: string) => local(key).getDay()

export function addDays(key: string, days: number): string {
  const { year, month, day } = parseKey(key)
  return dayKey(new Date(year, month - 1, day + days))
}

/** The first day of the month that is `months` away. */
export function addMonths(key: string, months: number): string {
  const { year, month } = parseKey(key)
  return dayKey(new Date(year, month - 1 + months, 1))
}

export function longDate(key: string, t: Text, today: string): string {
  const { year, month, day } = parseKey(key)
  const otherYear = year === parseKey(today).year ? '' : ` ${year}`
  return `${t.weekdays[weekday(key)]} ${day} ${t.months[month - 1]}${otherYear}`
}

export function daysInMonth(key: string): number {
  const { year, month } = parseKey(key)
  return new Date(year, month, 0).getDate()
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)
}

/** Follows the clock: within a second, and at once when the app is opened again. */
function useClock<T>(read: () => T): T {
  const [now, setNow] = useState(read)
  useEffect(() => {
    const check = () => setNow(read)
    const timer = setInterval(check, 1000)
    document.addEventListener('visibilitychange', check)
    addEventListener('pageshow', check)
    addEventListener('focus', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      removeEventListener('pageshow', check)
      removeEventListener('focus', check)
    }
  }, [read])
  return now
}

const readToday = () => dayKey()
/** Today's key. Moves on by itself at midnight or when the app is reopened. */
export const useToday = () => useClock(readToday)

const readMinute = () => Math.floor(Date.now() / 60_000)
/** Whole minutes since 1970. */
export const useMinute = () => useClock(readMinute)
