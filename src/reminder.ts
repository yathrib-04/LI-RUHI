import { db } from './db'

/** Address of the small backend in /reminder. Without it the app hides the reminder. */
const backend = (import.meta.env.VITE_REMINDER_URL as string | undefined)?.replace(/\/$/, '')

export const hasReminder = !!backend
export const canRemind = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const ON = 'reminder', SENT = 'reminderSent'

async function call(method: string, path: string, endpoint?: string): Promise<Response> {
  const response = await fetch(backend + path, {
    method,
    ...(endpoint && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint }) }),
  })
  if (!response.ok) throw new Error(`Reminder backend answered ${response.status}`)
  return response
}

function worker(): Promise<ServiceWorkerRegistration> {
  const late = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('No service worker')), 10_000))
  return Promise.race([navigator.serviceWorker.ready, late])
}

