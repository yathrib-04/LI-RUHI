import '@fontsource/cinzel/latin-400.css'
import '@fontsource/architects-daughter/latin-400.css'
import '@fontsource/amiri/arabic-400.css'
import '@fontsource/abyssinica-sil/ethiopic-400.css'
import './style.css'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { account, checkAccount } from './account'
import { App } from './App'
import { Privacy } from './Privacy'
import { SignIn } from './SignIn'
import { clearDevice } from './sync'

/** The planner for someone signed in, otherwise the sign-in page. */
function Start() {
  // Coming back from Google, wait for the answer instead of showing the sign-in page again
  const [asked, setAsked] = useState(location.search !== '?signin=done')
  useEffect(() => {
    checkAccount(clearDevice).catch(() => {}).finally(() => setAsked(true)) // without internet, stay as we are
  }, [])
  if (account) return <App />
  return asked ? <SignIn /> : null
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {location.pathname === '/privacy' ? <Privacy /> : <Start />}
  </StrictMode>,
)

// An installed app can stay open for days. Look for a new version whenever it is
// opened again, and change over at once if nobody has touched the page yet, otherwise
// while it is out of sight, so that nothing jumps under someone's fingers.
const workers = navigator.serviceWorker
if (workers) {
  const updating = !!workers.controller
  let fresh = false
  let touched = false
  for (const touch of ['pointerdown', 'keydown', 'input']) addEventListener(touch, () => { touched = true }, { capture: true, once: true })
  workers.addEventListener('controllerchange', () => {
    fresh = updating
    if (fresh && (!touched || document.hidden)) location.reload()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && fresh) location.reload()
    if (!document.hidden) workers.getRegistration().then((r) => r?.update()).catch(() => {})
  })
}
