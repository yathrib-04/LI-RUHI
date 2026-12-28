import { cleanEmail, isEasy, keyFrom } from './password'

export interface Account { id: string; email: string }

const read = (key: string) => {
  try { return localStorage.getItem(key) } catch { return null }
}
function readAccount(): Account | null {
  try {
    const saved = JSON.parse(read('account') ?? 'null')
    return typeof saved?.id === 'string' ? saved : null
  } catch {
    return null
  }
}

/** Who is signed in on this device. Kept here so the app also opens without internet. */
export const account = readAccount()

/**
 * Each person has their own pages on a shared phone. The first to sign in keeps
 * what was written before there were accounts.
 */
export function databaseName(): string {
  const owner = read('owner')
  return !account || !owner || owner === account.id ? 'li-ruhi' : `li-ruhi-${account.id}`
}

function change(next: Account | null) {
  if (next) {
    localStorage.setItem('account', JSON.stringify(next))
    if (!read('owner')) localStorage.setItem('owner', next.id)
  } else {
    localStorage.removeItem('account')
  }
  if (next?.id === account?.id) return
  history.replaceState(null, '', '/')
  location.reload() // so everything opens with the right person's pages
}

/** Takes this person's pages off the device (sync.ts has it). */
type Clear = () => Promise<void>

/** Asks the server who is signed in. Without a clear answer, nothing changes. */
export async function checkAccount(clear: Clear): Promise<void> {
  const response = await fetch('/api/me')
  if (response.status === 401) change(null)
  else if (response.status === 410) {
    // The account was deleted, perhaps on another device
    if (account && (await response.json()).id === account.id) await clear()
    change(null)
  }
  else if (response.ok && response.headers.get('Content-Type')?.includes('json')) change(await response.json())
  else throw new Error(`Account check answered ${response.status}`)
}

export type Refusal = 'easy' | 'wrong' | 'taken' | 'wait'

/** Signs in with an email and password, or creates the account. Returns why not, if it did not work. */
export async function enter(address: string, password: string, create: boolean): Promise<Refusal | undefined> {
  const email = cleanEmail(address)
  if (!email) return 'wrong'
  if (create && isEasy(email, password)) return 'easy'
  const response = await fetch('/api/auth/email', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, key: await keyFrom(email, password), create }),
  })
  const refusal = ({ 401: 'wrong', 409: 'taken', 429: 'wait' } as const)[response.status]
  if (refusal) return refusal
  if (!response.ok) throw new Error(`Signing in answered ${response.status}`)
  change(await response.json())
}

export async function signOut(clear: Clear): Promise<void> {
  const response = await fetch('/api/auth/signout', { method: 'POST' })
  if (!response.ok) throw new Error(`Sign out answered ${response.status}`)
  await clear().catch(() => {})
  change(null)
}

/** Deletes the account and everything in it, everywhere. */
export async function deleteAccount(clear: Clear): Promise<void> {
  const response = await fetch('/api/account', {
    method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ account: account?.id }),
  })
  if (!response.ok) throw new Error(`Deleting answered ${response.status}`)
  await clear().catch(() => {}) // if this fails, the next start does it
  change(null)
}
