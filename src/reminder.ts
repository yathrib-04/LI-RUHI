import { db } from './db'

/** Address of the small backend in /reminder. Without it the app hides the reminder. */
const backend = (import.meta.env.VITE_REMINDER_URL as string | undefined)?.replace(/\/$/, '')

