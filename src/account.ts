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

