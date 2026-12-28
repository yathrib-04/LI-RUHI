import type { Box } from '../box/worker'

export interface Env {
  DB: D1Database
  BOX: DurableObjectNamespace<Box>
  GOOGLE_CLIENT_ID: string
  GOOGLE_CLIENT_SECRET: string
  // Only set in tests, to stand in for Google
  GOOGLE_AUTH_URL?: string
  GOOGLE_TOKEN_URL?: string
}
export interface User { id: string; email: string }

const DAY = 86_400 // seconds
const STAY = 400 * DAY // the longest a browser keeps a cookie; renewed as the app is used
const SESSION = '__Host-session'
const now = () => Math.floor(Date.now() / 1000)

export const randomKey = () => toBase64url(crypto.getRandomValues(new Uint8Array(32)))

function toBase64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
}
async function fingerprint(key: string): Promise<string> {
  return toBase64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))))
}

/** A cookie that scripts cannot read and that only this site receives. */
export const cookie = (name: string, value: string, seconds: number) =>
  `${name}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Lax`

export function readCookie(request: Request, name: string): string | undefined {
  return request.headers.get('Cookie')?.split('; ').find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1)
}

/**
 * `confirmed` means that Google itself runs this email address, so the person really owns it.
 * If someone made an account with it and a password, it is theirs: they get it, and the
 * password and every device signed in with it stop working, in case it was not them.
 */
export async function findOrAddGoogleUser(env: Env, googleId: string, address: string, confirmed: boolean): Promise<User> {
  const email = address.toLowerCase()
  const known = await env.DB.prepare('SELECT id FROM users WHERE google_id = ?').bind(googleId).first('id')
  const theirs = !known && confirmed &&
    await env.DB.prepare('SELECT user_id FROM passwords WHERE email = ?').bind(email).first<string>('user_id')
  if (theirs) {
    await env.DB.batch([
      env.DB.prepare('DELETE FROM passwords WHERE user_id = ?').bind(theirs),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(theirs),
      env.DB.prepare('UPDATE users SET google_id = ? WHERE id = ?').bind(googleId, theirs),
    ])
    return { id: theirs, email }
  }
  const user = await env.DB.prepare(
    `INSERT INTO users (id, google_id, email, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (google_id) DO UPDATE SET email = excluded.email RETURNING id, email`,
  ).bind(crypto.randomUUID(), googleId, email, now()).first<User>()
  return user!
}

const passwordHash = (salt: string, key: string) => fingerprint(`${salt}.${key}`)

/** Returns null if there is already an account with this email, of either kind. */
export async function addWithPassword(env: Env, email: string, key: string): Promise<User | null> {
  if (await env.DB.prepare('SELECT 1 FROM users WHERE email = ? LIMIT 1').bind(email).first()) return null
  const user = { id: crypto.randomUUID(), email }, salt = randomKey()
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO users (id, email, created_at) VALUES (?, ?, ?)').bind(user.id, email, now()),
      env.DB.prepare('INSERT INTO passwords (email, user_id, salt, hash) VALUES (?, ?, ?, ?)')
        .bind(email, user.id, salt, await passwordHash(salt, key)),
    ])
  } catch (error) {
    if (String(error).includes('UNIQUE')) return null // made twice at the same moment
    throw error
  }
  return user
}

export async function checkPassword(env: Env, email: string, key: string): Promise<User | null> {
  const row = await env.DB.prepare('SELECT user_id, salt, hash FROM passwords WHERE email = ?').bind(email)
    .first<{ user_id: string; salt: string; hash: string }>()
  const bytes = (text: string) => new TextEncoder().encode(text)
  const hash = await passwordHash(row?.salt ?? '', key)
  const right = crypto.subtle.timingSafeEqual(bytes(hash), bytes(row?.hash ?? hash.replace(/./g, '-')))
  return row && right ? { id: row.user_id, email } : null
}

/** Counts a try. False once there were more than `most` within `seconds`. */
export async function allow(env: Env, what: string, most: number, seconds: number): Promise<boolean> {
  const count = await env.DB.prepare(
    `INSERT INTO tries (id, count, until) VALUES (?1, 1, ?2 + ?3) ON CONFLICT (id) DO UPDATE SET
     count = iif(until < ?2, 1, count + 1), until = iif(until < ?2, ?2 + ?3, until) RETURNING count`,
  ).bind(await fingerprint(what), now(), seconds).first<number>('count')
  return count! <= most
}
export const forgive = async (env: Env, what: string) =>
  void await env.DB.prepare('DELETE FROM tries WHERE id = ?').bind(await fingerprint(what)).run()

/** Signs this device in. Returns the cookie to send. */
export async function startSession(env: Env, user: User): Promise<string> {
  const key = randomKey()
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now()),
    env.DB.prepare('DELETE FROM ended WHERE until < ?').bind(now()),
    env.DB.prepare('DELETE FROM tries WHERE until < ?').bind(now()),
    env.DB.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)')
      .bind(await fingerprint(key), user.id, now() + STAY),
  ])
  return cookie(SESSION, key, STAY)
}

/** Who is asking. `renew` is a fresh cookie, about once a month. */
export async function currentUser(request: Request, env: Env): Promise<{ user: User; renew?: string } | null> {
  const key = readCookie(request, SESSION)
  if (!key) return null
  const id = await fingerprint(key)
  const row = await env.DB.prepare(
    `SELECT users.id, users.email, sessions.expires_at FROM sessions
     JOIN users ON users.id = sessions.user_id WHERE sessions.id = ? AND sessions.expires_at > ?`,
  ).bind(id, now()).first<User & { expires_at: number }>()
  if (!row) return null
  const user = { id: row.id, email: row.email }
  if (row.expires_at > now() + STAY - 30 * DAY) return { user }
  await env.DB.prepare('UPDATE sessions SET expires_at = ? WHERE id = ?').bind(now() + STAY, id).run()
  return { user, renew: cookie(SESSION, key, STAY) }
}

export async function endSession(request: Request, env: Env): Promise<string> {
  const key = readCookie(request, SESSION)
  if (key) await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(await fingerprint(key)).run()
  return cookie(SESSION, '', 0)
}

/** What is kept about someone besides their pages. */
export async function aboutUser(env: Env, user: User) {
  const row = await env.DB.prepare(
    `SELECT created_at, google_id IS NOT NULL AS google, (SELECT count(*) FROM sessions WHERE user_id = users.id) AS devices
     FROM users WHERE id = ?`,
  ).bind(user.id).first<{ created_at: number; google: number; devices: number }>()
  return { email: user.email, signsInWith: row!.google ? 'Google' : 'password', since: new Date(row!.created_at * 1000).toISOString(), devicesSignedIn: row!.devices }
}

/** Deletes someone and all their pages. If a step fails, asking again finishes it. */
export async function removeUser(env: Env, user: User): Promise<void> {
  await env.BOX.getByName(user.id).remove()
  await env.DB.batch([
    env.DB.prepare('INSERT INTO ended (id, user_id, until) SELECT id, user_id, expires_at FROM sessions WHERE user_id = ?'),
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ?'),
    env.DB.prepare('DELETE FROM passwords WHERE user_id = ?'),
    env.DB.prepare('DELETE FROM users WHERE id = ?'),
  ].map((step) => step.bind(user.id)))
}

/** The deleted account this device was signed in to, if any. */
export async function endedAccount(request: Request, env: Env): Promise<string | null> {
  const key = readCookie(request, SESSION)
  if (!key) return null
  return env.DB.prepare('SELECT user_id FROM ended WHERE id = ?').bind(await fingerprint(key)).first<string>('user_id')
}
