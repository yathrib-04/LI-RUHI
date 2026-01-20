import { endSession, type Env } from '../../../server/accounts'

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) =>
  new Response(null, { status: 204, headers: { 'Set-Cookie': await endSession(request, env) } })
