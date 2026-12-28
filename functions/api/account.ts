import { aboutUser, currentUser, type Env, removeUser } from '../../server/accounts'

/** What is kept about someone besides their pages, for "Download my data". */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const found = await currentUser(request, env)
  return found ? Response.json(await aboutUser(env, found.user)) : new Response(null, { status: 401 })
}

/** Deletes the account and every page in it. */
export const onRequestDelete: PagesFunction<Env> = async ({ request, env }) => {
  const found = await currentUser(request, env)
  if (!found) return new Response(null, { status: 401 })
  const body = await request.json<{ account?: unknown }>().catch(() => null)
  // The device must be showing this same account
  if (body?.account !== found.user.id) return new Response(null, { status: 409 })
  await removeUser(env, found.user)
  return new Response(null, { status: 204 })
}
