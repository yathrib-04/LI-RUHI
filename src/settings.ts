import { useEffect, useState } from 'react'
import { LANGUAGES, type Language } from './text'

const read = (key: string) => {
  try { return localStorage.getItem(key) } catch { return null }
}
const write = (key: string, value: string) => {
  try { localStorage.setItem(key, value) } catch { /* it still applies until the app closes */ }
}

export function useSettings() {
  const [dark, setDark] = useState(() => read('theme') === 'dark')
  const [language, setLanguage] = useState<Language>(() => (read('language') === 'am' ? 'am' : 'en'))

