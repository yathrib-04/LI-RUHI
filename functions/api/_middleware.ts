import type { Env } from '../../server/accounts'

/** Runs around every /api address. */
export const onRequest: PagesFunction<Env> = async ({ request, next }) => {
  // Changes are only accepted from the app's own pages
  if (request.method !== 'GET' && request.headers.get('Origin') !== new URL(request.url).origin) {
