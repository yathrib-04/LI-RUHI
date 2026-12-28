// Several browsers of several people, for the tests that need more than one device.
import { chromium } from 'playwright-core'
export const [U, GOOGLE] = process.argv.slice(2)
export const ok = (n, c, x = '') => console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${c ? '' : typeof x === 'string' ? x : JSON.stringify(x)}`)
export const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' })
export const now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

/** A new browser of this person. `before` runs on the sign-in page. */
export async function device(person, before) {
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
export async function signIn(p) { await p.locator('.google').click(); await p.waitForSelector('footer button >> nth=5') }
export const rows = (p, store) => p.evaluate((store) => new Promise(async (done, no) => {
  const id = JSON.parse(localStorage.account).id, name = localStorage.owner === id ? 'li-ruhi' : `li-ruhi-${id}`
  const open = indexedDB.open(name)
  open.onerror = () => no(open.error)
  open.onsuccess = () => { const all = open.result.transaction(store).objectStore(store).getAll(); all.onsuccess = () => { open.result.close(); done(all.result) } }
}), store)
export const nudge = (p) => p.evaluate(() => window.dispatchEvent(new Event('focus')))
export const until = async (n, test) => { for (let i = 0; i < 60; i++) { if (await test()) return true; await new Promise((r) => setTimeout(r, 150)) } ok(n, false, 'waited too long'); return false }
export const settled = async (p) => { await Promise.all([p.waitForResponse(/api\/sync/, { timeout: 3000 }).catch(() => {}), nudge(p)]); return until('saving finishes', async () => (await rows(p, 'meta')).some((m) => m.key === 'syncReady') && !(await rows(p, 'outbox')).length) }
/** Both devices hear from the account until neither has anything new. */
export const meet = async (...all) => { for (let i = 0; i < 2; i++) for (const p of all) await settled(p); await new Promise((r) => setTimeout(r, 300)); for (const p of all) await settled(p) }
export const card = (p, i) => p.locator('.card').nth(i), home = async (p) => { await p.goBack(); await p.waitForSelector('footer') }
export const inCard = async (p, i, action) => { await card(p, i).click(); await action(); await p.waitForTimeout(100); await home(p) }
export const tick = (p, n) => inCard(p, 0, () => p.getByRole('checkbox').nth(n).click())
export const write = (p, i, words) => inCard(p, i, () => p.locator('textarea').fill(words))
export const add = (p, i, words) => inCard(p, i, async () => { for (const w of words) { await p.locator('.add input').fill(w); await p.keyboard.press('Enter'); await p.getByText(w, { exact: true }).waitFor() } })
export const page = async (p) => (await rows(p, 'days')).find((d) => d.date === today)
export const names = async (p, store) => (await rows(p, store)).sort((x, y) => x.at - y.at).map((x) => x.text)
export const says = (p, i, words) => card(p, i).filter({ hasText: words }).waitFor().then(() => true, () => false)
export const eq = (n, got, want) => ok(n, JSON.stringify(got) === JSON.stringify(want), got)
export const post = (p, body, path = '/api/sync') => p.evaluate(([body, path]) => fetch(path, { method: 'POST', body: JSON.stringify({ account: JSON.parse(localStorage.account).id, ...body }) }).then(async (r) => ({ status: r.status, body: r.ok ? await r.json() : null })), [body, path])

/** Runs all parts at once. */
export async function runAll(parts) {
  await Promise.all(Object.entries(parts).map(([name, run]) => run().catch((e) => ok(name, false, e.stack.slice(0, 600)))))
  await b.close()
}
