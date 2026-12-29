// The planner itself: saving, new days, past days, totals, backup, both languages and dark mode.
import { chromium } from 'playwright-core'
import fs from 'fs'
const [U, GOOGLE, S] = process.argv.slice(2), exe = { executablePath: '/usr/bin/google-chrome' }
const ok = (n, c, x = '') => console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${c ? '' : x}`)
const b = await chromium.launch(exe)
const login = async (p) => { await p.goto(U); await p.locator('.google').click(); await p.waitForSelector('footer button >> nth=5') }
const make = async (at = '2026-12-25T10:00', width = 390, stored = {}) => {
  const c = await b.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 1.5, acceptDownloads: true })
  await c.addInitScript((l) => { for (const k in l) if (!localStorage.getItem(k)) localStorage.setItem(k, l[k]) }, stored)
  await c.addCookies([{ name: 'person', value: 'p' + Math.random().toString(36).slice(2), url: GOOGLE }]) // each browser is its own person
  const p = await c.newPage()
  p.on('pageerror', (e) => ok('page error', false, e.message))
  await p.clock.setFixedTime(new Date(at))
  await login(p)
  return p
}
const card = (p, i) => p.locator('.card').nth(i), link = (p, i) => p.locator('footer button').nth(i)
const says = async (p, i, words) => (await card(p, i).innerText()).includes(words)
const home = async (p) => { await p.goBack(); await p.waitForSelector('footer') }
const place = (o) => ({ juz: '', surah: '', verse: '', ...o })
const day = (date, o) => ({ date, prayer: {}, quran: { from: place(), to: place(), reflection: '' }, azkar: {}, goals: {}, habits: {}, sadaqah: { kind: null, birr: '', own: '' }, book: { read: false, page: '' }, grateful: '', ...o })
const book = (text, o) => ({ text, author: '', pages: '', page: '', done: false, finished: { year: '', month: '', day: '' }, learned: '', ...o })
const seed = { app: 'li-ruhi', version: 1, savedAt: '2026-12-20T08:00:00.000Z', todos: [{ text: 'Call home', done: true }, { text: 'Buy dates', done: false }], duas: [{ text: 'اللهم اغفر لي' }], books: [
  book('The Sealed Nectar', { author: 'Safiur Rahman al-Mubarakpuri', pages: '580', page: '120' }), book('رياض الصالحين', { page: '7' }),
  book('A very long name of a book that has to go over more than one line', { done: true, finished: { year: '2026', month: '12', day: '3' }, learned: 'Patience' }), book('Fortress of the Muslim', { done: true, finished: { year: '2026', month: '', day: '' } }), book('Averylongnamewithoutanyspaceinitsoitcannotbreak', { done: true })], days: [
  day('2025-12-31', { prayer: { 'fajr.qabliya': true } }),
  day('2026-03-02', { azkar: { salawat: 200 }, habits: { sadaqah: true }, sadaqah: { kind: 'birr', birr: '50', own: '' } }),
  day('2026-12-19', { prayer: { 'fajr.qabliya': true, 'dhuhr.ontime': true }, azkar: { subhanallah: 100, salawat: 100 }, habits: { sadaqah: true, quran: true }, sadaqah: { kind: 'birr', birr: '10.5', own: '' }, book: { read: true, page: '20' } }),
  day('2026-12-24', { grateful: 'x', azkar: { subhanallah: 100 } })] }
fs.writeFileSync(S + '/seed.json', JSON.stringify(seed))
const load = async (p) => { await link(p, 4).click(); await p.locator('input[type=file]').setInputFiles(S + '/seed.json'); await p.locator('.found .solid').click(); await p.getByRole('status').filter({ hasNot: p.locator('.found') }).first().waitFor(); await p.locator('.found').waitFor({ state: 'detached' }); await p.waitForTimeout(150); await home(p) }

const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v)

const parts = {
  async today() {
    const p = await make()
    await card(p, 0).click(); ok('16 prayer ticks', await p.getByRole('checkbox').count() === 16); await p.getByRole('checkbox').first().click()
    await p.getByText('Next', { exact: true }).click(); await p.getByText('Next', { exact: true }).click(); await p.locator('.zikr').nth(0).click(); await p.locator('.zikr').nth(4).click(); await p.locator('.cell-done').nth(1).waitFor()
    ok('azkar circle', await p.locator('.cell-done').count() === 2 && await p.evaluate(() => document.documentElement.scrollWidth) === 390)
    await home(p); ok('back returns to the cards', await says(p, 0, '1 of 16') && await says(p, 2, '200 of 1,000'))
    await card(p, 3).click(); await p.getByRole('checkbox').nth(5).click(); await p.getByText('Birr', { exact: true }).click(); await p.getByLabel('Amount in birr').fill('1,250.5'); await p.getByText('This month: 1,250.5 birr').waitFor(); ok('sadaqah total', true); await home(p)
    await card(p, 6).click(); await p.locator('.add input').fill('keep me'); await p.keyboard.press('Enter'); await p.waitForSelector('.item'); await home(p)
    await p.clock.setFixedTime(new Date('2026-12-26T00:00:05')); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.getByText('Saturday 26 December').waitFor(); await p.waitForSelector('.card')
    ok('new page at midnight, tasks stay', await says(p, 0, '0 of 16') && await says(p, 6, '0 of 1') && await p.locator('.welcome').count() === 0)
    await p.clock.setFixedTime(new Date('2027-01-03T09:00')); await p.reload(); await p.getByText('Welcome back').waitFor(); ok('welcome after a gap', true)
  },
  async restart() {
    const dir = S + '/profile-' + Date.now(), go = () => chromium.launchPersistentContext(dir, { ...exe, viewport: { width: 390, height: 844 } })
    let c = await go(), p = c.pages()[0]; await login(p); await p.evaluate(() => navigator.serviceWorker.ready); await card(p, 1).click(); await p.locator('textarea').pressSequentially('hope'); await p.waitForTimeout(150); await c.close()
    c = await go(); await c.setOffline(true); p = c.pages()[0]; await p.goto(U); await p.waitForSelector('.card'); await card(p, 1).click(); ok('words survive closing, and open offline', await p.locator('textarea').inputValue() === 'hope')
    await c.setOffline(false); const m = await (await c.newCDPSession(p)).send('Page.getInstallabilityErrors'); ok('installable', !m.installabilityErrors.length, JSON.stringify(m)); await c.close(); fs.rmSync(dir, { recursive: true })
  },
  async past() {
    const p = await make(); await load(p); await link(p, 0).click(); await p.waitForSelector('.date.written'); ok('calendar', await p.locator('.date.written').count() === 2 && await p.locator('.date').nth(25).isDisabled())
    await p.locator('.date').nth(9).click(); await p.getByText('A quiet day').waitFor(); await card(p, 0).click(); await p.getByRole('checkbox').nth(1).click(); await p.goBack(); await p.waitForSelector('.cards'); ok('a past day can be edited', await says(p, 0, '1 of 16') && await says(p, 4, 'Page –') && await p.locator('.card').count() === 6)
    await p.goBack(); await p.waitForSelector('.calendar'); await home(p); ok('today is untouched', await says(p, 0, '0 of 16')); ok('the card counts the books being read', await says(p, 4, '2 reading'))
    await link(p, 1).click(); await p.waitForSelector('.week-tick'); const row = (await p.locator('.week tbody tr').first().locator('td').allInnerTexts()).join('|'); ok('7 days', row === '2||200|2||–', row); await home(p)
    await link(p, 2).click(); await p.waitForTimeout(250); const n = async () => (await p.locator('.total-row .number').allInnerTexts()).join('|'); ok('month totals', await n() === '3|3|300|2|1|1|1|10.5', await n())
    await p.getByText('Year', { exact: true }).click(); await p.waitForTimeout(250); ok('year totals', await n() === '4|3|500|3|1|2|1|60.5', await n())
  },
  async backup() {
    const p = await make(); await load(p); await link(p, 4).click()
    const [file] = await Promise.all([p.waitForEvent('download'), p.getByText('Export backup').click()]); await file.saveAs(S + '/out.json'); const o = JSON.parse(fs.readFileSync(S + '/out.json')); ok('file holds everything', JSON.stringify([o.days, o.todos, o.duas, o.books].map(sorted)) === JSON.stringify([seed.days, seed.todos, seed.duas, seed.books].map(sorted)))
    await p.locator('input[type=file]').setInputFiles(S + '/seed.json'); await p.locator('.found .solid').click(); await p.getByText('Your pages are back').waitFor(); await p.waitForTimeout(150); ok('a copy is kept before bringing in', await p.locator('.item').count() === 1)
    fs.writeFileSync(S + '/bad.json', '{"a":1}'); await p.locator('input[type=file]').setInputFiles(S + '/bad.json'); await p.getByText('not a Li Ruhi').waitFor(); ok('refuses other files', true)
    await p.evaluate(() => { window.showDirectoryPicker = () => navigator.storage.getDirectory() }); await p.getByRole('button', { name: 'Choose a folder' }).click(); await p.getByText('Last saved').waitFor(); ok('saves to a folder', true)
  },
  // Each size starts where its layout does
  async sizes() {
    const p = await make(), rows = (s) => p.locator(s).evaluateAll((all) => new Set(all.map((e) => Math.round(e.getBoundingClientRect().top))).size)
    const size = async (width, height = 900) => { await p.setViewportSize({ width, height }); await p.waitForTimeout(100) }
    const beside = async (a, b) => { const [x, y] = [await p.locator(a).first().boundingBox(), await p.locator(b).last().boundingBox()]; return x.x + x.width <= y.x && y.y < x.y + x.height }
    const got = []; for (const w of [390, 739, 740, 1024, 1920]) { await size(w); got.push([await rows('.card'), await rows('footer button')].join('/')) }
    ok('cards and links: a phone has 4 and 2 rows, wider ones 2 and 1', got.join(' ') === '4/2 4/2 2/1 2/1 2/1', got.join(' '))
    await size(740); ok('names of cards stay on one line', await p.locator('.card .name').evaluateAll((all) => all.every((e) => e.offsetHeight < 30)))
    await card(p, 2).click(); await p.waitForSelector('.circle'); const azkar = []; for (const w of [390, 740, 1366]) { await size(w); azkar.push(await beside('.zikr', '.circle')) } ok('the azkar circle is beside its list', azkar.join() === 'false,true,true', azkar.join()); await home(p)
    await card(p, 4).click(); await p.waitForSelector('.shelf'); const shelf = []; for (const w of [390, 740, 1024]) { await size(w); shelf.push(await beside('.bookshelf section', '.shelf')) } ok('the shelf is beside the books being read on a computer', shelf.join() === 'false,false,true', shelf.join())
    await p.locator('.start').click(); await p.getByLabel('Title').fill('Turned'); await size(844, 390); await size(390); ok('turning the device keeps what is being written', await p.getByLabel('Title').inputValue() === 'Turned')
  },
  async look() {
    await Promise.all([[390, 'dark', 'en'], [320, 'light', 'am'], [360, 'light', 'en'], [560, 'light', 'am'], [740, 'light', 'en'], [1024, 'dark', 'am']].map(async ([w, theme, language]) => {
      const p = await make(undefined, w, { theme, language }), bad = []; await load(p)
      const fits = async (n) => { await p.waitForTimeout(150); const r = await p.evaluate(() => [document.documentElement.scrollWidth > innerWidth ? 'page' : '', ...[...document.querySelectorAll('button,th,td')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.textContent)].filter(Boolean)); if (r.length) bad.push(n + ' ' + r) }
      await fits('home'); for (const [s, k] of [['.card', 8], ['footer button', 6]]) for (let i = 0; i < k; i++) { await p.locator(s).nth(i).click(); await fits(s + i); if (s + i === '.card4') { await fits('shelf'); await p.locator('.reading button.cover').first().click(); await p.locator('.start').click(); await p.locator('.leaf .link').click(); await p.locator('.leaf .link').last().click(); await fits('book open'); await p.locator('.spine.new').click(); await fits('already read') } await home(p) }
      ok(`everything fits ${w} ${theme} ${language}`, !bad.length, bad.join(' ; '))
    }))
  },
}
await Promise.all(Object.entries(parts).map(([n, f]) => f().catch((e) => ok(n + ' stopped', false, e.message.slice(0, 400)))))
await b.close()
