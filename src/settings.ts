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

  useEffect(() => {
    write('theme', dark ? 'dark' : 'light')
    document.documentElement.dataset.theme = dark ? 'dark' : 'light' // index.html does this at start
    const page = getComputedStyle(document.documentElement).getPropertyValue('--page').trim()
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', page)
  }, [dark])

  useEffect(() => {
    write('language', language)
    document.documentElement.lang = language
    // public/push.js reads the reminder's words from here while the app is closed
    globalThis.caches?.open('li-ruhi-words')
      .then((words) => words.put('/reminder-words', new Response(LANGUAGES[language].reminderWords)))
      .catch(() => {})
  }, [language])

  return { dark, setDark, language, setLanguage }
}
export type Settings = ReturnType<typeof useSettings>
