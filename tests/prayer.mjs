// The Prayer page: times, the frame, midnight, location given, refused and offline, settings, past days, small phones, and that the place stays here.
import fs from 'fs'
import { chromium } from 'playwright-core'
import { b, card, eq, GOOGLE, home, ok, rows, runAll, signIn, U } from './devices.mjs'

const S = process.argv[4], ADDIS = { latitude: 9.0301, longitude: 38.7402 }
const at = (time, day = '2026-12-29', zone = '+03:00') => new Date(`${day}T${time}${zone}`)
const open = async ({ time = at('10:00'), spot = ADDIS, zone = 'Africa/Addis_Ababa', width = 390, language = 'en' } = {}) => {
  const c = await b.newContext({ viewport: { width, height: 844 }, timezoneId: zone, acceptDownloads: true, ...(spot && { geolocation: spot, permissions: ['geolocation'] }) })
  await c.addInitScript((l) => { if (!localStorage.language) localStorage.language = l }, language)
  await c.addCookies([{ name: 'person', value: 'w' + Math.random().toString(36).slice(2), url: GOOGLE }])
  const p = await c.newPage(); p.setDefaultTimeout(12_000); p.on('pageerror', (e) => ok('page error', false, e.message))
  await p.clock.setFixedTime(time); await p.goto(U); await signIn(p); await card(p, 0).click(); await p.waitForSelector('.prayer')
  return p
}
const pin = (p) => p.locator('.place'), city = (p) => pin(p).innerText()
const locate = async (p, name) => { await pin(p).click(); await pin(p).filter({ hasText: name }).waitFor(); await p.locator('.at').first().waitFor() }
const times = async (p) => (await p.locator('.at').allInnerTexts()).map((x) => x.replace(/\s/g, ' '))
const frame = async (p) => (await p.locator('.prayer [aria-current]').evaluateAll((all) => all.map((r) => r.querySelector('th').firstChild.textContent))).join('+')
const next = async (p) => (await p.locator('.next-prayer').allInnerTexts()).join('+')
const go = async (p, time) => { await p.clock.setFixedTime(time); await p.evaluate(() => { dispatchEvent(new Event('focus')); return new Promise((r) => setTimeout(r, 60)) }) }
const typed = async (p, words) => { await p.getByRole('searchbox').fill(words); return p.locator('.cities li').allInnerTexts() }
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth)

const parts = {
  // Every change of the day in Addis Ababa, a minute before and right on it
  async day() {
    const p = await open(); eq('before a location: no times, and nothing asked', [await city(p), await times(p), await next(p), await frame(p), await p.locator('.cities').count()], ['Set my location', [], '', '', 0])
    await locate(p, 'Addis Ababa'); eq('the times', await times(p), ['5:24 AM', '12:28 PM', '3:47 PM', '6:15 PM', '7:26 PM'])
    const want = [
      ['00:00:00', '', 'Fajr in 5 h 24 min'], ['05:23:59', '', 'Fajr in 1 min'], ['05:24:00', 'Fajr', 'Dhuhr in 7 h 4 min'], ['06:38:59', 'Fajr', 'Dhuhr in 5 h 50 min'], ['06:39:00', '', 'Dhuhr in 5 h 49 min'],
      ['11:28:00', '', 'Dhuhr in 1 h'], ['12:27:59', '', 'Dhuhr in 1 min'], ['12:28:00', 'Dhuhr', 'Asr in 3 h 19 min'], ['15:46:59', 'Dhuhr', 'Asr in 1 min'], ['15:47:00', 'Asr', 'Maghrib in 2 h 28 min'],
      ['18:14:59', 'Asr', 'Maghrib in 1 min'], ['18:15:00', 'Maghrib', 'Isha in 1 h 11 min'], ['19:25:59', 'Maghrib', 'Isha in 1 min'], ['19:26:00', 'Isha', 'Fajr in 9 h 58 min'], ['23:59:59', 'Isha', 'Fajr in 5 h 25 min']]
    for (const [time, row, words] of want) { await go(p, at(time)); eq(`at ${time}`, [await frame(p), await next(p)], [row, words]) }
    ok('nothing is ever ticked by itself', await p.locator('[aria-checked=true]').count() === 0 && !(await rows(p, 'days')).length)
    await p.getByRole('checkbox', { name: 'Fajr Khushoo' }).click(); ok('any prayer can be ticked at any time', await p.locator('[aria-checked=true]').count() === 1)
    // Midnight, with the page left open and untouched
    await p.clock.setFixedTime(at('00:00:00', '2026-12-30')); await p.getByText('Wednesday 30 December').waitFor({ timeout: 2500 }); await p.waitForTimeout(100)
    eq('at midnight: a new page, no frame, still counting', [await frame(p), await next(p), await p.locator('[aria-checked=true]').count(), await city(p)], ['', 'Fajr in 5 h 24 min', 0, 'Addis Ababa'])
    await p.clock.setFixedTime(at('05:24:00', '2026-12-30')); await p.locator('.prayer [aria-current]').waitFor({ timeout: 2500 }); eq('the frame moves without a touch', await frame(p), 'Fajr')
    await go(p, at('10:00', '2027-06-21')); await p.getByText('Monday 21 June').waitFor(); const june = await times(p); ok('other times on another day', june[0] !== '5:24 AM' && june.length === 5, june)
    // A past day
    await home(p); await go(p, at('19:30', '2026-12-30')); await p.locator('footer button').nth(1).click(); await p.locator('.week tbody tr').nth(5).click(); await card(p, 0).click(); await p.locator('.at').first().waitFor()
    eq('a past day: its times and ticks, no frame, no countdown', [await times(p), await frame(p), await next(p), await p.locator('[aria-checked=true]').count()], [['5:24 AM', '12:28 PM', '3:47 PM', '6:15 PM', '7:26 PM'], '', '', 1])
  },

  async refused() {
    const p = await open({ spot: null }); await pin(p).click(); await p.getByText('Please choose a city').waitFor(); await p.locator('.cities li').first().waitFor()
    const first = await p.locator('.cities li').allInnerTexts(); ok('refused: a list, with the cities of this clock first', first.slice(0, 60).every((x) => x.includes('Ethiopia')) && first.some((x) => x.includes('Addis Ababa')) && first.at(-1) === 'Search to see more cities.', first.slice(0, 3)); ok('no times without a place', !(await times(p)).length)
    ok('search, also in Amharic and without accents', (await typed(p, 'makk'))[0].includes('Saudi Arabia') && (await typed(p, 'ደሴ')).length === 1 && (await typed(p, 'ሃዋሳ'))[0]?.includes('Hawassa') && (await typed(p, 'ሀረር'))[0]?.includes('Harar') && (await typed(p, 'sao paulo'))[0].includes('São Paulo') && (await typed(p, 'jeru'))[0].trim() === 'Jerusalem')
    eq('a city that is not there', await typed(p, 'qqqq'), ['No city found. Try a bigger city near you.'])
    await p.getByRole('button', { name: 'Cancel' }).click(); ok('Cancel', await p.locator('.cities').count() === 0 && await city(p) === 'Set my location')
    await pin(p).click(); await typed(p, 'jimma'); await p.locator('.cities button').first().click(); await p.locator('.at').first().waitFor(); eq('a chosen city', [await city(p), await p.locator('.cities').count(), await next(p) !== ''], ['Jimma', 0, true])
    await p.reload(); await p.locator('.at').first().waitFor(); ok('is remembered', await city(p) === 'Jimma')
    await pin(p).click(); await p.locator('.cities').waitFor(); ok('refused again: the city stays', await city(p) === 'Jimma' && (await times(p)).length === 5)
    // On the clock of the chosen city
    await typed(p, 'london'); await p.locator('.cities button', { hasText: 'UK' }).first().click(); await go(p, at('12:30', '2026-12-29', 'Z')); const t = await times(p); ok('a city elsewhere has its own clock', t[1].startsWith('12:0') && t[3].startsWith('3:5') && await frame(p) === 'Dhuhr', t)
    // Now it is allowed
    await p.context().grantPermissions(['geolocation']); await p.context().setGeolocation({ latitude: 11.6, longitude: 37.38 }); await locate(p, 'Bahir Dar'); ok('allowed later: the real place', true)
    await p.context().setGeolocation({ latitude: 6.9, longitude: 45.9 }); await locate(p, 'My location'); ok('no city near', (await times(p)).length === 5)
  },

  async offline() {
    const dir = `${S}/prayer-${Date.now()}`, start = () => chromium.launchPersistentContext(dir, { executablePath: '/usr/bin/google-chrome', viewport: { width: 390, height: 844 }, timezoneId: 'Africa/Addis_Ababa', geolocation: ADDIS, permissions: ['geolocation'] })
    let c = await start(), p = c.pages()[0]; await c.addCookies([{ name: 'person', value: 'offline', url: GOOGLE }]); await p.goto(U); await signIn(p); await p.evaluate(() => navigator.serviceWorker.ready); await card(p, 0).click(); await locate(p, 'Addis Ababa'); await p.waitForTimeout(150); await c.close()
    c = await start(); p = c.pages()[0]; await c.setOffline(true); await p.clock.setFixedTime(at('05:25', '2026-12-31')); await p.goto(U); await card(p, 0).click(); await p.locator('.at').first().waitFor()
    eq('offline, two days later', [(await times(p))[0], (await times(p))[1], await frame(p), await city(p)], ['5:25 AM', '12:29 PM', 'Fajr', 'Addis Ababa'])
    await c.setGeolocation({ latitude: 7.68, longitude: 36.83 }); await locate(p, 'Jimma'); ok('offline: a new place with its name', true)
    await c.clearPermissions(); await pin(p).click(); await p.locator('.cities li').first().waitFor(); ok('offline: the list of cities', (await typed(p, 'harar'))[0].includes('Ethiopia')); await c.close(); fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  },

  async settings() {
    const p = await open(); await locate(p, 'Addis Ababa'); const link = p.getByRole('button', { name: 'Prayer time settings' }); await link.click()
    await p.getByRole('checkbox', { name: 'Hanafi Asr' }).click(); eq('Hanafi Asr', (await times(p))[2], '4:38 PM')
    await p.getByLabel('Calculation method').selectOption({ label: 'Umm al-Qura, Makkah' }); const makkah = await times(p); ok('another method', makkah[4] === '7:45 PM' && makkah[3] === '6:15 PM', makkah); await p.getByLabel('Calculation method').selectOption('MuslimWorldLeague')
    for (let i = 0; i < 3; i++) await p.getByRole('button', { name: 'Fajr 1 minute later' }).click(); for (let i = 0; i < 2; i++) await p.getByRole('button', { name: 'Isha 1 minute earlier' }).click()
    eq('minutes added and taken off', [await times(p), (await p.locator('.adjust .number').allInnerTexts()).join()], [['5:27 AM', '12:28 PM', '4:38 PM', '6:15 PM', '7:24 PM'], '+3 min,0 min,0 min,0 min,−2 min'])
    await go(p, at('05:25')); ok('the frame follows them', await frame(p) === '' && await next(p) === 'Fajr in 2 min'); await p.reload(); await p.locator('.at').first().waitFor(); eq('kept', (await times(p))[0], '5:27 AM')
    await link.click(); for (let i = 0; i < 27; i++) await p.getByRole('button', { name: 'Fajr 1 minute later' }).click(); ok('30 minutes at most', await p.getByRole('button', { name: 'Fajr 1 minute later' }).isDisabled())
    for (const m of await p.getByLabel('Calculation method').locator('option').evaluateAll((all) => all.map((o) => o.value))) { await p.getByLabel('Calculation method').selectOption(m); if ((await times(p)).some((x) => !/^\d+:\d\d [AP]M$/.test(x))) ok(`method ${m}`, false, await times(p)) } ok('every method gives times', true)
  },

  // Where the sun does not keep to the calendar
  async places() {
    const check = async (name, spot, zone, time, day) => { const p = await open({ time, spot, zone }); await pin(p).click(); await p.locator('.at').first().waitFor(); const found = await times(p); return [p, found, await frame(p), await next(p), name] }
    const [[, oslo], [, tromso], [apia, samoa, row], [zurich, july]] = await Promise.all([
      check('Oslo', { latitude: 59.91, longitude: 10.75 }, 'Europe/Oslo', at('12:00', '2027-06-21', '+02:00')), check('Tromso', { latitude: 69.65, longitude: 18.96 }, 'Europe/Oslo', at('12:00', '2027-06-21', '+02:00')),
      check('Apia', { latitude: -13.83, longitude: -171.77 }, 'Pacific/Apia', at('13:30', '2026-12-29', '+13:00')), check('Zurich', { latitude: 47.38, longitude: 8.54 }, 'Europe/Zurich', at('23:50', '2027-06-21', '+02:00'))])
    ok('Oslo in June', oslo.every((x) => /\d/.test(x)), oslo); ok('Tromso, where the sun does not set', tromso.every((x) => /\d/.test(x)), tromso)
    ok('Samoa, beside the date line', row === 'Dhuhr' && samoa[1].endsWith('PM'), [samoa, row]); await go(apia, at('00:30', '2026-12-29', '+13:00')); ok('and its night', await frame(apia) === '' && /^Fajr in [34] h/.test(await next(apia)), await next(apia))
    ok('Isha after midnight: Maghrib is still now', july[4].endsWith('AM') && await frame(zurich) === 'Maghrib' && (await next(zurich)).startsWith('Isha in'), [july, await frame(zurich), await next(zurich)])
    await go(zurich, at('00:05', '2027-06-22', '+02:00')); await zurich.getByText('Tuesday 22 June').waitFor(); await zurich.waitForTimeout(100); ok('and after midnight it still comes', (await next(zurich)).startsWith('Isha in') && await frame(zurich) === '', await next(zurich))
  },

  // The place stays on this device
  async private() {
    const sent = [], p = await open(); p.on('request', (r) => sent.push(r.url() + (r.postData() ?? ''))); await locate(p, 'Addis Ababa'); await p.getByRole('checkbox').first().click(); await p.waitForTimeout(3600)
    ok('ticks are sent, the place is not', sent.some((x) => x.includes('/api/sync')) && !sent.some((x) => /38\.7|9\.03|"lat"|Addis/.test(x)), sent.map((x) => x.slice(0, 200)))
    ok('and no other address is asked', sent.every((x) => x.startsWith(U)), sent.filter((x) => !x.startsWith(U))); const everything = JSON.stringify(await Promise.all(['days', 'meta', 'outbox', 'synced'].map((s) => rows(p, s)))); ok('it is not among the pages', !/38\.7|Addis/.test(everything))
    ok('about a kilometre is kept', await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('prayer-place')).map((k) => localStorage[k]).join()).then((x) => x.includes('9.03,') && x.includes('38.74,')))
    await home(p); await p.locator('footer button').nth(5).click(); const [file] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download my data' }).click()]); ok('not in the download', !/38\.7|Addis/.test(fs.readFileSync(await file.path(), 'utf8')))
    await p.getByRole('button', { name: 'Sign out' }).click(); await p.locator('.google').waitFor(); ok('signing out removes it', await p.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('prayer-place'))))
  },

  async sizes() {
    await Promise.all([[320, 'en'], [320, 'am'], [390, 'am'], [360, 'en'], [768, 'en'], [1280, 'am']].map(async ([width, language]) => {
      const p = await open({ width, language, time: at('19:30') }); await pin(p).click(); await p.locator('.at').first().waitFor(); const name = `${width} ${language}`
      const seen = await p.evaluate(() => { const lines = (e) => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)), cells = [...document.querySelectorAll('.prayer th, .prayer td')]; return [lines(document.querySelector('.next-prayer')), Math.max(...[...document.querySelectorAll('.at')].map(lines)), cells.every((c) => c.scrollWidth <= c.clientWidth + 2)] })
      ok(`fits ${name}`, await wide(p) <= width && seen.join() === '1,1,true', [await wide(p), seen]); await p.locator('.time-link').click(); await p.locator('.adjust').first().waitFor(); ok(`settings fit ${name}`, await wide(p) <= width)
      await p.context().clearPermissions(); await pin(p).click(); await p.locator('.cities li').first().waitFor(); ok(`cities fit ${name}`, await wide(p) <= width)
      if (language === 'am') ok(`Amharic ${name}`, /^ለፈጅር \d+ ሰዓት ከ\d+ ደቂቃ ይቀራል$/.test(await next(p)) && await city(p) === 'አዲስ አበባ', [await next(p), await city(p)])
    }))
  },
}
await runAll(parts)
