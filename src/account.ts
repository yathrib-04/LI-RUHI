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

/** Asks the server who is signed in. Without a clear answer, nothing changes. */
export async function checkAccount(): Promise<void> {
  const response = await fetch('/api/me')
  if (response.status === 401) change(null)
  else if (response.ok && response.headers.get('Content-Type')?.includes('json')) change(await response.json())
  else throw new Error(`Account check answered ${response.status}`)
}

/** `clear` takes this person's pages off the device, once the server has let go of it. */
export async function signOut(clear: () => Promise<void>): Promise<void> {
  const response = await fetch('/api/auth/signout', { method: 'POST' })
  if (!response.ok) throw new Error(`Sign out answered ${response.status}`)
  await clear().catch(() => {})
  change(null)
}
