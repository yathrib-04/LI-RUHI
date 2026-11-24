// Pages in the account: two devices, no internet, lost answers, signing out, and what was written before accounts.
import { chromium } from 'playwright-core'
const [U, GOOGLE] = process.argv.slice(2)
const ok = (n, c, x = '') => console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${c ? '' : typeof x === 'string' ? x : JSON.stringify(x)}`)
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' })
const now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

/** A new browser of this person. `before` runs on the sign-in page. */
async function device(person, before) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true })
  await c.addCookies([{ name: 'person', value: person, url: GOOGLE }])
  const p = await c.newPage()
  p.setDefaultTimeout(12_000)
  p.on('pageerror', (e) => ok(`page error (${person})`, false, e.message))
  await p.goto(U)
  await p.waitForSelector('.google')
  if (before) await before(p)
  await signIn(p)
  return p
}
async function signIn(p) { await p.locator('.google').click(); await p.waitForSelector('footer button >> nth=5') }
const rows = (p, store) => p.evaluate((store) => new Promise(async (done, no) => {
  const id = JSON.parse(localStorage.account).id, name = localStorage.owner === id ? 'li-ruhi' : `li-ruhi-${id}`
  const open = indexedDB.open(name)
  open.onerror = () => no(open.error)
  open.onsuccess = () => { const all = open.result.transaction(store).objectStore(store).getAll(); all.onsuccess = () => { open.result.close(); done(all.result) } }
}), store)
