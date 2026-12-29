// The bookshelf: starting, saving a page, finishing, books from before, correcting, unsent words, two devices, removing, totals and old data.
import { b, card, device, eq, home, meet, ok, page, rows, runAll, settled, U, until } from './devices.mjs'

const button = (p, name) => p.getByRole('button', { name, exact: true })
const open = async (p) => { await card(p, 4).click(); await p.locator('.shelf').waitFor() }
const now = (p, name) => p.locator('.reading').filter({ hasText: name }), spine = (p, name) => p.locator('.spine').filter({ hasText: name }), leaf = (p) => p.locator('.leaf')
const books = async (p) => (await rows(p, 'books')).sort((x, y) => x.at - y.at)
const start = async (p, name, pages = '') => { await p.locator('.start').click(); await p.getByLabel('Title').fill(name); await p.getByLabel('Total pages').fill(pages); await button(p, 'Start reading').click(); await now(p, name).waitFor() }
const shelve = async (p, name, { day = '', month = '', year = '', learned = '' } = {}) => {
  await p.locator('.spine.new').click(); const x = leaf(p); await x.getByLabel('Title').fill(name); await x.getByLabel('Day').fill(day); await x.getByLabel('Month').selectOption(month); await x.getByLabel('Year').fill(year); await x.getByLabel('Key takeaway').fill(learned)
  await button(p, 'Add to shelf').click(); await spine(p, name).waitFor()
}
const save = async (p, name, page) => { await now(p, name).getByLabel('Current page').fill(page); await button(now(p, name), 'Update').click(); await until(`page ${page}`, async () => (await books(p)).some((x) => x.text.includes(name) && x.page === page)); await button(now(p, name), 'Saved').waitFor() }
const at = async (p, name, page) => { for (let i = 0; i < 40; i++) { if (await now(p, name).getByLabel('Current page').inputValue().catch(() => '') === page) return true; await p.waitForTimeout(50) } return false }
const finish = async (p, name) => { await now(p, name).getByRole('button', { name: 'Mark as finished' }).click(); await spine(p, name).waitFor(); await button(p, 'Save').waitFor() }
const edit = (p) => leaf(p).locator('.link').first().click()
const sees = (x, text) => x.getByText(text, { exact: true }).waitFor().then(() => true, () => false)
const shelf = async (p) => (await p.locator('.spine:not(.new)').allTextContents())
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const d = new Date(), today = `${d.getDate()} ${months[d.getMonth()]}`

const parts = {
  async reading() {
    const p = await device('reader'); await open(p)
    ok('an empty shelf', await p.locator('.spine.new').innerText() === '+ Already read' && await sees(p, '0 reading · 0 finished') && await p.locator('.reading').count() === 1 && await p.locator('.spine').count() === 1 && await leaf(p).count() === 0)
    await p.locator('.start').click(); await button(p, 'Start reading').click(); ok('a book needs a name', !(await books(p)).length && await p.getByLabel('Title').evaluate((e) => e === document.activeElement))
    await p.getByLabel('Title').fill('Not this one'); await button(p, 'Cancel').click(); await p.locator('.start').click(); ok('Cancel empties the form', await p.getByLabel('Title').inputValue() === ''); await button(p, 'Cancel').click()
    await start(p, 'The Sealed Nectar', '580'); await start(p, 'Riyad as-Salihin'); const nectar = now(p, 'The Sealed Nectar'), riyad = now(p, 'Riyad')
    ok('two books at once', await sees(p, '2 reading · 0 finished') && await sees(nectar, '580 pages') && await at(p, 'Nectar', '0') && await at(p, 'Riyad', '0'))
    await nectar.getByLabel('Current page').click(); await p.keyboard.type('1a2-0.e'); ok('typing replaces the 0, digits only', await at(p, 'Nectar', '120')); ok('a page counts once it is updated', (await books(p))[0].page === '')
    const ribbon = () => nectar.locator('.cover i').evaluate((e) => e.offsetHeight), before = await ribbon()
    await button(nectar, 'Update').click(); ok('Update says that it is saved', await sees(nectar, 'Saved') && (await books(p))[0].page === '120' && await at(p, 'Nectar', '120')); ok('and then waits for the next page', await sees(nectar, 'Update')); ok('the ribbon grows', await ribbon() > before + 10)
    await save(p, 'Riyad', '7'); ok('without a number of pages: only the page', await riyad.locator('.small').count() === 0 && await nectar.locator('.small').count() === 1)
    await until('it is in the account', async () => !(await rows(p, 'outbox')).length && (await rows(p, 'synced')).some((x) => x.data?.includes('"page":"120"'))); ok('it is in the account', true)
    // Beyond the last page
    const type = async (x, n) => { await x.getByLabel('Current page').fill(n); await button(x, 'Update').click() }, refused = (x) => x.getByText('This book has'), pageOf = async (i) => (await books(p))[i].page, full = () => nectar.locator('.cover').evaluate((e) => e.querySelector('i').offsetHeight === e.offsetHeight)
    await type(nectar, '581'); ok('a page beyond the last one is not saved, and it says why', await sees(nectar, 'This book has 580 pages. To change that, tap the cover.') && await pageOf(0) === '120' && await button(nectar, 'Update').count() === 1)
    ok('the number waits to be corrected', await at(p, 'Nectar', '581')); await nectar.getByLabel('Current page').fill('58'); ok('and the message goes', await refused(nectar).count() === 0)
    await nectar.getByLabel('Current page').fill('579'); await nectar.getByLabel('Current page').press('ArrowUp'); await nectar.getByLabel('Current page').press('ArrowUp'); ok('the arrows stop at the last page', await at(p, 'Nectar', '580'))
    await save(p, 'Nectar', '580'); ok('the last page itself is saved, with a full ribbon', await full() && await refused(nectar).count() === 0); await save(p, 'Riyad', '99999'); ok('no limit without a number of pages', await pageOf(1) === '99999'); await save(p, 'Riyad', '7')
    // A total that was wrong: the waiting number is right after the correction
    await type(nectar, '585'); await refused(nectar).waitFor(); await nectar.getByRole('button', { name: 'Edit' }).click(); await nectar.getByLabel('Total pages').fill('585'); await button(nectar, 'Save').click(); await sees(nectar, '585 pages')
    ok('a corrected total takes the waiting number', await at(p, 'Nectar', '585') && await refused(nectar).count() === 0); await button(nectar, 'Update').click(); await until('585', async () => await pageOf(0) === '585')
    // A page from before the limit
    await nectar.getByRole('button', { name: 'Edit' }).click(); await nectar.getByLabel('Total pages').fill('200'); await button(nectar, 'Save').click(); await sees(nectar, '200 pages'); ok('a page that was already beyond stays until it is corrected', await at(p, 'Nectar', '585') && await pageOf(0) === '585' && await full())
    await button(nectar, 'Update').click(); await refused(nectar).waitFor(); await save(p, 'Nectar', '130'); ok('and can be corrected', await refused(nectar).count() === 0)
    // Corrections
    await nectar.getByRole('button', { name: 'Edit' }).click(); await nectar.getByLabel('Title').fill(''); await nectar.getByLabel('Total pages').fill('590'); await button(nectar, 'Save').click(); ok('a book always keeps a name', await sees(nectar, '590 pages') && (await books(p))[0].text === 'The Sealed Nectar')
    await riyad.getByRole('button', { name: 'Edit' }).click(); await riyad.getByLabel('Title').fill('Riyad 2'); await button(riyad, 'Save').click(); ok('a name can be corrected', await sees(riyad, 'Riyad 2') || (await books(p))[1].text === 'Riyad 2')
    await start(p, 'By mistake'); const wrong = now(p, 'By mistake'); await wrong.getByRole('button', { name: 'Edit' }).click(); await button(wrong, 'Remove book').click(); await button(wrong, 'Remove').click(); await wrong.waitFor({ state: 'detached' }); ok('a book being read can be removed', (await books(p)).length === 2)
    await p.waitForTimeout(150); await p.reload(); await p.locator('.shelf').waitFor()
    ok('everything is still there', await at(p, 'Nectar', '130') && await p.getByRole('checkbox').count() === 0)
    // Tomorrow: the books stay, and yesterday remembers its page
    await home(p); const tomorrow = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 9); await p.clock.setFixedTime(tomorrow); await p.reload(); await open(p)
    ok('tomorrow the books stay', await at(p, 'Nectar', '130') && (await rows(p, 'books')).length === 2); await home(p)
    await p.locator('footer button').nth(1).click(); await p.locator('.week tbody tr').nth(5).click(); await card(p, 4).click(); await p.getByLabel('Current page').waitFor()
    ok('a past day keeps its page, without the shelf', await p.getByLabel('Current page').inputValue() === '130' && await p.getByText('Currently reading').count() === 0 && await p.getByRole('heading', { name: 'Book', exact: true }).isVisible())
  },

  async finishing() {
    const p = await device('finisher'); await open(p); await start(p, 'Forty Hadith', '90'); await save(p, 'Forty', '60'); await finish(p, 'Forty')
    ok('it moves to the shelf with today’s date', await sees(p, '0 reading · 1 finished') && await sees(leaf(p), `Finished ${today}`) && await p.locator('.reading').count() === 1)
    const box = await leaf(p).getByLabel('Key takeaway').boundingBox(), high = p.viewportSize().height; ok('and asks what was learned, in sight', box.y >= 0 && box.y + box.height <= high && await leaf(p).getByLabel('Title').count() === 0, box)
    await leaf(p).getByLabel('Key takeaway').fill('Actions are by intentions'); await button(p, 'Save').click(); ok('the lesson is kept', await sees(leaf(p), 'Actions are by intentions') && (await books(p))[0].learned === 'Actions are by intentions')
    // Books from before: with a year, a month, or nothing
    await shelve(p, 'Only a year', { year: '2019' }); ok('its page opens', await sees(leaf(p), 'Finished 2019') && await sees(leaf(p), 'No takeaway added yet.') && await sees(leaf(p), 'Add a takeaway'))
    await shelve(p, 'A month', { month: '3', year: '2021', learned: 'Be kind' }); ok('with its lesson', await sees(leaf(p), 'Finished March 2021') && await sees(leaf(p), 'Be kind')); await shelve(p, 'No date'); ok('without a date', await leaf(p).getByText('Finished').count() === 0)
    eq('newest first, without a date last', await shelf(p), ['Forty Hadith', 'A month', 'Only a year', 'No date'])
    await spine(p, 'Only a year').click(); ok('a tapped book is marked', await p.locator('.spine[aria-pressed=true]').innerText() === 'Only a year' && await leaf(p).getByRole('heading').innerText() === 'Only a year')
    await edit(p); await leaf(p).getByLabel('Title').fill('Corrected'); await leaf(p).getByLabel('Year').fill(''); await leaf(p).getByLabel('Year').click(); await p.keyboard.type('2023'); eq('typing a date does not move the book', [await leaf(p).getByLabel('Year').inputValue(), await shelf(p)], ['2023', ['Forty Hadith', 'A month', 'Corrected', 'No date']])
    await leaf(p).getByLabel('Key takeaway').fill('One more'); await button(p, 'Save').click(); ok('corrected', await sees(leaf(p), 'Finished 2023') && await sees(leaf(p), 'One more')); eq('and then it finds its place', await shelf(p), ['Forty Hadith', 'Corrected', 'A month', 'No date'])
    await p.reload(); await p.locator('.shelf').waitFor(); eq('all there after a reload', [await shelf(p), (await books(p)).map((x) => x.learned)], [['Forty Hadith', 'Corrected', 'A month', 'No date'], ['Actions are by intentions', 'One more', 'Be kind', '']])
    await spine(p, 'Forty').click(); await edit(p); await button(p, 'Move back to reading').click(); await now(p, 'Forty').waitFor()
    ok('finished by mistake can be undone', await at(p, 'Forty', '60') && await sees(now(p, 'Forty'), '90 pages') && (await books(p))[0].learned === 'Actions are by intentions')
    await finish(p, 'Forty'); await button(p, 'Move back to reading').click(); await now(p, 'Forty').waitFor(); ok('also right away', await sees(p, '1 reading · 3 finished')); await finish(p, 'Forty'); await home(p)
    await p.locator('footer button').nth(2).click(); const total = () => p.locator('.total-row').filter({ hasText: 'Books finished' }).locator('.number').innerText()
    await until('month', async () => await total() === '1'); ok('in the month’s totals', await total() === '1'); await button(p, 'Year').click(); ok('and the year’s', await total() === '1')
  },

  // An update or closing the app must not lose words of a form that is not sent
  async unsent() {
    const p = await device('writer'); await open(p); await p.locator('.start').click(); await p.getByLabel('Title').fill('Half a na'); await p.locator('.spine.new').click(); await leaf(p).getByLabel('Key takeaway').fill('long words'); await leaf(p).getByLabel('Year').fill('2020'); await p.waitForTimeout(150)
    await p.reload(); await leaf(p).waitFor(); eq('unsent words wait', [await p.locator('.reading').getByLabel('Title').inputValue(), await leaf(p).getByLabel('Key takeaway').inputValue(), await leaf(p).getByLabel('Year').inputValue(), (await books(p)).length], ['Half a na', 'long words', '2020', 0])
    await leaf(p).getByLabel('Title').fill('Now named'); await button(p, 'Add to shelf').dblclick(); await spine(p, 'Now named').waitFor(); await button(p, 'Cancel').click(); await p.waitForTimeout(150); await p.reload(); await p.locator('.shelf').waitFor(); await p.waitForTimeout(150)
    eq('and are gone once sent or cancelled', [(await books(p)).map((x) => [x.text, x.learned, x.finished.year]), await button(p, 'Cancel').count(), (await rows(p, 'meta')).filter((x) => x.key.startsWith('draft:')).length], [[['Now named', 'long words', '2020']], 0, 0])
  },

  async devices() {
    const phone = await device('sister'), laptop = await device('sister'), both = [phone, laptop], offline = (x) => Promise.all(both.map((p) => p.context().setOffline(x)))
    await open(phone); await start(phone, 'Shared'); await save(phone, 'Shared', '10'); await settled(phone); await settled(laptop); await open(laptop)
    ok('it opens on another device', await at(laptop, 'Shared', '10'))
    await offline(true); await save(phone, 'Shared', '25'); await now(laptop, 'Shared').getByRole('button', { name: 'Edit' }).click(); await now(laptop, 'Shared').getByLabel('Total pages').fill('200'); await button(laptop, 'Save').click(); await offline(false); await meet(phone, laptop)
    eq('changes from both stay', await Promise.all(both.map(async (p) => { const [x] = await books(p); return [x.page, x.pages, await at(p, 'Shared', '25') && await sees(p, '200 pages')] })), [['25', '200', true], ['25', '200', true]])
    await finish(phone, 'Shared'); await meet(phone, laptop); await spine(laptop, 'Shared').click(); await edit(laptop)
    await offline(true); await leaf(phone).getByLabel('Key takeaway').fill('from the phone'); await leaf(laptop).getByLabel('Key takeaway').fill('from the laptop'); await offline(false); await meet(phone, laptop); const words = (await books(phone))[0].learned
    ok('both notes are kept', /phone/.test(words) && /laptop/.test(words) && (await books(laptop))[0].learned === words, words)
    // Removing asks, and reaches a device that has the book open
    await button(phone, 'Save').click(); await edit(phone); await button(phone, 'Remove book').click(); await phone.getByText('what you wrote about it').waitFor(); await button(phone, 'Cancel').click(); ok('asks before removing', (await books(phone)).length === 1)
    await button(phone, 'Remove book').click(); await button(phone, 'Remove').click(); await phone.waitForTimeout(100); await meet(phone, laptop)
    ok('removed on both', !(await books(phone)).length && !(await books(laptop)).length && await spine(laptop, 'Shared').count() === 0 && await leaf(laptop).count() === 0)
    // Books added on two devices before they met
    await phone.context().setOffline(true); await shelve(phone, 'Twice'); await phone.waitForTimeout(100); const third = await device('sister'); await open(third); await shelve(third, 'Another'); await settled(third); await phone.context().setOffline(false); await meet(phone, third)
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
        synced.put({ key: 'book:b1', rev: 1, data: JSON.stringify({ at: 5, text: 'From a newer device', author: 'Someone', pages: '', page: '9', done: false, finished: { year: '', month: '', day: '' }, learned: '' }) }); synced.put({ key: 'book:b2', rev: 2, data: null })
      }
      request.onsuccess = () => { request.result.close(); ready() }
    })))
    const [day] = await rows(p, 'days'); eq('old pages stay after the update, also the old check', [day.grateful, day.book.page, day.book.read, (await rows(p, 'todos')).length], ['old words', '42', true, 1])
    eq('a book that came early is not lost', (await books(p)).map((x) => [x.uid, x.text, x.page]), [['b1', 'From a newer device', '9']])
    await open(p); await save(p, 'From a newer', '12'); await finish(p, 'From a newer'); await button(p, 'Save').click(); await edit(p); await leaf(p).getByLabel('Title').fill('New name'); await button(p, 'Save').click(); await sees(leaf(p), 'New name')
    const [old] = await books(p); eq('an author from before stays saved, but is not shown', [old.author, old.text, old.page, await p.getByText('Someone').count()], ['Someone', 'New name', '12', 0]); await p.close()
    // A page number written today, before there were books
    const q = await device('pager'); await q.evaluate(() => new Promise((ready) => { const id = JSON.parse(localStorage.account).id, r = indexedDB.open(localStorage.owner === id ? 'li-ruhi' : `li-ruhi-${id}`); r.onsuccess = () => { const t = new Date(), date = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`, place = { juz: '', surah: '', verse: '' }; const put = r.result.transaction('days', 'readwrite').objectStore('days').put({ date, prayer: {}, quran: { from: place, to: place, reflection: '' }, azkar: {}, habits: {}, sadaqah: { kind: null, birr: '', own: '' }, book: { read: false, page: '42' }, grateful: '' }); put.onsuccess = () => { r.result.close(); ready() } } }))
    await q.goto(U); await q.reload(); await open(q); await start(q, 'Now with a name'); ok('today’s page from before stays with the day', (await page(q)).book.page === '42' && await at(q, 'Now with', '0'))
  },
}
await runAll(parts)
