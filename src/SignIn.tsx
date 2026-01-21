import { useEffect, useState } from 'react'
import { Picture } from './Pictures'
import { useSettings } from './settings'
import { LANGUAGES } from './text'

// Google refuses to open inside other apps, such as a link tapped in Telegram or Facebook
const insideAnotherApp = /; wv\)|FBAN|FBAV|Instagram|Telegram/.test(navigator.userAgent)

