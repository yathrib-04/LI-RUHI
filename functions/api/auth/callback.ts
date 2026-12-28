import { cookie, findOrAddGoogleUser, readCookie, startSession, type Env } from '../../../server/accounts'
import { SIGNING_IN, whoSignedIn } from '../../../server/google'

/** Google sends the person back here. */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const back = (address: string, session?: string) => {
    const headers = new Headers({ Location: address })
    headers.append('Set-Cookie', cookie(SIGNING_IN, '', 0))
    if (session) headers.append('Set-Cookie', session)
    return new Response(null, { status: 302, headers })
  }
  const answer = new URL(request.url).searchParams
  if (answer.get('error') === 'access_denied') return back('/') // they changed their mind

  const [state, nonce] = readCookie(request, SIGNING_IN)?.split('.') ?? []
  const code = answer.get('code')
  if (!state || !nonce || !code || answer.get('state') !== state) return back('/?signin=failed')
  try {
    const { googleId, email, confirmed } = await whoSignedIn(request, env, code, nonce)
    return back('/?signin=done', await startSession(env, await findOrAddGoogleUser(env, googleId, email, confirmed)))
  } catch (error) {
    console.error(error)
    return back('/?signin=failed')
  }
}
