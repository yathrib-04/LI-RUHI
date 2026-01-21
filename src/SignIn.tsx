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
