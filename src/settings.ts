import { useEffect, useState } from 'react'
import { LANGUAGES, type Language } from './text'

const read = (key: string) => {
  try { return localStorage.getItem(key) } catch { return null }
}
const write = (key: string, value: string) => {
  try { localStorage.setItem(key, value) } catch { /* it still applies until the app closes */ }
}

