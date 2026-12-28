import { currentUser, endedAccount, type Env } from '../../server/accounts'

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const found = await currentUser(request, env)
  if (!found) {
    const id = await endedAccount(request, env)
    return id ? Response.json({ id }, { status: 410 }) : new Response(null, { status: 401 })
  }
  return Response.json(found.user, { headers: found.renew ? { 'Set-Cookie': found.renew } : {} })
}
