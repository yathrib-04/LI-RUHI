import '@fontsource/cinzel/latin-400.css'
import '@fontsource/architects-daughter/latin-400.css'
import '@fontsource/amiri/arabic-400.css'
import '@fontsource/abyssinica-sil/ethiopic-400.css'
import './style.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

