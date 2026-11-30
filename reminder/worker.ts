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

