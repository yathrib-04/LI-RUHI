// The books: reading now, finishing, books from before, two devices, removing, totals and the update from the version without them.
import { b, card, device, eq, home, meet, ok, rows, runAll, settled, U, until } from './devices.mjs'

const button = (p, name) => p.getByRole('button', { name, exact: true })
const open = async (p) => { await card(p, 4).click(); await p.getByText('Reading now').waitFor() }
const add = async (p, name, read = false) => { await p.getByPlaceholder(read ? 'A book I have read' : 'A book I am reading').fill(name); await p.keyboard.press('Enter'); await p.getByText(name, { exact: true }).first().waitFor() }
const now = (p, name) => p.locator('.book').filter({ hasText: name }), done = (p, name) => p.locator('.finished').filter({ hasText: name })
const books = async (p) => (await rows(p, 'books')).sort((x, y) => x.at - y.at)
const saved = (box) => box.locator('.save .done').waitFor().then(() => true, () => false)
const list = (p) => p.locator('.read').evaluateAll((all) => all.map((x) => [...x.children].map((c) => c.innerText).join(' | ')))
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const d = new Date(), today = `${d.getDate()} ${months[d.getMonth()]}`

const parts = {
  async reading() {
    const p = await device('reader'); await open(p)
    ok('an empty list asks for a name only', await p.locator('.book').count() === 0 && await p.locator('.add').count() === 2)
    await add(p, 'The Sealed Nectar'); await add(p, 'Riyad as-Salihin'); const nectar = now(p, 'The Sealed Nectar')
    ok('two books at once', await p.locator('.book').count() === 2)
    await nectar.getByLabel('I stopped at page').fill('1a20'); await now(p, 'Riyad').getByLabel('I stopped at page').fill('7')
    await nectar.getByRole('button', { name: 'Edit' }).click(); await nectar.getByLabel('Author').fill('al-Mubarakpuri'); await nectar.getByLabel('Number of pages').fill('580'); await nectar.getByRole('button', { name: 'Close' }).click()
    ok('page and author', await nectar.getByText('of 580').isVisible() && await nectar.getByText('al-Mubarakpuri').isVisible() && await nectar.getByLabel('I stopped at page').inputValue() === '120')
    await nectar.getByRole('button', { name: 'Edit' }).click(); await nectar.getByLabel('Name').fill(''); await nectar.getByLabel('Author').click(); ok('a book always keeps a name', await nectar.getByLabel('Name').inputValue() === 'The Sealed Nectar'); await nectar.getByRole('button', { name: 'Close' }).click()
    await button(nectar, 'Save').click(); ok('Save', await saved(nectar)); ok('it is in the account', !(await rows(p, 'outbox')).length && (await rows(p, 'synced')).some((x) => x.key.startsWith('book:') && x.data.includes('"page":"120"')))
    await nectar.getByLabel('I stopped at page').fill('130'); ok('and a new page can be saved', await button(nectar, 'Save').isVisible())
    await p.getByRole('checkbox').click(); await p.waitForTimeout(150); await p.reload(); await open(p).catch(() => p.getByText('Reading now').waitFor())
    ok('everything is still there', await now(p, 'Nectar').getByLabel('I stopped at page').inputValue() === '130' && await p.getByRole('checkbox').getAttribute('aria-checked') === 'true')
    // Tomorrow: the books stay, the tick is new, and yesterday remembers its page
    await home(p); const tomorrow = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 9); await p.clock.setFixedTime(tomorrow); await p.reload(); await open(p)
    ok('tomorrow the books stay and the tick is new', await now(p, 'Nectar').getByLabel('I stopped at page').inputValue() === '130' && await p.getByRole('checkbox').getAttribute('aria-checked') === 'false'); await home(p)
    await p.locator('footer button').nth(1).click(); await p.locator('.week tbody tr').nth(5).click(); await card(p, 4).click(); await p.getByLabel('I stopped at page').waitFor()
    ok('a past day keeps its page, without the list', await p.getByLabel('I stopped at page').inputValue() === '130' && await p.getByText('Reading now').count() === 0)
  },

  async finishing() {
    const p = await device('finisher'); await open(p); await add(p, 'Forty Hadith'); await now(p, 'Forty').getByLabel('I stopped at page').fill('60')
    await now(p, 'Forty').getByRole('button', { name: 'I finished it' }).click(); const box = done(p, 'Forty'); await box.getByLabel('What I learned').fill('Actions are by intentions'); await button(box, 'Save').click()
    ok('finished with a note', await saved(box) && await p.locator('.book').count() === 0 && await p.getByText('Books I have read (1)').isVisible())
    await box.getByRole('button', { name: 'Close' }).click().catch(() => {}); eq('with today’s date', await list(p), [`Forty Hadith | ${today}`])
    // Books from before: with a year, a month, or nothing
    await add(p, 'Only a year', true); await done(p, 'Only a year').getByLabel('Year').fill('2019'); await add(p, 'A month', true); const m = done(p, 'A month'); await m.getByLabel('Year').fill('2021'); await m.getByLabel('Month').selectOption('3'); await add(p, 'No date', true); await done(p, 'No date').locator('.read').click(); await p.locator('.about').waitFor({ state: 'detached' })
    eq('newest first, without a date last', await list(p), [`Forty Hadith | ${today}`, 'A month | March 2021', 'Only a year | 2019', 'No date | '])
    await add(p, 'Keeps its place', true); const k = done(p, 'Keeps'); await k.getByLabel('Year').click(); await p.keyboard.type('1999'); eq('typing a date does not move the book', [await k.getByLabel('Year').inputValue(), (await list(p))[0]], ['1999', 'Keeps its place | Close'])
    await k.locator('.read').click(); await done(p, 'Forty').locator('.read').click(); await done(p, 'Forty').getByRole('button', { name: 'I am still reading it' }).click()
    ok('finished by mistake can be undone', await now(p, 'Forty').getByLabel('I stopped at page').inputValue() === '60' && (await books(p))[0].learned === 'Actions are by intentions')
    await now(p, 'Forty').getByRole('button', { name: 'I finished it' }).click(); await p.waitForTimeout(100); await home(p)
    await p.locator('footer button').nth(2).click(); const total = () => p.locator('.total-row').filter({ hasText: 'Books I finished' }).locator('.number').innerText()
    await until('month', async () => await total() === '1'); ok('in the month’s totals', await total() === '1'); await button(p, 'Year').click(); ok('and the year’s', await total() === '1')
  },

  async devices() {
    const phone = await device('sister'), laptop = await device('sister'); await open(phone); await add(phone, 'Shared'); await now(phone, 'Shared').getByLabel('I stopped at page').fill('10'); await settled(phone); await settled(laptop); await open(laptop)
    ok('it opens on another device', await now(laptop, 'Shared').getByLabel('I stopped at page').inputValue() === '10')
    await phone.context().setOffline(true); await laptop.context().setOffline(true)
    await now(phone, 'Shared').getByLabel('I stopped at page').fill('25'); await now(laptop, 'Shared').getByRole('button', { name: 'Edit' }).click(); await now(laptop, 'Shared').getByLabel('Author').fill('Someone')
    await phone.context().setOffline(false); await laptop.context().setOffline(false); await meet(phone, laptop)
    eq('changes from both stay', [phone, laptop].length && await Promise.all([phone, laptop].map(async (p) => { const [x] = await books(p); return [x.page, x.author] })), [['25', 'Someone'], ['25', 'Someone']])
    await now(phone, 'Shared').getByRole('button', { name: 'I finished it' }).click(); await phone.waitForTimeout(100); await meet(phone, laptop); await done(laptop, 'Shared').locator('.read').click()
    await phone.context().setOffline(true); await laptop.context().setOffline(true); await done(phone, 'Shared').getByLabel('What I learned').fill('from the phone'); await done(laptop, 'Shared').getByLabel('What I learned').fill('from the laptop')
    await phone.context().setOffline(false); await laptop.context().setOffline(false); await meet(phone, laptop); const both = (await books(phone))[0].learned
    ok('both notes are kept', /phone/.test(both) && /laptop/.test(both) && (await books(laptop))[0].learned === both, both)
    // Removing asks, and reaches a device that has the book open
    await button(done(phone, 'Shared'), 'Remove this book').click(); await phone.getByText('what you wrote about it').waitFor(); await button(phone, 'Cancel').click(); ok('asks before removing', (await books(phone)).length === 1)
    await button(done(phone, 'Shared'), 'Remove this book').click(); await button(phone, 'Remove').click(); await phone.waitForTimeout(100); await meet(phone, laptop)
    ok('removed on both', !(await books(phone)).length && !(await books(laptop)).length && await laptop.locator('.finished').count() === 0)
    // The same book added on two devices before they met is one book
    await phone.context().setOffline(true); await add(phone, 'Twice', true); await phone.waitForTimeout(100); const third = await device('sister'); await open(third); await add(third, 'Another'); await settled(third); await phone.context().setOffline(false); await meet(phone, third)
    eq('lists of both are kept', (await books(third)).map((x) => x.text).sort(), ['Another', 'Twice'])
  },

  // From the version that is live today (database 3), where a newer device had already added a book
  async update() {
    const p = await device('updater', (x) => x.evaluate(() => new Promise((ready) => {
      const request = indexedDB.open('li-ruhi', 30), t = new Date(), date = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
      request.onupgradeneeded = () => {
        const base = request.result, place = { juz: '', surah: '', verse: '' }, days = base.createObjectStore('days', { keyPath: 'date' })
        for (const name of ['todos', 'duas']) { const s = base.createObjectStore(name, { keyPath: 'id', autoIncrement: true }); s.createIndex('uid', 'uid', { unique: true }); s.createIndex('at', 'at'); if (name === 'todos') s.put({ uid: 'u1', at: 1, text: 'a task', done: false }) }
        base.createObjectStore('meta', { keyPath: 'key' }); base.createObjectStore('copies', { keyPath: 'at' }); const outbox = base.createObjectStore('outbox', { keyPath: 'key' }), synced = base.createObjectStore('synced', { keyPath: 'key' })
        days.put({ date, prayer: { 'fajr.qabliya': true }, quran: { from: place, to: place, reflection: '' }, azkar: {}, habits: {}, sadaqah: { kind: null, birr: '', own: '' }, book: { read: true, page: '42' }, grateful: 'old words' }); outbox.put({ key: `day:${date}` }); outbox.put({ key: 'todo:u1' })
        synced.put({ key: 'book:b1', rev: 1, data: JSON.stringify({ at: 5, text: 'From a newer device', author: '', pages: '', page: '9', done: false, finished: { year: '', month: '', day: '' }, learned: '' }) }); synced.put({ key: 'book:b2', rev: 2, data: null })
      }
      request.onsuccess = () => { request.result.close(); ready() }
    })))
    const [day] = await rows(p, 'days'); eq('old pages stay after the update', [day.grateful, day.book.page, (await rows(p, 'todos')).length], ['old words', '42', 1])
    eq('a book that came early is not lost', (await books(p)).map((x) => [x.uid, x.text, x.page]), [['b1', 'From a newer device', '9']])
    await p.close()
    // Without any book, today's page number from before can still be seen
    const q = await device('pager'); await q.evaluate(() => new Promise((ready) => { const id = JSON.parse(localStorage.account).id, r = indexedDB.open(localStorage.owner === id ? 'li-ruhi' : `li-ruhi-${id}`); r.onsuccess = () => { const t = new Date(), date = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`, place = { juz: '', surah: '', verse: '' }; const put = r.result.transaction('days', 'readwrite').objectStore('days').put({ date, prayer: {}, quran: { from: place, to: place, reflection: '' }, azkar: {}, habits: {}, sadaqah: { kind: null, birr: '', own: '' }, book: { read: false, page: '42' }, grateful: '' }); put.onsuccess = () => { r.result.close(); ready() } } }))
    await q.goto(U); await q.reload(); await open(q); ok('today’s page from before is still shown', await q.getByLabel('I stopped at page').inputValue() === '42'); await add(q, 'Now with a name'); ok('until there is a book', await q.getByLabel('I stopped at page').count() === 1 && await now(q, 'Now with').getByLabel('I stopped at page').inputValue() === '')
  },
}
await runAll(parts)
