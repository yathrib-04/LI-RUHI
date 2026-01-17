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

interface Claims { iss: string; aud: string; exp: number; nonce: string; sub: string; email?: string; email_verified?: boolean }

