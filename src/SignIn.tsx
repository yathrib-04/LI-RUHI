import { useEffect, useState, type FormEvent } from 'react'
import { enter } from './account'
import { cleanEmail, SHORTEST } from './password'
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

const Eye = ({ crossed }: { crossed: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 12Q6.5 5 12 5T22 12Q17.5 19 12 19T2 12Z" />
    <circle cx="12" cy="12" r="3.2" />
    {crossed && <path d="M4 20 20 4" />}
  </svg>
)

export function SignIn() {
  const { language, setLanguage } = useSettings()
  const t = LANGUAGES[language]
  const [note, setNote] = useState(() => (new URLSearchParams(location.search).get('signin') === 'failed' ? t.signInFailed : ''))
  const [online, setOnline] = useState(navigator.onLine)
  const [create, setCreate] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  // The password is the second step, with its own place in the history: the phone's back button returns to the email
  const [second, setSecond] = useState(false)

  useEffect(() => {
    history.replaceState(null, '', '/')
    const look = () => setOnline(navigator.onLine)
    const step = () => {
      setSecond(history.state === 'password')
      setPassword('')
      setNote('')
    }
    addEventListener('online', look)
    addEventListener('offline', look)
    addEventListener('popstate', step)
    return () => {
      removeEventListener('online', look)
      removeEventListener('offline', look)
      removeEventListener('popstate', step)
    }
  }, [])

  const next = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!second) {
      if (!cleanEmail(email)) return setNote(t.checkEmail)
      history.pushState('password', '')
      setNote('')
      setShown(false)
      return setSecond(true)
    }
    setBusy(true)
    setNote(t.pleaseWait)
    const refusal = await enter(email, password, create).catch(() => 'offline' as const)
    if (refusal) setNote(t.refusals[refusal]) // otherwise the planner opens
    setBusy(false)
  }
  const swap = () => {
    setCreate(!create)
    setNote('')
  }

  return (
    <div className="page">
      <header>
        <h1>Li Ruhi</h1>
        <span className="arabic" lang="ar" dir="rtl">لروحي</span>
      </header>
      <main className="paper sign-in">
        <Picture of="prayer" />
        <h2>{create ? t.createAccount : t.signIn}</h2>
        <p>{t.signInWords}</p>
        <form onSubmit={next}>
          {!second && (
            <>
              {insideAnotherApp
                ? <p>{t.openInBrowser(location.host)}</p>
                : <a className="google" href="/api/auth/google"><GoogleMark />{t.withGoogle}</a>}
              <p className="or"><span>{t.or}</span></p>
            </>
          )}
          <label>{t.emailAddress}
            <input type="email" name="email" autoComplete="username" required readOnly={second} maxLength={254}
              placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {second && (
            <>
              <div className="secret">
                <label htmlFor="password">{create ? t.choosePassword : t.password}</label>
                <input id="password" type={shown ? 'text' : 'password'} name="password" required autoFocus maxLength={200}
                  autoComplete={create ? 'new-password' : 'current-password'} minLength={create ? SHORTEST : undefined}
                  autoCapitalize="none" spellCheck={false}
                  value={password} onChange={(e) => setPassword(e.target.value)} />
                {/* Pressing it leaves the typing place, and the phone's keyboard, as they are */}
                <button type="button" className="eye" aria-label={shown ? t.hidePassword : t.showPassword}
                  title={shown ? t.hidePassword : t.showPassword}
                  onMouseDown={(e) => e.preventDefault()} onClick={() => setShown(!shown)}><Eye crossed={shown} /></button>
              </div>
              {create && <p className="hint left">{t.passwordHint(SHORTEST)}</p>}
            </>
          )}
          <button className="wide" disabled={busy}>{!second ? t.withEmail : create ? t.createAccount : t.signIn}</button>
        </form>
        <p role="status">{note || (online ? '' : t.needInternet)}</p>
        {second ? (
          <>
            {!create && (
              <p><button className="link" onClick={() => setNote(t.forgotHelp)}>{t.forgot}</button></p>
            )}
            <p><button className="link" onClick={() => history.back()}>{t.otherEmail}</button></p>
          </>
        ) : (
          <p>{create ? t.haveAccount : t.noAccount} <button className="link" onClick={swap}>{create ? t.signIn : t.createOne}</button></p>
        )}
      </main>
      <footer className="one">
        <button className="button" lang={language === 'am' ? 'en' : 'am'}
          onClick={() => setLanguage(language === 'am' ? 'en' : 'am')}>{language === 'am' ? 'English' : 'አማርኛ'}</button>
        <a className="button" href="/privacy">{t.howKept}</a>
      </footer>
    </div>
  )
}
