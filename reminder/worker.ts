import { isTime, isZone, nextTime } from './times'

/**
 * Sends the daily reminders, each at the time its person chose. It knows the push
 * address and the time, never anything written in the app. The push itself is empty:
 * the words are added on the phone, in public/push.js.
 */
interface Env {
  DB: D1Database
  VAPID_KEY: string // "<public>.<private>", made by setup.mjs
}
interface Device { endpoint: string; origin: string }
interface Reminder extends Device { id: string; time: string; zone: string; next_at: number }

const MINUTE = 60_000
const TOO_LATE = 3 * 60 * MINUTE // after this, a reminder is no use
const TEST_DELAY = 10_000 // time to close the app first
// Each run may make 50 calls on Cloudflare's free plan: this many, tried twice. Whoever is
// left is sent the next minute. On the paid plan this can be 500.
const EACH_RUN = 25

// Only real push services, so this cannot be used to call other sites
const PUSH_HOSTS = /(^|\.)(googleapis\.com|google\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE',
  'Access-Control-Allow-Headers': 'Content-Type',
}
const reply = (status: number, body: string | null = null) => new Response(body, { status, headers: cors })
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

const toBase64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
const fromBase64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const utf8 = (s: string) => new TextEncoder().encode(s)

const proofs = new Map<string, { value: Promise<string>; until: number }>()

/** One proof serves everyone on the same push service, so it is made once an hour. */
function authorization(env: Env, { endpoint, origin }: Device): Promise<string> {
  const service = new URL(endpoint).origin, name = `${service} ${origin}`
  let proof = proofs.get(name)
  if (!proof || proof.until < Date.now()) {
    proof = { value: prove(env, service, origin), until: Date.now() + 60 * MINUTE }
    proofs.set(name, proof)
  }
  return proof.value
}

/** Proves to the push service that the reminder comes from us (RFC 8292). */
async function prove(env: Env, service: string, origin: string): Promise<string> {
  const [publicKey, d] = env.VAPID_KEY.split('.')
  const point = fromBase64url(publicKey) // 0x04, x, y
  const key = await crypto.subtle.importKey(
    'jwk',
    { kty: 'EC', crv: 'P-256', x: toBase64url(point.slice(1, 33)), y: toBase64url(point.slice(33)), d },
    { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'],
  )
  const part = (value: object) => toBase64url(utf8(JSON.stringify(value)))
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({
    aud: service,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: origin, // the app's own address
  })}`
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8(unsigned))
  return `vapid t=${unsigned}.${toBase64url(new Uint8Array(signature))}, k=${publicKey}`
}

/** Sends one push, trying again if the push service is busy. */
async function push(env: Env, device: Device): Promise<'sent' | 'gone' | 'failed'> {
  for (let attempt = 1; ; attempt++) {
    let status = 0
    try {
      const response = await fetch(device.endpoint, {
        method: 'POST',
        headers: {
          Authorization: await authorization(env, device),
          TTL: String(TOO_LATE / 1000),
          Urgency: 'high', // reaches a sleeping phone at once
        },
      })
      status = response.status
      if (response.ok) return 'sent'
      if (status === 404 || status === 410) return 'gone'
      console.error('push refused', status, await response.text())
    } catch (error) {
      console.error('push not reached', String(error))
    }
    const worthRetrying = status === 0 || status === 429 || status >= 500
    if (!worthRetrying || attempt === 2) return 'failed'
    await sleep(5_000)
  }
}

async function idOf(endpoint: string): Promise<string> {
  return toBase64url(new Uint8Array(await crypto.subtle.digest('SHA-256', utf8(endpoint))))
}

async function readReminder(request: Request): Promise<Reminder | null> {
  try {
    // Versions of the app from before the time could be chosen send only the address
    const { endpoint, time = '21:10', zone = 'Africa/Addis_Ababa' } =
      await request.json<{ endpoint: string; time?: unknown; zone?: unknown }>()
    const url = new URL(endpoint)
    if (url.protocol !== 'https:' || !PUSH_HOSTS.test(url.hostname) || endpoint.length > 2000) return null
    if (!isTime(time) || !isZone(zone)) return null
    return {
      id: await idOf(endpoint), endpoint, time, zone, next_at: nextTime(time, zone, Date.now()),
      origin: request.headers.get('Origin') ?? new URL(request.url).origin,
    }
  } catch {
    return null
  }
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') return reply(204)
    const route = `${request.method} ${new URL(request.url).pathname}`
    if (route === 'GET /key') return reply(200, env.VAPID_KEY.split('.')[0])
    if (!['POST /devices', 'DELETE /devices', 'POST /test'].includes(route)) return reply(404)

    const device = await readReminder(request)
    if (!device) return reply(400)
    if (route === 'POST /devices') {
      await env.DB.prepare(
        `INSERT INTO reminders (id, endpoint, origin, time, zone, next_at) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET origin = excluded.origin, time = excluded.time,
           zone = excluded.zone, next_at = excluded.next_at`,
      ).bind(device.id, device.endpoint, device.origin, device.time, device.zone, device.next_at).run()
    }
    if (route === 'DELETE /devices') await env.DB.prepare('DELETE FROM reminders WHERE id = ?').bind(device.id).run()
    if (route === 'POST /test') {
      ctx.waitUntil(sleep(TEST_DELAY).then(() => push(env, device)).then((r) => console.log('test', r)))
      return reply(202)
    }
    return reply(204)
  },

  /** Runs every minute. */
  async scheduled({ scheduledTime: now }, env) {
    const { results: due } = await env.DB.prepare('SELECT * FROM reminders WHERE next_at <= ? ORDER BY next_at LIMIT ?')
      .bind(now, EACH_RUN).all<Reminder>()
    if (!due.length) return
    // Move everyone to their next day first, so a slow run can never remind someone twice
    const move = env.DB.prepare('UPDATE reminders SET next_at = ? WHERE id = ?')
    await env.DB.batch(due.map((r) => move.bind(nextTime(r.time, r.zone, now), r.id)))

    const count = { sent: 0, gone: 0, failed: 0, late: 0 }
    const gone: string[] = []
    await Promise.all(due.map(async (reminder) => {
      const result = now - reminder.next_at > TOO_LATE ? 'late' : await push(env, reminder)
      count[result]++
      if (result === 'gone') gone.push(reminder.id)
    }))
    const remove = env.DB.prepare('DELETE FROM reminders WHERE id = ?')
    if (gone.length) await env.DB.batch(gone.map((id) => remove.bind(id)))
    console.log('reminders', JSON.stringify(count))
  },
} satisfies ExportedHandler<Env>
