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

/** Today's key. Moves on by itself at midnight or when the app is reopened. */
export function useToday(): string {
  const [today, setToday] = useState(() => dayKey())
  useEffect(() => {
    const check = () => setToday(dayKey())
    const timer = setInterval(check, 15_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])
  return today
}
