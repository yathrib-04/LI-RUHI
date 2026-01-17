import type { Env } from './accounts'

/** The state and nonce of a sign-in that is under way, kept on the device for ten minutes. */
export const SIGNING_IN = '__Host-signing-in'

export const returnAddress = (request: Request) => `${new URL(request.url).origin}/api/auth/callback`

