import { currentUser, type Env } from '../../server/accounts'

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const found = await currentUser(request, env)
  if (!found) return new Response(null, { status: 401 })
  return Response.json(found.user, { headers: found.renew ? { 'Set-Cookie': found.renew } : {} })
}
