// Signing in with an email and password: creating, refusing, guessing, and who an address belongs to.
import { readFileSync } from 'node:fs'
import { add, b, eq, GOOGLE, home, nudge, ok, page, rows, runAll, says, settled, signIn, tick, U, until, write } from './devices.mjs'

/** A new browser on the sign-in page. With Google it would be this person. */
async function fresh(person = 'nobody', options = {}) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, ...options })
  await c.addCookies([{ name: 'person', value: person, url: GOOGLE }])
  const p = await c.newPage()
  p.setDefaultTimeout(12_000)
  p.on('pageerror', (e) => ok(`page error (${person})`, false, e.message))
  await p.goto(U); await p.waitForSelector('.google')
  return p
}
const button = (p, name) => p.getByRole('button', { name, exact: true })
const address = (p) => p.locator('input[type=email]'), secret = (p) => p.locator('input[name=password]')
async function enter(p, email, password, create) {
  if (create) await button(p, 'Create one').click()
  await address(p).fill(email); await button(p, 'Continue with email').click()
  await secret(p).fill(password); await button(p, create ? 'Create account' : 'Sign in').click()
}
const opens = (p) => p.waitForSelector('footer button >> nth=5')
const note = (p, words) => p.getByRole('status').filter({ hasText: words }).waitFor().then(() => true, () => false)
const again = async (p) => { await p.goto(U); await p.waitForSelector('.google') }
const key = 'k'.repeat(43)
const post = (body, headers = {}) => fetch(U + 'api/auth/email', { method: 'POST', headers: { Origin: U.slice(0, -1), ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) })
const idOf = (p) => p.evaluate(() => JSON.parse(localStorage.account).id)
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth)

const parts = {
  async create() {
    const p = await fresh(); let sent = ''
    p.on('request', (r) => { if (r.url().endsWith('/api/auth/email')) sent = r.postData() })
    await button(p, 'Create one').click(); await p.getByRole('heading', { name: 'Create account' }).waitFor(); await button(p, 'Sign in').click(); ok('Create one and back', await p.getByRole('heading', { name: 'Sign in' }).isVisible())
    await enter(p, '  Amina@Example.com ', 'short', true); ok('a short password is not accepted', !sent && await secret(p).evaluate((x) => x.validity.tooShort))
    await secret(p).fill('Password123'); await button(p, 'Create account').click(); ok('an easy password is not accepted', await note(p, 'easy to guess') && !sent)
    await secret(p).fill('ዝናብ ሰማይ 7 rain'); await button(p, 'Create account').click(); await opens(p)
    ok('the password never leaves the device', sent.includes('amina@example.com') && !/ዝናብ|rain/.test(sent), sent)
    await tick(p, 0); await write(p, 5, 'My first page'); await add(p, 6, ['Read']); await settled(p)
    await p.locator('footer button').nth(5).click(); await p.getByText('amina@example.com').waitFor()
    const [file] = await Promise.all([p.waitForEvent('download'), button(p, 'Download my data').click()]); eq('the download says how they sign in', JSON.parse(readFileSync(await file.path(), 'utf8')).account.signsInWith, 'password'); await home(p)
    const other = await fresh(); await enter(other, 'AMINA@example.com', 'ዝናብ ሰማይ 7 rain'); await opens(other); await settled(other)
    ok('the same pages open on another device', await says(other, 0, '1 of 16') && (await page(other)).grateful === 'My first page')
    // Leaving, coming back, and the back button after signing in
    await other.locator('footer button').nth(5).click(); await button(other, 'Sign out').click(); await other.waitForSelector('.google'); await enter(other, 'amina@example.com', 'ዝናብ ሰማይ 7 rain'); await opens(other); ok('out and in again', await says(other, 0, '1 of 16'))
    await p.locator('footer button').nth(5).click(); await button(p, 'Delete my account').click(); await button(p, 'Delete everything').click(); await p.waitForSelector('.google')
    await enter(p, 'amina@example.com', 'ዝናብ ሰማይ 7 rain'); ok('a deleted account does not open', await note(p, 'That did not match'))
    await again(p); await enter(p, 'amina@example.com', 'a quite new start', true); await opens(p); ok('but can be made again, empty', await says(p, 0, '0 of 16'))
  },

  async refuse() {
    const p = await fresh(); await enter(p, 'bilal@example.com', 'olive tree 42', true); await opens(p); const g = await fresh('yasmin'); await signIn(g)
    const q = await fresh(); await enter(q, 'bilal@example.com', 'wrong words 1'); const wrong = await note(q, 'That did not match'); await again(q); await enter(q, 'nobody-here@example.com', 'wrong words 1')
    ok('a wrong password and an unknown email look the same', wrong && await note(q, 'That did not match'))
    await again(q); await enter(q, 'bilal@example.com', 'my own words 1', true); const taken = await note(q, 'There is already an account'); await again(q); await enter(q, 'yasmin@example.com', 'my own words 1', true)
    ok('an address is used only once, also with Google', taken && await note(q, 'There is already an account'))
    eq('refused: bad input, another site', await Promise.all([post('x'), post({ email: 'a@b.co' }), post({ email: 'a@b.co', key: 'plain' }), post({ email: 'nope', key }), post({ email: 'a@b.co', key }, { Origin: 'https://evil.example' })].map(async (r) => (await r).status)), [400, 400, 400, 400, 403])
    const two = await Promise.all([1, 2, 3].map(() => post({ email: 'race@example.com', key, create: true }))); eq('made three times at once, there is one', two.map((r) => r.status).sort(), [200, 409, 409])
    const tries = []; for (let i = 0; i < 12; i++) tries.push((await post({ email: 'race@example.com', key: 'x'.repeat(43) })).status)
    eq('guessing is stopped', [tries.filter((x) => x === 401).length, tries.at(-1), (await post({ email: 'race@example.com', key })).status, (await post({ email: 'bilal@example.com', key })).status], [10, 429, 429, 401])
    const s = await fresh(); await enter(s, 'race@example.com', 'another guess'); ok('and says to wait', await note(s, 'Please wait a little'))
  },

  // Someone may have used an address that is not theirs. Google knows whose it is.
  async owner() {
    const first = await fresh(); await enter(first, 'zaynab@example.com', 'planted secret 9', true); await opens(first); await tick(first, 2); await settled(first)
    const real = await fresh('zaynab'); await signIn(real)
    ok('Google opens the account of that address', await idOf(real) === await idOf(first) && await says(real, 0, '1 of 16')); await write(real, 5, 'Private words'); await settled(real)
    await nudge(first); await first.waitForSelector('.google'); ok('whoever used the password is out', true)
    await enter(first, 'zaynab@example.com', 'planted secret 9'); ok('and cannot come back in', await note(first, 'choose Continue with Google'))
    // An address that Google does not run: it stays apart
    const own = await fresh(); await enter(own, 'other1@example.com', 'my own secret 5', true); await opens(own); await tick(own, 1); await settled(own)
    const apart = await fresh('other1'); await signIn(apart); await settled(apart); ok('an unsure address is not joined', await idOf(apart) !== await idOf(own) && await says(apart, 0, '0 of 16'))
    await nudge(own); await own.waitForTimeout(500); ok('and its password still works', await own.locator('.card').count() === 8)
  },

  async steps() {
    const p = await fresh(); await address(p).fill('no email'); await button(p, 'Continue with email').click(); ok('a wrong address stays on the first step', await secret(p).count() === 0)
    await address(p).fill('a@b'); await button(p, 'Continue with email').click(); ok('and says so', await note(p, 'check the email address'))
    await address(p).fill('omar@example.com'); await button(p, 'Continue with email').click(); await secret(p).fill('something'); await button(p, 'Show password').click(); ok('the password can be shown', await secret(p).getAttribute('type') === 'text'); await p.keyboard.type(' more'); await button(p, 'Hide password').click(); ok('and hidden again, still typing in the same place', await secret(p).getAttribute('type') === 'password' && await secret(p).inputValue() === 'something more' && await secret(p).evaluate((x) => x === document.activeElement), await secret(p).inputValue())
    { const eye = await button(p, 'Show password').boundingBox(), box = await secret(p).boundingBox(); ok('the eye is inside the password box and easy to tap', eye.width >= 44 && eye.height >= 44 && eye.x + eye.width <= box.x + box.width + .5 && eye.y >= box.y - .5, { eye, box }) }
    await button(p, 'Forgot your password?').click(); ok('says what to do without a password', await note(p, 'With a Gmail address'))
    await p.goBack(); await p.waitForSelector('.google'); ok('the back button returns to the email', await address(p).inputValue() === 'omar@example.com')
    await button(p, 'Continue with email').click(); ok('and forgets the password', await secret(p).inputValue() === ''); await secret(p).fill('something'); await p.context().setOffline(true); await button(p, 'Sign in').click(); ok('says so without internet', await note(p, 'check your internet')); await p.context().setOffline(false)
    const c = await b.newContext({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel; wv) Chrome/130 Mobile' }), w = await c.newPage(); await w.goto(U); await w.locator('input[type=email]').waitFor(); ok('inside another app Google is not offered', await w.locator('.google').count() === 0); await enter(w, 'telegram@example.com', 'from inside an app', true); await opens(w); ok('but email works there', true)
    for (const [width, language, theme] of [[320, 'am', 'dark'], [320, 'en', 'light'], [390, 'am', 'light'], [736, 'en', 'light']]) {
      const x = await b.newContext({ viewport: { width, height: 740 }, deviceScaleFactor: 1.5 }); await x.addInitScript((l) => { for (const k in l) localStorage.setItem(k, l[k]) }, { language, theme })
      const q = await x.newPage(); await q.goto(U); await q.waitForSelector('.google'); await q.evaluate(() => document.fonts.ready); const one = await wide(q); await q.screenshot({ path: `${process.argv[4]}/in-${width}-${language}-1.png`, fullPage: true })
      await q.locator('.sign-in > p .link').click(); await address(q).fill('fatima@example.com'); await q.locator('.wide').click(); await secret(q).fill('12345678'); await q.locator('.wide').click(); await q.getByRole('status').filter({ hasText: /\S/ }).waitFor(); const two = await wide(q); await q.screenshot({ path: `${process.argv[4]}/in-${width}-${language}-2.png`, fullPage: true })
      ok(`fits ${width} (${language})`, one <= width && two <= width, [one, two])
    }
  },
}
await runAll(parts)
