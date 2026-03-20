import type { Doc } from '../../box/types'
import { currentUser, type Env } from '../../server/accounts'

const LARGEST = 10_000_000 // bytes in one request

const whole = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0
const isChange = (c: Partial<Doc> | null): c is Doc =>
  !!c && typeof c.key === 'string' && /^[a-z]{1,20}:[\w-]{1,60}$/.test(c.key) && whole(c.rev) &&
  (c.data === null || (typeof c.data === 'string' && c.data.length <= 2_000_000))

/** Saves what this device changed and answers with what changed elsewhere. */
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const found = await currentUser(request, env)
  if (!found) return new Response(null, { status: 401 })
  if (Number(request.headers.get('Content-Length')) > LARGEST) return new Response(null, { status: 413 })
  const body = await request.json<{ account?: unknown; since?: unknown; changes?: unknown }>().catch(() => null)
  if (!body || !whole(body.since) || !Array.isArray(body.changes) || body.changes.length > 100 ||
    !body.changes.every(isChange)) return new Response(null, { status: 400 })
  // The device shows someone else's pages: never put those in this person's box
  if (body.account !== found.user.id) return new Response(null, { status: 409 })
  const changes = body.changes.map(({ key, rev, data }) => ({ key, rev, data }))
  return Response.json(await env.BOX.getByName(found.user.id).sync(body.since, changes))
}
