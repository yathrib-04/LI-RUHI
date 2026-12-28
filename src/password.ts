// Used by the app and by the server, so both write an email the same way.
export function cleanEmail(text: unknown): string | null {
  const email = typeof text === 'string' ? text.trim().normalize('NFC').toLowerCase() : ''
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null
}

export const SHORTEST = 8
const COMMON = /^(.)\1+$|^(0?123456789?0?|987654321?0?|password\d*|qwerty\w*|iloveyou\d*|abc\w?123\d*|bismillah\d*|alhamdulillah\d*|liruhi\d*)$/i

export const isEasy = (email: string, password: string) =>
  COMMON.test(password) || email.split('@')[0] === password.toLowerCase() || email === password.toLowerCase()

/**
 * Turns the password into the key that is sent. It is slow on purpose: whoever steals the
 * server's data has to repeat this for every guess. The free server could not afford this
 * work, and this way the password itself never leaves the device.
 */
export async function keyFrom(email: string, password: string): Promise<string> {
  const bytes = (text: string) => new TextEncoder().encode(text)
  const start = await crypto.subtle.importKey('raw', bytes(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes(`li-ruhi:${email}`), iterations: 600_000 }, start, 256)
  return btoa(String.fromCharCode(...new Uint8Array(bits))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}
