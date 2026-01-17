import type { Env } from '../../server/accounts'

/** Runs around every /api address. */
export const onRequest: PagesFunction<Env> = async ({ request, next }) => {
  // Changes are only accepted from the app's own pages
  if (request.method !== 'GET' && request.headers.get('Origin') !== new URL(request.url).origin) {
    return new Response(null, { status: 403 })
  }
  let response: Response
  try {
    response = await next()
  } catch (error) {
    console.error(error)
    return new Response(null, { status: 500, headers: { 'Cache-Control': 'no-store' } })
  }
  response = new Response(response.body, response)
  response.headers.set('Cache-Control', 'no-store')
  return response
}
