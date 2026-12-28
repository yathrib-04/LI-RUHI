import { addWithPassword, allow, checkPassword, forgive, startSession, type Env } from '../../../server/accounts'
import { cleanEmail } from '../../../src/password'

const QUARTER = 900, HOUR = 3600 // seconds

/** Signs in with an email and password, or creates such an account. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await request.json<{ email?: unknown; key?: unknown; create?: unknown }>().catch(() => null)
  const email = cleanEmail(body?.email), key = body?.key
  if (!email || typeof key !== 'string' || !/^[\w-]{43}$/.test(key)) return new Response(null, { status: 400 })

  const place = request.headers.get('CF-Connecting-IP') ?? ''
  const here = `${email} ${place}`
  const fine = body?.create === true
    ? await allow(env, `new ${place}`, 50, HOUR) // many people can share one address on a mobile network
    : await allow(env, here, 10, QUARTER) && await allow(env, email, 100, HOUR)
  if (!fine) return new Response(null, { status: 429 })

  const user = body?.create === true ? await addWithPassword(env, email, key) : await checkPassword(env, email, key)
  if (!user) return new Response(null, { status: body?.create === true ? 409 : 401 })
  await forgive(env, here)
  return Response.json(user, { headers: { 'Set-Cookie': await startSession(env, user) } })
}
