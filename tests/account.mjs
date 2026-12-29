// The privacy page, downloading everything, and deleting an account.
import { readFileSync } from 'node:fs'
import { add, b, card, device, eq, home, nudge, ok, page, rows, runAll, says, settled, signIn, tick, U, until, write } from './devices.mjs'

const settings = (p) => p.locator('footer button').nth(5).click()
const button = (p, name) => p.getByRole('button', { name, exact: true })
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth)
const key = async (p) => (await p.context().cookies(U)).find((x) => x.name === '__Host-session').value
const call = (path, method, session, more = {}) => fetch(U + path, { method, headers: { Origin: U.slice(0, -1), ...(session && { Cookie: `__Host-session=${session}` }), ...more.headers }, body: more.body })
const idOf = (p) => p.evaluate(() => JSON.parse(localStorage.account).id)

const parts = {
  async privacy() {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage()
    p.setDefaultTimeout(12_000)
    p.on('pageerror', (e) => ok('page error', false, e.message))
    await p.goto(U); await p.getByText('How your pages are kept').click(); await p.getByText('Who can read it').waitFor()
    ok('privacy opens before signing in', p.url() === U + 'privacy')
    for (const language of ['en', 'am']) {
      for (const width of [320, 390]) { await p.setViewportSize({ width, height: 800 }); ok(`privacy fits ${width} (${language})`, await wide(p) <= width, String(await wide(p))) }
      if (language === 'en') { await button(p, 'አማርኛ').click(); await p.getByText('ማን ማንበብ ይችላል').waitFor() } else { await button(p, 'English').click(); await p.getByText('Who can read it').waitFor() }
    }
    await p.getByText('← Back').click(); await p.waitForSelector('.google'); ok('and goes back', p.url() === U)
    await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForSelector('.google')
    await c.setOffline(true); await p.goto(U + 'privacy'); await p.getByText('Who can read it').waitFor(); ok('privacy opens without internet', true); await c.setOffline(false)
    const straight = await fetch(U + 'privacy', { redirect: 'manual' }); ok('its own address works for Google', straight.status === 200 && (await straight.text()).includes('id="root"'), straight.status)
    ok('other missing pages are still not found', (await fetch(U + 'nothing-here')).status === 404)
  },

  async download() {
    const p = await device('fatima'), other = await device('fatima')
    await tick(other, 0); await write(other, 5, 'For my family'); await settled(other)
    await add(p, 6, ['Call home']); await settings(p)
    await p.locator('a', { hasText: 'Privacy' }).click(); await p.getByText('Who can read it').waitFor(); await p.getByText('← Back').click(); await button(p, 'Download my data').waitFor(); ok('back from privacy to Settings', true)
    const [file] = await Promise.all([p.waitForEvent('download'), button(p, 'Download my data').click()])
    const path = await file.path(), data = JSON.parse(readFileSync(path, 'utf8'))
    await p.getByText('Done. The file is in your downloads.').waitFor()
    eq('the file has everything, also from the other device', [data.account.email, data.account.devicesSignedIn, data.days.length, data.days[0].grateful, data.todos[0].text, Date.now() - Date.parse(data.account.since) < 120_000], ['fatima@example.com', 2, 1, 'For my family', 'Call home', true])
    await home(p); await p.locator('footer button').nth(4).click(); await p.locator('input[type=file]').setInputFiles(path); await p.getByText('This backup has 1 day, 1 task, 0 duas and 0 books.').waitFor(); ok('Backup can open it again', true)
    await home(p); await p.context().setOffline(true); await settings(p); await button(p, 'Download my data').click(); await p.getByText('Something went wrong').waitFor(); ok('says so without internet', true)
  },

  async delete() {
    const phone = await device('khalid'), laptop = await device('khalid'), friend = await device('maryam')
    await tick(phone, 0); await write(phone, 5, 'My words'); await settled(phone); await settled(laptop); await tick(friend, 3); await settled(friend)
    const [keyPhone, keyLaptop, id] = [await key(phone), await key(laptop), await idOf(phone)]
    eq('refused: another site, not signed in, another account', [
      (await call('api/account', 'DELETE', keyPhone, { headers: { Origin: 'https://evil.example' }, body: JSON.stringify({ account: id }) })).status,
      (await call('api/account', 'DELETE', '', { body: JSON.stringify({ account: id }) })).status,
      (await call('api/account', 'DELETE', await key(friend), { body: JSON.stringify({ account: id }) })).status,
      (await call('api/account', 'DELETE', keyPhone, { body: 'x' })).status, (await call('api/account', 'GET', '')).status], [403, 401, 409, 409, 401])
    // Changing one's mind, and no internet
    await settings(phone); await button(phone, 'Delete my account').click(); await phone.getByText('This cannot be undone').waitFor()
    ok('asks before deleting', await wide(phone) <= 390); await button(phone, 'Cancel').click(); await button(phone, 'Delete my account').waitFor()
    await phone.context().setOffline(true); await button(phone, 'Delete my account').click(); await button(phone, 'Delete everything').click(); await phone.getByText('Something went wrong').waitFor(); await phone.context().setOffline(false)
    ok('nothing is lost by cancelling or without internet', (await page(phone)).grateful === 'My words' && (await call('api/me', 'GET', keyPhone)).status === 200)
    // The laptop is offline and has something the account does not know yet
    await laptop.context().setOffline(true); await tick(laptop, 7)
    await button(phone, 'Delete everything').click(); await phone.waitForSelector('.google')
    const left = (p) => p.evaluate(async () => [(await indexedDB.databases()).length, localStorage.getItem('account')])
    eq('the device is empty', await left(phone), [0, null])
    eq('the old keys open nothing', [(await call('api/me', 'GET', keyPhone)).status, (await call('api/me', 'GET', keyLaptop)).status, (await call('api/account', 'GET', keyLaptop)).status, (await call('api/sync', 'POST', keyLaptop, { body: JSON.stringify({ account: id, since: 0, changes: [] }) })).status], [410, 410, 401, 401])
    await laptop.context().setOffline(false); await nudge(laptop); await laptop.waitForSelector('.google')
    eq('the other device clears by itself', await left(laptop), [0, null])
    ok('a friend keeps everything', await settled(friend) && await says(friend, 0, '1 of 16') && (await call('api/me', 'GET', await key(friend))).status === 200)
    // Coming back is a new beginning
    await signIn(phone); await until('the new account is ready', async () => (await rows(phone, 'meta')).some((m) => m.key === 'syncReady'))
    ok('signing in again starts empty', await idOf(phone) !== id && await says(phone, 0, '0 of 16') && (await rows(phone, 'days')).length === 0)
    await tick(phone, 1); await settled(phone); await signIn(laptop); ok('and works on both devices', await says(laptop, 0, '1 of 16'))
    // Closed in the middle of deleting: the next start finishes it
    const again = await idOf(laptop), k = await key(laptop); await laptop.goto('about:blank'); await call('api/account', 'DELETE', k, { body: JSON.stringify({ account: again }) }); await laptop.goto(U); await laptop.waitForSelector('.google')
    eq('an interrupted deletion is finished at the next start', await left(laptop), [0, null])
  },
}
await runAll(parts)
