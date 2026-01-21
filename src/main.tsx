import '@fontsource/cinzel/latin-400.css'
import '@fontsource/architects-daughter/latin-400.css'
import '@fontsource/amiri/arabic-400.css'
import '@fontsource/abyssinica-sil/ethiopic-400.css'
import './style.css'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { account, checkAccount } from './account'
import { App } from './App'
import { SignIn } from './SignIn'


createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// An installed app can stay open for days. Look for a new version whenever it is
// opened again, and change over while it is out of sight. Every word is already saved.
const workers = navigator.serviceWorker
if (workers) {
  const updating = !!workers.controller
  let fresh = false
  workers.addEventListener('controllerchange', () => { fresh = updating })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && fresh) location.reload()
    if (!document.hidden) workers.getRegistration().then((r) => r?.update()).catch(() => {})
  })
}
