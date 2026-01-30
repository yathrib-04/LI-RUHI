import { db } from './db'

/** Address of the small backend in /reminder. Without it the app hides the reminder. */
const backend = (import.meta.env.VITE_REMINDER_URL as string | undefined)?.replace(/\/$/, '')

export const hasReminder = !!backend
export const canRemind = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const ON = 'reminder', SENT = 'reminderSent', TIME = 'reminderTime'

export const savedTime = async () => ((await db.meta.get(TIME))?.value as string | undefined) ?? '21:10'

async function call(method: string, path: string, body?: { endpoint: string; time?: string; zone?: string }): Promise<Response> {
  const response = await fetch(backend + path, {
    method,
    ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  if (!response.ok) throw new Error(`Reminder backend answered ${response.status}`)
  return response
}

function worker(): Promise<ServiceWorkerRegistration> {
  const late = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error('No service worker')), 10_000))
  return Promise.race([navigator.serviceWorker.ready, late])
}

/** This phone's push address, made again if the backend's key has changed. */
async function subscribe(): Promise<PushSubscription> {
  const text = await (await call('GET', '/key')).text()
  const key = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
  const { pushManager } = await worker()
  const old = await pushManager.getSubscription()
  if (old) {
    const oldKey = new Uint8Array(old.options.applicationServerKey ?? new ArrayBuffer(0))
    if (oldKey.length === key.length && oldKey.every((byte, i) => byte === key[i])) return old
    await old.unsubscribe()
  }
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
}

/** Tells the backend the time, and where in the world this phone is now. */
async function register(today: string, time: string) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  await call('POST', '/devices', { endpoint: (await subscribe()).endpoint, time, zone })
  await db.meta.bulkPut([{ key: ON, value: 'on' }, { key: SENT, value: today }, { key: TIME, value: time }])
}

export async function isOn(): Promise<boolean> {
  return canRemind() && Notification.permission === 'granted' && (await db.meta.get(ON))?.value === 'on'
}

/** Returns false if notifications were not allowed. */
export async function turnOn(today: string, time: string): Promise<boolean> {
  if ((await Notification.requestPermission()) !== 'granted') return false
  await register(today, time)
  return true
}

export async function changeTime(today: string, time: string) {
  if (await isOn()) await register(today, time)
  else await db.meta.put({ key: TIME, value: time })
}

export async function turnOff() {
  await db.meta.delete(ON)
  const subscription = await (await worker()).pushManager.getSubscription()
  if (!subscription) return
  // Ending it here is enough: the backend drops an address that has ended
  await subscription.unsubscribe()
  await call('DELETE', '/devices', { endpoint: subscription.endpoint }).catch(() => {})
}

export async function sendTest() {
  await call('POST', '/test', { endpoint: (await subscribe()).endpoint })
}

/** Once a day, makes sure the backend still has this phone's address and time zone. */
export async function keepOn(today: string) {
  if (!hasReminder || !(await isOn()) || (await db.meta.get(SENT))?.value === today) return
  await register(today, await savedTime())
}
