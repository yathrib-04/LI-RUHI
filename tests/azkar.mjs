// Everyone's own azkar: tapping, undo, changing the list, old days, new months, two devices, backup and old data.
import fs from 'node:fs'
import { b, card, device, eq, GOOGLE, home, meet, ok, rows, runAll, settled, signIn, U, until } from './devices.mjs'

const button = (p, name) => p.getByRole('button', { name, exact: true })
const at = (when) => (p) => p.clock.setFixedTime(new Date(when))
const on = (person, when = '2026-12-10T10:00', width = 390) => device(person, async (p) => { await p.setViewportSize({ width, height: 800 }); await at(when)(p) })
const go = async (p, when) => { await at(when)(p); await p.evaluate(() => history.replaceState(null, '')); await p.goto(U); await p.locator('.card').first().waitFor() }
const open = async (p) => { await card(p, 2).click(); await p.locator('.today-total').waitFor() }
const row = (p, name) => p.locator('.zikr').filter({ has: p.getByText(name, { exact: true }) })
const list = async (p) => (await p.locator('.zikr').allInnerTexts()).map((x) => x.replace(/\s+/g, ' '))
const total = (p) => p.locator('.today-total').innerText()
const has = (x, text) => x.filter({ hasText: text }).first().waitFor({ timeout: 4000 }).then(() => true, () => false)
const tap = async (p, name, shows) => { await row(p, name).click(); return has(row(p, name), shows) }
const rings = (p) => p.locator('.ring-name').allTextContents()
const center = (p) => p.locator('.circle .total').textContent()
/** How much of a box is gold, from 0 to 1. */
const gold = (p, name, day) => p.evaluate(([name, day]) => {
  const ring = [...document.querySelectorAll('.circle > g')].find((g) => g.querySelector('.ring-name').textContent.startsWith(name))
  if (!ring) return 'no ring'
  const box = ring.querySelectorAll(':scope > g')[day - 1], [all, done] = ['.cell', '.cell-done'].map((c) => box.querySelector(c)?.getAttribute('d'))
  if (!done) return 0
  const wide = (d) => { const n = d.match(/-?[\d.]+/g).map(Number), angle = (x, y) => (Math.atan2(x, -y) + 2 * Math.PI) % (2 * Math.PI); return angle(n[7], n[8]) - angle(n[0], n[1]) }
  return Math.round((wide(done) / wide(all)) * 100) / 100
}, [name, day])
const golds = async (p, name, days) => Promise.all(days.map((d) => gold(p, name, d)))
const form = (p) => p.locator('.my-azkar'), set = async (p) => { await button(p, 'Set my azkar').click(); await form(p).waitFor() }
/** The circle is drawn a moment after a change. */
const soon = async (n, get, want) => { let got; for (let i = 0; i < 40; i++) { got = await get(); if (JSON.stringify(got) === JSON.stringify(want)) break; await new Promise((r) => setTimeout(r, 100)) } eq(n, got, want) }
const names = (p) => p.locator('.dhikr input:not([type])').evaluateAll((all) => all.map((x) => x.value))
const line = async (p, name) => p.locator('.dhikr').nth((await names(p)).indexOf(name))
const goal = async (p, name, n) => (await line(p, name)).locator('[type=number]').fill(n)
const rename = async (p, name, to) => (await line(p, name)).locator('input').first().fill(to)
const add = async (p, name, n) => { await button(p, '+ Add a dhikr').click(); const x = p.locator('.dhikr').last(); await x.locator('input').first().fill(name); if (n) await x.locator('[type=number]').fill(n) }
const drop = async (p, name) => { await button(p, `Remove ${name}`).click(); await button(p, 'Remove').click() }
const save = async (p) => { await button(p, 'Save').click(); await form(p).waitFor({ state: 'detached' }) }
const stored = async (p, date) => (await rows(p, 'days')).find((d) => d.date === date)
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
const FIRST = ['SubhanAllah', 'Alhamdulillah', 'Allahu Akbar', 'La ilaha illallah', 'Astaghfirullah', 'Salawat', 'SubhanAllahi wa bihamdihi', 'La hawla wa la quwwata illa billah']
const place = { juz: '', surah: '', verse: '' }
const day = (date, azkar) => ({ date, prayer: {}, quran: { from: place, to: place, reflection: '' }, azkar, habits: {}, sadaqah: { kind: null, birr: '', own: '' }, book: { read: false, page: '' }, grateful: '' })
const bring = async (p, file) => {
  await p.locator('footer button').nth(4).click(); await p.locator('input[type=file]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) })
  await p.locator('.found .solid').click(); await p.getByText('Your pages are back').waitFor(); await home(p)
}

const parts = {
  async tapping() {
    const p = await on('tapper'); ok('the card starts with the first list', await has(card(p, 2), '0 of 1,000')); await open(p)
    await soon('the first eight, with their numbers', async () => await list(p), FIRST.map((x, i) => `${x} 0 / ${i === 4 || i === 5 ? 200 : 100}`))
    ok('one ring each, in the same order', (await rings(p)).every((x, i) => FIRST[i].startsWith(x.replace('…', ''))) && (await rings(p)).length === 8, await rings(p))
    ok('a long name is cut', /…$/.test((await rings(p))[7]) && await p.locator('.ring-name').evaluateAll((all) => all.every((x) => x.getComputedTextLength() <= 181)))
    ok('no Undo before a tap', await button(p, 'Undo').count() === 0)
    ok('a tap adds 100', await tap(p, 'Astaghfirullah', '100 / 200')); await until('half', async () => await gold(p, 'Astaghfirullah', 10) === 0.5); await soon('half is half gold', async () => await gold(p, 'Astaghfirullah', 10), 0.5)
    ok('the goal is reached', await tap(p, 'Astaghfirullah', '✓ 200 / 200')); await until('full', async () => await gold(p, 'Astaghfirullah', 10) === 1); await soon('and full gold, only on this day', async () => await golds(p, 'Astaghfirullah', [9, 10, 11]), [0, 1, 0])
    ok('a tap on a finished one takes the tick away', await tap(p, 'Astaghfirullah', /[^✓] ?0 \/ 200/) && await row(p, 'Astaghfirullah').locator('.done').count() === 0); await soon('and its gold', async () => [await gold(p, 'Astaghfirullah', 10), await total(p)], [0, 'Today: 0 of 1,000'])
    await button(p, 'Undo').click(); ok('Undo brings the whole count back', await has(row(p, 'Astaghfirullah'), '✓ 200 / 200') && await total(p) === 'Today: 200 of 1,000')
    await set(p); await add(p, 'Short', '33'); await add(p, 'Long', '250'); await button(p, 'Save').dblclick(); await form(p).waitFor({ state: 'detached' }); eq('two quick taps on Save add each once', [await p.locator('.zikr').count(), (await rings(p)).length, (await rows(p, 'azkar')).length], [10, 10, 2])
    ok('a goal of 33 takes 33', await tap(p, 'Short', '✓ 33 / 33')); const steps = []; for (const n of [100, 200, 250]) steps.push(await tap(p, 'Long', `${n} / 250`)); eq('a goal of 250 takes 100, 100, 50', steps, [true, true, true])
    await soon('the total is the sum of the own numbers', async () => await total(p), 'Today: 483 of 1,283'); await soon('the center has the month', async () => await center(p), '483')
    // Undo
    await p.reload(); await p.locator('.zikr').first().waitFor(); ok('Undo waits after a refresh', await has(p.locator('.undo'), 'Undo')); await button(p, 'Undo').click(); ok('it takes back the last tap', await has(row(p, 'Long'), '200 / 250') && await total(p) === 'Today: 433 of 1,283')
    await button(p, 'Undo').dblclick(); ok('and the ones before it', await has(row(p, 'Long'), '0 / 250')); await button(p, 'Undo').click(); ok('also of another dhikr', await has(row(p, 'Short'), '0 / 33')); await button(p, 'Undo').click(); await button(p, 'Undo').click(); await soon('back to the start of the day', async () => [await total(p), await center(p)], ['Today: 0 of 1,283', '0'])
    await p.locator('.undo').waitFor({ state: 'detached' }); ok('and then it is gone', true)
    // Very quick taps on several, then all of them back, newest first
    await p.evaluate(() => { const all = document.querySelectorAll('.zikr'); for (const i of [0, 4, 9, 4, 0, 9]) all[i].click() }); await soon('quick taps all count', () => total(p), 'Today: 400 of 1,283'); const back = []; for (const n of [300, 400, 300, 200, 100, 0]) { await button(p, 'Undo').click(); back.push(await has(p.locator('.today-total'), `Today: ${n} of`)) } eq('and are taken back one by one', back, Array(6).fill(true)); await p.locator('.undo').waitFor({ state: 'detached' })
    await tap(p, 'Astaghfirullah', '100 / 200'); await tap(p, 'Astaghfirullah', '200 / 200'); await tap(p, 'Short', '33 / 33'); for (const n of [100, 200, 250]) await tap(p, 'Long', `${n} / 250`)
    await home(p); ok('the card on the first page follows', await has(card(p, 2), '483 of 1,283'))
    const x = await stored(p, '2026-12-10'), ids = Object.fromEntries((await rows(p, 'azkar')).map((z) => [z.text, z.uid])); eq('a count is saved with its goal', [x.azkar[ids.Long], x.goals[ids.Long], x.azkar[ids.Short], x.goals[ids.Short], x.goals.astaghfirullah], [250, 250, 33, 33, 200])
    await go(p, '2026-12-11T00:00:10'); await open(p); await soon('a new day is empty, with the same list and without Undo', async () => [await total(p), await p.locator('.zikr').count(), await button(p, 'Undo').count(), await gold(p, 'Long', 10)], ['Today: 0 of 1,283', 10, 0, 1])
  },

  // A goal, a name, a new and a removed dhikr in the middle of a month, and what that does to old days and months
  async changing() {
    const p = await on('changer', '2026-11-20T10:00'); await open(p); await tap(p, 'Salawat', '100 / 200'); await tap(p, 'Allahu Akbar', '100 / 100')
    await go(p, '2026-12-09T10:00'); await open(p); await tap(p, 'Salawat', '100 / 200'); await tap(p, 'Allahu Akbar', '100 / 100'); await tap(p, 'SubhanAllah', '100 / 100')
    await go(p, '2026-12-10T10:00'); await open(p); await tap(p, 'Salawat', '100 / 200')
    await set(p); eq('the form has the list', await names(p), FIRST)
    // The circle follows while editing, and Cancel puts it back
    await goal(p, 'Salawat', '100'); await rename(p, 'SubhanAllah', 'Tasbih'); await add(p, 'Hasbunallah'); await drop(p, 'Allahu Akbar')
    await until('the circle follows', async () => (await rings(p)).length === 8 && (await rings(p))[0] === 'Tasbih')
    await soon('the preview', async () => [await rings(p).then((r) => [r[0], r[1], r.at(-1)]), await golds(p, 'Salawat', [9, 10]), await total(p), await center(p)], [['Tasbih', 'Alhamdulillah', 'Hasbunallah'], [0.5, 1], 'Today: 100 of 900', '400'])
    eq('nothing is stored yet', (await rows(p, 'azkar')).length, 0)
    await button(p, 'Cancel').click(); await form(p).waitFor({ state: 'detached' }); await soon('Cancel puts everything back', async () => [(await rings(p)).slice(0, 3), await golds(p, 'Salawat', [9, 10]), await total(p), (await rows(p, 'azkar')).length], [FIRST.slice(0, 3), [0.5, 0.5], 'Today: 100 of 1,000', 0])
    // A goal
    await set(p); await goal(p, 'Salawat', '100'); await save(p); ok('a smaller goal counts from today', await has(row(p, 'Salawat'), '✓ 100 / 100') && await total(p) === 'Today: 100 of 900'); await soon('older days keep theirs', async () => await golds(p, 'Salawat', [9, 10]), [0.5, 1]); eq('today’s count has the new goal with it', (await stored(p, '2026-12-10')).goals.salawat, 100)
    await set(p); await goal(p, 'Salawat', '400'); await save(p); ok('a bigger one too', await has(row(p, 'Salawat'), '100 / 400')); await soon('the box follows', async () => await golds(p, 'Salawat', [9, 10]), [0.5, 0.25])
    // A name
    await set(p); await rename(p, 'SubhanAllah', 'Tasbih'); await save(p); await soon('a new name keeps the history', async () => [(await rings(p))[0], await gold(p, 'Tasbih', 9), await row(p, 'Tasbih').count()], ['Tasbih', 1, 1])
    // A new one
    await set(p); await add(p, 'Hasbunallah', '50'); await save(p); await soon('a new dhikr has empty days before', async () => [(await rings(p)).at(-1), await golds(p, 'Hasbunallah', [8, 9, 10])], ['Hasbunallah', [0, 0, 0]]); await tap(p, 'Hasbunallah', '✓ 50 / 50')
    // Removing asks
    await tap(p, 'Allahu Akbar', '100 / 100'); await set(p); await button(p, 'Remove Allahu Akbar').click(); await p.getByText('Remove Allahu Akbar?').waitFor(); await form(p).locator('.sure .link').click(); eq('removing can be called off', (await names(p)).includes('Allahu Akbar'), true)
    const before = await center(p); await drop(p, 'Allahu Akbar'); await save(p); await soon('removed: no row, no ring, not in today’s line', async () => [await row(p, 'Allahu Akbar').count(), await gold(p, 'Allahu Akbar', 9), await total(p)], [0, 'no ring', 'Today: 150 of 1,150']); await soon('the month keeps its counts', async () => await center(p), before)
    await home(p); await p.locator('footer button').nth(2).click(); const azkar = p.locator('.total-row').filter({ hasText: 'Azkar' }).locator('.number'); ok('and so do the totals', await has(azkar, '550')); await soon('the circle there has no ring for it', async () => [await gold(p, 'Allahu Akbar', 9), await gold(p, 'Tasbih', 9)], ['no ring', 1])
    await button(p, 'Previous').click(); await until('November', async () => await center(p) === '200'); await soon('an older month keeps its ring and its list', async () => [await gold(p, 'Allahu Akbar', 20), await gold(p, 'Hasbunallah', 20), await gold(p, 'Salawat', 20), (await rings(p)).length], [1, 'no ring', 0.5, 8]); await button(p, 'Year').click(); ok('the year has all of them', await has(azkar, '750'))
    // An old day opens with its own list
    await go(p, '2026-12-11T10:00'); await p.locator('footer button').first().click(); await p.locator('.date').nth(8).click(); await open(p); await soon('an old day keeps its list and goals', async () => [await total(p), await row(p, 'Allahu Akbar').count(), await row(p, 'Hasbunallah').count(), await row(p, 'Salawat').innerText().then((x) => x.replace(/\s+/g, ' ')), await button(p, 'Set my azkar').count()], ['This day: 300 of 1,000', 1, 0, 'Salawat 100 / 200', 0])
    ok('it can still be filled, with the goal of then', await tap(p, 'Salawat', '✓ 200 / 200') && await has(p.locator('.undo'), 'Undo')); await button(p, 'Undo').click(); ok('and undone', await has(row(p, 'Salawat'), '100 / 200'))
    // A new month
    await go(p, '2027-01-01T08:00'); await open(p); await soon('a new month starts empty, with the list as it is now', async () => [await total(p), await center(p), await p.locator('.circle .month').textContent(), (await rings(p)).length, await p.locator('.cell-done').count()], ['Today: 0 of 1,150', '0', 'January', 8, 0])
    ok('nothing was lost', (await stored(p, '2026-12-09')).azkar.allahuakbar === 100 && (await stored(p, '2026-11-20')).azkar.allahuakbar === 100)
  },

  async rules() {
    const p = await on('strict'); await open(p); await set(p); const needs = p.getByText('Each dhikr needs a name and a whole number above 0.')
    await rename(p, 'Salawat', '  '); await button(p, 'Save').click(); await needs.waitFor(); ok('a name is needed, and it shows where', await p.locator('.dhikr').nth(5).locator('input').first().evaluate((e) => e === document.activeElement)); await p.locator('.dhikr').nth(5).locator('input').first().fill('Salawat'); ok('the message goes', await needs.count() === 0)
    for (const n of ['0', '']) { await goal(p, 'Salawat', n); await button(p, 'Save').click(); await needs.waitFor(); ok(`refused: "${n}"`, await (await line(p, 'Salawat')).locator('[type=number]').evaluate((e) => e === document.activeElement)) }
    await (await line(p, 'Salawat')).locator('[type=number]').pressSequentially('-1.5e'); eq('only digits can be typed', await (await line(p, 'Salawat')).locator('[type=number]').inputValue(), '15'); await goal(p, 'Salawat', '200')
    for (const n of [9, 10, 11, 12]) await add(p, `Dhikr ${n}`, '10'); ok('12 at most', await p.getByText('You can have up to 12 azkar.').isVisible() && await button(p, '+ Add a dhikr').count() === 0)
    // Closing the app or an update in the middle
    await p.waitForTimeout(150); await p.reload(); await form(p).waitFor(); await soon('what was typed waits after a refresh', async () => [(await names(p)).at(-1), (await rings(p)).length, (await rows(p, 'azkar')).length], ['Dhikr 12', 12, 0]); await save(p); await soon('12 rings', async () => [(await rings(p)).length, await p.locator('.zikr').count()], [12, 12])
    await p.reload(); await p.locator('.zikr').first().waitFor(); await p.waitForTimeout(150); await soon('saved for good, and the form is closed', async () => [await p.locator('.zikr').count(), await form(p).count(), await total(p)], [12, 0, 'Today: 0 of 1,040'])
    await set(p); for (const name of (await names(p)).slice(1)) await drop(p, name); ok('the last one cannot be removed', await button(p, 'Remove SubhanAllah').isDisabled()); await save(p); await soon('one ring', async () => [await rings(p), await total(p)], [['SubhanAllah'], 'Today: 0 of 100'])
    await tap(p, 'SubhanAllah', '✓ 100 / 100'); await soon('it works alone', async () => await gold(p, 'SubhanAllah', 10), 1)
  },

  // Names, small phones, and both languages
  async sizes() {
    for (const [language, width] of [['en', 320], ['am', 320], ['en', 740]]) {
      const c = await b.newContext({ viewport: { width, height: 640 } }); await c.addInitScript((l) => { if (!localStorage.language) localStorage.language = l }, language); await c.addCookies([{ name: 'person', value: `size${language}${width}`, url: GOOGLE }])
      const p = await c.newPage(); p.setDefaultTimeout(12_000); await p.goto(U); await signIn(p); await open(p); const bad = [], fits = async (n) => { if (!await wide(p)) bad.push(n) }; await fits('list')
      if (language === 'am') ok('the first names are in the app’s language', (await rings(p))[0] === 'ሱብሓነላህ')
      await p.locator('.ends .link').first().click(); await fits('form'); for (const name of ['سُبْحَانَ اللهِ وَبِحَمْدِهِ سُبْحَانَ اللهِ الْعَظِيمِ وَأَسْتَغْفِرُ اللهَ', 'Averylongnamewithoutanyspaceinitsoitcannotbreak', 'ላ ኢላሃ ኢለላህ', 'A']) { await p.locator('.my-azkar > .link').click(); await p.locator('.dhikr').last().locator('input').first().fill(name); await p.locator('.dhikr').last().locator('[type=number]').fill('999999') }
      await p.locator('.dhikr button').first().click(); await fits('asking'); await p.locator('.sure .link').click(); await p.locator('.my-azkar .solid').click(); await p.locator('.zikr').nth(11).waitFor(); await fits('12 rows')
      const inside = await p.locator('.ring-name').evaluateAll((all) => all.every((x) => { const a = x.getBoundingClientRect(), o = x.ownerSVGElement.getBoundingClientRect(); return a.left >= o.left && a.right <= o.left + o.width / 2 })), touch = await p.locator('.zikr, .ends .link').evaluateAll((all) => all.every((x) => x.offsetHeight >= 44))
      ok(`everything fits ${width} ${language}`, !bad.length && inside && touch, [bad, inside, touch]); await c.close()
    }
  },

  // On a computer the page is as wide as the header, with room between the list and the circle
  async computer() {
    const p = await on('desk', '2026-12-10T10:00', 1366), box = (s) => p.locator(s).first().boundingBox().then((r) => [Math.round(r.x), Math.round(r.width)])
    const look = async () => { const [list, circle] = [await box('.beside > :first-child'), await box('.circle')]; return { paper: await box('.paper'), header: await box('header'), gap: circle[0] - list[0] - list[1], fits: await wide(p) } }
    await open(p); await tap(p, FIRST[7], '✓ 100 / 100'); for (const width of [1024, 1366, 1920]) { await p.setViewportSize({ width, height: 860 }); await p.waitForTimeout(100); const x = await look(); eq(`as wide as the header, ${width}`, [x.paper, x.gap, x.fits], [x.header, 84, true]) }
    ok('the longest of the first names is on one line', await p.getByText(FIRST[7], { exact: true }).evaluate((e) => e.offsetHeight < 30)); await set(p); eq('the form is as wide', await box('.paper'), await box('header')); await button(p, 'Cancel').click()
    await p.setViewportSize({ width: 740, height: 860 }); await p.waitForTimeout(100); eq('a tablet stays as it was', (await look()).gap, 34); await p.setViewportSize({ width: 1366, height: 860 }); await home(p); await p.locator('footer button').nth(2).click(); await p.locator('.circle').waitFor(); eq('Totals too', (await box('.paper'))[1], 880)
  },

  async devices() {
    const phone = await on('two'), laptop = await on('two'), both = [phone, laptop], offline = (x) => Promise.all(both.map((p) => p.context().setOffline(x)))
    await open(phone); await open(laptop); await set(phone); await goal(phone, 'Salawat', '300'); await add(phone, 'From the phone', '10'); await save(phone); await tap(phone, 'From the phone', '10 / 10'); await meet(phone, laptop)
    ok('the list and its counts reach the other device', await has(row(laptop, 'Salawat'), '0 / 300') && await has(row(laptop, 'From the phone'), '✓ 10 / 10')); await soon('also the circle', async () => await gold(laptop, 'From the phone', 10), 1)
    await offline(true); await set(phone); await rename(phone, 'Salawat', 'Salat ala Nabi'); await add(phone, 'New here', '20'); await save(phone); await tap(phone, 'New here', '20 / 20')
    await set(laptop); await goal(laptop, 'Salawat', '500'); await add(laptop, 'New there', '30'); await drop(laptop, 'Alhamdulillah'); await save(laptop); await offline(false); await meet(phone, laptop)
    const want = ['SubhanAllah', 'Allahu Akbar', 'La ilaha illallah', 'Astaghfirullah', 'Salat ala Nabi', 'SubhanAllahi wa bihamdihi', 'La hawla wa la quwwata illa billah', 'From the phone', 'New here', 'New there']
    const seen = async (p) => (await list(p)).map((x) => x.replace(/ (✓ )?[\d,]+ \/ [\d,]+$/, '')).sort(); await until('both meet', async () => (await seen(laptop)).length === 10 && (await seen(phone)).length === 10); eq('changes from both stay', [await seen(phone), await seen(laptop)], [[...want].sort(), [...want].sort()])
    ok('a name from one and a goal from the other', await has(row(laptop, 'Salat ala Nabi'), '/ 500') && await has(row(phone, 'Salat ala Nabi'), '/ 500') && await has(row(laptop, 'New here'), '20 / 20'))
    // Something arrives while the form is open: it is not lost, and not undone by Save
    await set(laptop); await rename(laptop, 'SubhanAllah', 'Mine'); await set(phone); await add(phone, 'Came late', '5'); await goal(phone, 'Astaghfirullah', '70'); await save(phone); await meet(phone, laptop); ok('the open form takes it in', (await names(laptop)).includes('Came late') && (await names(laptop)).includes('Mine')); await save(laptop); ok('Save keeps it', await has(row(laptop, 'Came late'), '/ 5') && await has(row(laptop, 'Astaghfirullah'), '/ 70') && await row(laptop, 'Mine').count() === 1)
    await meet(phone, laptop); await tap(phone, 'Mine', '100 / 100'); await meet(phone, laptop); await button(phone, 'Undo').click(); await phone.waitForTimeout(100); await meet(phone, laptop); ok('Undo reaches the other device', await has(row(laptop, 'Mine'), '0 / 100') && await button(laptop, 'Undo').count() === 0)
  },

  async backup() {
    const p = await on('keeper'); await bring(p, { app: 'li-ruhi', version: 1, savedAt: '2026-12-01T08:00:00.000Z', todos: [], duas: [], books: [], days: [day('2026-12-02', { salawat: 100, subhanallah: 100, mystery: 40 })] })
    await open(p); await soon('an old file: its counts find their rings', async () => [await gold(p, 'Salawat', 2), await gold(p, 'SubhanAllah', 2), (await rings(p)).length], [0.5, 1, 8]); await soon('a count nobody can name stays in the totals only', async () => await center(p), '240')
    await set(p); await rename(p, 'Salawat', 'Renamed'); await goal(p, 'Renamed', '50'); await add(p, 'Own one', '40'); await drop(p, 'Alhamdulillah'); await save(p); await tap(p, 'Own one', '40 / 40'); await home(p)
    await p.locator('footer button').nth(4).click(); const [file] = await Promise.all([p.waitForEvent('download'), p.getByText('Export backup').click()]), saved = JSON.parse(fs.readFileSync(await file.path()))
    eq('the file has the list', saved.azkar.map((z) => [z.text, z.removed]).sort(), [['', '2026-12-10'], ['Own one', ''], ['Renamed', '']].sort())
    const q = await on('mover'); await bring(q, saved); await open(q); const view = async (x) => [await list(x), await rings(x), await golds(x, 'Renamed', [2, 10]), await gold(x, 'Own one', 10), await center(x)]; await home(p); await open(p); await soon('it opens the same elsewhere', async () => await view(q), await view(p))
    await set(q); await goal(q, 'Renamed', '60'); await add(q, 'Later'); await save(q); await home(q); saved.azkar.push({ uid: 'bad one!', text: 'x', goals: { x: 1 } }, { uid: 'nameless', goals: { '': 5 } }, 'x'); await bring(q, saved); await open(q); eq('bringing it in again removes nothing', [await row(q, 'Later').count(), await row(q, 'Own one').count(), await q.locator('.zikr').count()], [1, 1, 9]); ok('nor changes a newer goal', await has(row(q, 'Renamed'), '/ 60'))
  },

  // From the version that is live today (database 4), with counts from before and a list that a newer device had already sent
  async update() {
    const old = [day('2026-12-03', { subhanallah: 100, salawat: 100 }), day('2026-12-10', { astaghfirullah: 200, lahawla: 100 })]
    const p = await device('older', async (x) => { await at('2026-12-10T10:00')(x); await x.evaluate((days) => new Promise((ready) => {
      const request = indexedDB.open('li-ruhi', 40)
      request.onupgradeneeded = () => {
        const base = request.result; base.createObjectStore('days', { keyPath: 'date' })
        for (const name of ['todos', 'duas', 'books']) { const s = base.createObjectStore(name, { keyPath: 'id', autoIncrement: true }); s.createIndex('uid', 'uid', { unique: true }); s.createIndex('at', 'at') }
        for (const [name, keyPath] of [['meta', 'key'], ['copies', 'at'], ['outbox', 'key'], ['synced', 'key']]) base.createObjectStore(name, { keyPath })
        for (const d of days) { request.transaction.objectStore('days').put(d); request.transaction.objectStore('outbox').put({ key: `day:${d.date}` }) }
        request.transaction.objectStore('synced').put({ key: 'azkar:n1', rev: 1, data: JSON.stringify({ at: 1798000000000, text: 'From a newer device', goals: { '2026-12-05': 60 }, removed: '' }) })
      }
      request.onsuccess = () => { request.result.close(); ready() }
    }), old) })
    eq('the old counts are all there', await Promise.all(old.map(async (d) => (await stored(p, d.date)).azkar)), old.map((d) => d.azkar)); ok('the card shows them', await has(card(p, 2), '300 of 1,060')); await open(p)
    await soon('in their rings, with the goals of then', async () => [await gold(p, 'SubhanAllah', 3), await gold(p, 'Salawat', 3), await gold(p, 'Astaghfirullah', 10), await gold(p, 'La hawla', 10), await center(p)], [1, 0.5, 1, 1, '500'])
    ok('a list that came early is not lost', await row(p, 'From a newer device').count() === 1); await set(p); await goal(p, 'Salawat', '50'); await save(p); await soon('a new number leaves the old day alone', async () => await gold(p, 'Salawat', 3), 0.5); await settled(p)
    const q = await on('older'); await open(q); await soon('the same on a new device, without what only the first one had seen', async () => [await list(q), await gold(q, 'Salawat', 3)], [(await list(p)).slice(0, 8), 0.5])
  },
}
await runAll(parts)
