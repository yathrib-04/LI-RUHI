/**
 * Sends the daily reminder. It knows only the push address of each phone,
 * never anything written in the app. The push itself is empty: the words
 * are added on the phone, in public/push.js.
 */
interface Env {
  DEVICES: KVNamespace
  VAPID_KEY: string // "<public>.<private>", made by setup.mjs
}
interface Device { endpoint: string; origin: string }

const UNTIL_MIDNIGHT = 10_200 // seconds after 21:10; a later reminder is no use
const TEST_DELAY = 10_000 // time to close the app first

// Only real push services, so this cannot be used to call other sites
const PUSH_HOSTS = /(^|\.)(googleapis\.com|google\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE',
  'Access-Control-Allow-Headers': 'Content-Type',
}
const reply = (status: number, body: string | null = null) => new Response(body, { status, headers: cors })
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

const toBase64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
const fromBase64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const utf8 = (s: string) => new TextEncoder().encode(s)

