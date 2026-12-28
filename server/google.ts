import type { Env } from './accounts'

/** The state and nonce of a sign-in that is under way, kept on the device for ten minutes. */
export const SIGNING_IN = '__Host-signing-in'

export const returnAddress = (request: Request) => `${new URL(request.url).origin}/api/auth/callback`

export function googlePage(request: Request, env: Env, state: string, nonce: string): string {
  const url = new URL(env.GOOGLE_AUTH_URL ?? 'https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: returnAddress(request),
    response_type: 'code',
    scope: 'openid email', // nothing else is asked for
    state,
    nonce,
    prompt: 'select_account',
  }).toString()
  return url.href
}

interface Claims { iss: string; aud: string; exp: number; nonce: string; sub: string; email?: string; email_verified?: boolean; hd?: string }

/** Exchanges Google's code for who the person is. */
export async function whoSignedIn(request: Request, env: Env, code: string, nonce: string) {
  const response = await fetch(env.GOOGLE_TOKEN_URL ?? 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: returnAddress(request),
      grant_type: 'authorization_code',
    }),
  })
  if (!response.ok) throw new Error(`Google refused the code: ${response.status} ${await response.text()}`)

  // The token comes straight from Google over HTTPS, so its signature needs no second check
  const { id_token } = await response.json<{ id_token: string }>()
  const part = id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
  const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (c) => c.charCodeAt(0)))) as Claims
  const right =
    ['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss) &&
    claims.aud === env.GOOGLE_CLIENT_ID &&
    claims.exp > Date.now() / 1000 &&
    claims.nonce === nonce
  if (!right) throw new Error('Google’s answer was not for this sign-in')
  if (!claims.email || !claims.email_verified) throw new Error('This Google account has no confirmed email')
  // Google's rule: only for these is it certain that the person still owns the address
  return { googleId: claims.sub, email: claims.email, confirmed: /@gmail\.com$/i.test(claims.email) || !!claims.hd }
}
