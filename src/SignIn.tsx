import { useEffect, useState } from 'react'
import { Picture } from './Pictures'
import { useSettings } from './settings'
import { LANGUAGES } from './text'

// Google refuses to open inside other apps, such as a link tapped in Telegram or Facebook
const insideAnotherApp = /; wv\)|FBAN|FBAV|Instagram|Telegram/.test(navigator.userAgent)

/** Google's own mark. Its rules: these colours, on white, never redrawn. */
const GoogleMark = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
)

export function SignIn() {
  const { language, setLanguage } = useSettings()
  const t = LANGUAGES[language]
  const [failed] = useState(() => new URLSearchParams(location.search).get('signin') === 'failed')
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    if (location.search) history.replaceState(null, '', '/')
    const look = () => setOnline(navigator.onLine)
    addEventListener('online', look)
    addEventListener('offline', look)
    return () => {
      removeEventListener('online', look)
      removeEventListener('offline', look)
    }
  }, [])

  return (
    <div className="page">
      <header>
        <h1>Li Ruhi</h1>
        <span className="arabic" lang="ar" dir="rtl">لروحي</span>
      </header>
      <main className="paper sign-in">
        <Picture of="prayer" />
        <h2>{t.signIn}</h2>
        <p>{t.signInWords}</p>
        {insideAnotherApp
          ? <p>{t.openInBrowser(location.host)}</p>
          : <a className="google" href="/api/auth/google"><GoogleMark />{t.withGoogle}</a>}
        <p role="status">{!online ? t.needInternet : failed ? t.signInFailed : ''}</p>
        <p className="hint">{t.signInHint}</p>
      </main>
      <footer className="one">
        <button className="button" lang={language === 'am' ? 'en' : 'am'}
          onClick={() => setLanguage(language === 'am' ? 'en' : 'am')}>{language === 'am' ? 'English' : 'አማርኛ'}</button>
        <a className="button" href="/privacy">{t.howKept}</a>
      </footer>
    </div>
  )
}
