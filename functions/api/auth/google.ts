import { cookie, randomKey, type Env } from '../../../server/accounts'
import { googlePage, SIGNING_IN } from '../../../server/google'

/** Sends the person to Google to choose their account. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) throw new Error('Google sign-in is not set up')
  const state = randomKey(), nonce = randomKey()
  return new Response(null, {
    status: 302,
    headers: {
      Location: googlePage(request, env, state, nonce),
      'Set-Cookie': cookie(SIGNING_IN, `${state}.${nonce}`, 600),
    },
  })
}
