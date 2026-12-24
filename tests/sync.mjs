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
const nudge = (p) => p.evaluate(() => window.dispatchEvent(new Event('focus')))
const until = async (n, test) => { for (let i = 0; i < 60; i++) { if (await test()) return true; await new Promise((r) => setTimeout(r, 150)) } ok(n, false, 'waited too long'); return false }
const settled = async (p) => { await Promise.all([p.waitForResponse(/api\/sync/, { timeout: 3000 }).catch(() => {}), nudge(p)]); return until('saving finishes', async () => (await rows(p, 'meta')).some((m) => m.key === 'syncReady') && !(await rows(p, 'outbox')).length) }
/** Both devices hear from the account until neither has anything new. */
const meet = async (...all) => { for (let i = 0; i < 2; i++) for (const p of all) await settled(p); await new Promise((r) => setTimeout(r, 300)); for (const p of all) await settled(p) }
const card = (p, i) => p.locator('.card').nth(i), home = async (p) => { await p.goBack(); await p.waitForSelector('footer') }
const inCard = async (p, i, action) => { await card(p, i).click(); await action(); await p.waitForTimeout(100); await home(p) }
const tick = (p, n) => inCard(p, 0, () => p.getByRole('checkbox').nth(n).click())
const write = (p, i, words) => inCard(p, i, () => p.locator('textarea').fill(words))
const add = (p, i, words) => inCard(p, i, async () => { for (const w of words) { await p.locator('.add input').fill(w); await p.keyboard.press('Enter'); await p.getByText(w, { exact: true }).waitFor() } })
const page = async (p) => (await rows(p, 'days')).find((d) => d.date === today)
const names = async (p, store) => (await rows(p, store)).sort((x, y) => x.at - y.at).map((x) => x.text)
const says = (p, i, words) => card(p, i).filter({ hasText: words }).waitFor().then(() => true, () => false)
const eq = (n, got, want) => ok(n, JSON.stringify(got) === JSON.stringify(want), got)
const post = (p, body, path = '/api/sync') => p.evaluate(([body, path]) => fetch(path, { method: 'POST', body: JSON.stringify({ account: JSON.parse(localStorage.account).id, ...body }) }).then(async (r) => ({ status: r.status, body: r.ok ? await r.json() : null })), [body, path])

const parts = {
  // A phone with pages from the version that is live today (database 2), then a second device
  async before() {
    const old = await device('older', (p) => p.evaluate((today) => new Promise((done) => {
      const open = indexedDB.open('li-ruhi', 20)
      open.onupgradeneeded = () => {
        const d = open.result, place = { juz: '', surah: '', verse: '' }
        const days = d.createObjectStore('days', { keyPath: 'date' }), todos = d.createObjectStore('todos', { keyPath: 'id', autoIncrement: true }), duas = d.createObjectStore('duas', { keyPath: 'id', autoIncrement: true })
        d.createObjectStore('meta', { keyPath: 'key' }); d.createObjectStore('copies', { keyPath: 'at' })
        for (const date of ['2026-03-02', today]) days.put({ date, prayer: { 'fajr.qabliya': true }, quran: { from: place, to: place, reflection: '' }, azkar: { salawat: 200 }, habits: {}, sadaqah: { kind: null, birr: '', own: '' }, book: { read: false, page: '' }, grateful: 'old words' })
        for (const text of ['one', 'two', 'three']) todos.put({ text, done: text === 'two' })
        duas.put({ text: 'اللهم اغفر لي' })
      }
      open.onsuccess = () => { open.result.close(); done() }
    }), today))
    ok('old pages stay after the update', await says(old, 0, '1 of 16') && await says(old, 6, '1 of 3'))
    await settled(old)
    const second = await device('older')
    ok('old pages open on a second device', await says(second, 0, '1 of 16') && await says(second, 2, '200 of 1,000'))
    await settled(second)
    eq('old lists open there in the same order', [await names(second, 'todos'), await names(second, 'duas'), (await rows(second, 'days')).length], [['one', 'two', 'three'], ['اللهم اغفر لي'], 2])
  },

  async together() {
    const [phone, laptop] = [await device('amina'), await device('amina')]
    await tick(phone, 0); await settled(phone); await nudge(laptop)
    ok('a tick on the phone shows on the laptop', await says(laptop, 0, '1 of 16'))
    // Both without internet, on the same page
    for (const p of [phone, laptop]) await p.context().setOffline(true)
    await tick(phone, 1); await write(phone, 5, 'For my mother'); await add(phone, 6, ['Call home', 'Pay rent'])
    await tick(laptop, 2); await write(laptop, 5, 'For the rain'); await add(laptop, 7, ['Shifa for all'])
    await phone.locator('footer button').nth(5).click(); await phone.getByText('Something is not in your account yet').waitFor(); ok('says when something is not saved yet', true)
    await phone.getByRole('button', { name: 'Sign out' }).click(); await phone.getByText('That did not work').waitFor(); ok('no signing out before everything is saved', await phone.locator('.google').count() === 0); await home(phone)
    for (const p of [phone, laptop]) await p.context().setOffline(false)
    await meet(phone, laptop)
    const [x, y] = [await page(phone), await page(laptop)]
    eq('ticks of both are kept', [Object.keys(x.prayer).length, Object.keys(y.prayer).length], [3, 3])
    ok('words of both are kept, the same everywhere', x.grateful === y.grateful && x.grateful.includes('For my mother') && x.grateful.includes('For the rain') && x.grateful.split('\n').length === 2, [x.grateful, y.grateful])
    ok('lists of both are kept', await says(laptop, 6, '0 of 2') && (await names(phone, 'duas')).length === 1)
    // One ticks a task, the other removes it
    for (const p of [phone, laptop]) await p.context().setOffline(true)
    await inCard(phone, 6, () => phone.getByRole('checkbox').first().click()); await inCard(laptop, 6, () => laptop.locator('.remove').first().click())
    for (const p of [phone, laptop]) await p.context().setOffline(false)
    await meet(phone, laptop); eq('removed stays removed', [await names(phone, 'todos'), await names(laptop, 'todos')], [['Pay rent'], ['Pay rent']])
    // Typing while something arrives
    await card(laptop, 1).click(); const box = laptop.locator('textarea'); await box.focus()
    await tick(phone, 5); await settled(phone)
    const typing = box.pressSequentially('Bismillah, I am still writing here', { delay: 25 }); for (let i = 0; i < 5; i++) { await nudge(laptop); await laptop.waitForTimeout(150) } await typing
    ok('typing is not disturbed by what arrives', await box.inputValue() === 'Bismillah, I am still writing here', await box.inputValue())
    // Faster than the storage can follow
    const fast = Array.from({ length: 150 }, (_, i) => ' ' + i).join('')
    const got = await box.evaluate(async (el, fast) => {
      const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set
      for (const letter of fast) { set.call(el, el.value + letter); el.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, Math.random() * 4)) }
      return el.value
    }, fast)
    ok('fast typing loses no letter', got.endsWith(fast), got.slice(-60)); await box.fill('Bismillah, I am still writing here')
    await laptop.waitForTimeout(200); await home(laptop); ok('and it did arrive', await says(laptop, 0, '4 of 16')); await meet(phone, laptop)
    ok('those words reach the phone', (await page(phone)).quran.reflection === 'Bismillah, I am still writing here')
    // Settings, signing out, coming back
    await phone.locator('footer button').nth(5).click(); await phone.getByText('Everything is saved in your account').waitFor(); ok('says when all is saved', true)
    await phone.getByRole('button', { name: 'Sign out' }).click(); await phone.waitForSelector('.google')
    eq('signing out takes the pages off the device', await phone.evaluate(() => indexedDB.databases().then((all) => all.map((d) => d.name))), [])
    await signIn(phone); ok('signing in brings them back', await says(phone, 0, '4 of 16') && await says(phone, 6, '0 of 1'))
  },

  // The answer is lost on the way back, and the person writes on
  async lost() {
    const [p, other] = [await device('bilal'), await device('bilal')]
    await settled(p); let lose = 2
    await p.route('**/api/sync', async (r) => { if (lose > 0) { lose--; await r.fetch(); await r.abort() } else await r.continue() })
    await write(p, 5, 'Alhamdulillah'); await add(p, 6, ['Read']); await nudge(p); await until('the first answer is lost', () => lose < 2); await p.waitForTimeout(300)
    await write(p, 5, 'Alhamdulillah for all'); await nudge(p); await until('the second answer is lost', () => lose < 1); await p.waitForTimeout(300)
    await write(p, 5, 'Al hamdu lillah for everything'); await meet(p, other)
    eq('a lost answer never doubles words', [(await page(p)).grateful, (await page(other)).grateful, await names(other, 'todos')], ['Al hamdu lillah for everything', 'Al hamdu lillah for everything', ['Read']])
    // Two tabs of one browser
    const tab = await p.context().newPage(); await tab.goto(U); await tab.waitForSelector('.card')
    await Promise.all([tick(p, 3), tick(tab, 4)]); await meet(p, tab, other)
    eq('two tabs save together', Object.keys((await page(other)).prayer).length, 2)
  },

  // The same backup opened on two devices, and years of pages
  async years() {
    const day = (i) => new Date(Date.UTC(2023, 0, 1 + i)).toISOString().slice(0, 10), many = 1300
    const file = { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'li-ruhi', version: 1, savedAt: '', todos: [{ text: 'Same', done: true }, { text: 'Task', done: false }], duas: [{ text: 'Dua' }], days: Array.from({ length: many }, (_, i) => ({ date: day(i), prayer: { 'fajr.qabliya': true }, grateful: `day ${i} ` + 'word '.repeat(80) })) })) }
    const bring = async (p) => { await p.locator('footer button').nth(4).click(); await p.locator('input[type=file]').setInputFiles(file); await p.locator('.found .solid').click(); await p.getByText('Done. Your pages are back.').waitFor(); await home(p) }
    const p = await device('yusuf'), other = await device('yusuf')
    await p.context().setOffline(true); await other.context().setOffline(true); await Promise.all([bring(p), bring(other)])
    await p.context().setOffline(false); await settled(p); await other.context().setOffline(false); await meet(p, other)
    eq('the same list on two devices is not doubled', [await names(p, 'todos'), await names(other, 'todos'), await names(p, 'duas')], [['Same', 'Task'], ['Same', 'Task'], ['Dua']])
    const from = Date.now(), third = await device('yusuf'); await settled(third); const took = Date.now() - from
    const days = await rows(third, 'days'); ok(`${many} days open on a new device`, days.length === many && days[many - 1].grateful.startsWith(`day ${many - 1} `), days.length)
    ok('within 10 seconds', took < 10_000, String(took))
    await tick(third, 0); await third.locator('footer button').nth(2).click(); await third.getByText('Totals').first().waitFor()
  },

  async safe() {
    const p = await device('safe'), other = await device('stranger')
    await tick(p, 0); await settled(p)
    const id = await p.evaluate(() => JSON.parse(localStorage.account).id)
    eq('nobody else’s pages come', (await post(other, { since: 0, changes: [] })).body.docs, [])
    eq('refused: another account, bad input', [(await post(other, { account: id, since: 0, changes: [] })).status, ...await Promise.all([{ since: -1, changes: [] }, { since: 0 }, { since: 0, changes: [{ key: '../x', rev: 0, data: '' }] }, { since: 0, changes: [{ key: 'day:x', rev: 'a', data: '' }] }, { since: 0, changes: Array(101).fill({ key: 'day:x', rev: 0, data: null }) }].map(async (x) => (await post(other, x)).status))], [409, 400, 400, 400, 400, 400])
    eq('refused: not signed in, another site', await Promise.all([{ Origin: U.slice(0, -1) }, { Origin: 'https://evil.example' }].map((headers) => fetch(U + 'api/sync', { method: 'POST', headers, body: '{}' }).then((r) => r.status))), [401, 403])
    // Someone else signs in in another tab: the first tab must not save into their box
    await tick(p, 1); await p.context().addCookies((await other.context().cookies(U)).filter((x) => x.name === '__Host-session'))
    await nudge(p); await p.waitForSelector('.card'); ok('pages follow who is signed in', await says(p, 0, '0 of 16'))
    eq('nothing crossed over', (await post(other, { since: 0, changes: [] })).body.docs.length, 0)
    // Something only a newer version knows, such as the Ramadan plan
    await post(other, { since: 0, changes: [{ key: 'ramadan:2027', rev: 0, data: '{"fast":1}' }] }); await settled(other)
    ok('what a newer version saved is kept', await until('it arrives', async () => (await rows(other, 'synced')).some((x) => x.key === 'ramadan:2027' && x.data === '{"fast":1}')))
    // A session that ended elsewhere: back to the sign-in page, and what was written waits
    await inCard(other, 0, () => other.getByRole('checkbox').nth(7).click()); await other.context().clearCookies({ name: '__Host-session' }); await nudge(other); await other.waitForSelector('.google')
    await signIn(other); ok('words wait for the next sign-in', await says(other, 0, '1 of 16') && await settled(other))
    const slow = await b.newContext(); await slow.addCookies([{ name: 'person', value: 'safe', url: GOOGLE }]); const q = await slow.newPage(); await q.route('**/api/sync', async (r) => { await new Promise((x) => setTimeout(x, 1500)); await r.continue() })
    await q.goto(U); await signIn(q); await q.getByText('Bringing your pages…').waitFor(); ok('says when pages are on their way', true); await q.getByText('Bringing your pages…').waitFor({ state: 'detached' }); ok('and then they are there', await says(q, 0, '1 of 16') || await says(q, 0, '2 of 16'))
  },
}
await Promise.all(Object.entries(parts).map(([name, run]) => run().catch((e) => ok(name, false, e.stack.slice(0, 600)))))
await b.close()
