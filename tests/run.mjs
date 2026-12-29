// npm test: starts the app eight times and the reminder backend once, each with its own database, and runs all tests.
// node tests/run.mjs sync: only that one, on the last build.
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'li-ruhi-test-')), wrangler = 'node_modules/.bin/wrangler', started = []
const env = { ...process.env, WRANGLER_HIDE_BANNER: 'true', CI: '1', WRANGLER_REGISTRY_PATH: join(dir, 'registry') }
const start = (cmd, args) => started.push(spawn(cmd, args, { env, stdio: 'ignore' }))
let failed = 0
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { for (const s of started) s.kill(); process.exit(1) })

// A key only for the tests
const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
const key = `${Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url')}.${(await crypto.subtle.exportKey('jwk', pair.privateKey)).d}`

const migrate = (data) =>
  execFileSync(wrangler, ['d1', 'migrations', 'apply', 'li-ruhi', '--local', '--persist-to', data], { env, stdio: 'ignore' })
async function ready(address, status) {
  for (let i = 0; i < 60 && !(await fetch(address).then((r) => r.status === status, () => false)); i++) await new Promise((r) => setTimeout(r, 500))
}
async function check(name, args) {
  const out = await new Promise((done) => {
    let text = ''
    const test = spawn('node', [`tests/${name}.mjs`, ...args])
    test.stdout.on('data', (d) => { text += d })
    test.stderr.on('data', (d) => { text += d })
    test.on('close', (code) => done(code ? `${text}FAIL ${name} ended early` : text))
  })
  failed += (out.match(/^FAIL/gm) ?? []).length
  console.log(`--- ${name}: ${(out.match(/^PASS/gm) ?? []).length} passed\n${out.split('\n').filter((l) => !l.startsWith('PASS')).join('\n')}`)
}
async function runReminder(port) {
  const data = join(dir, 'reminder')
  migrate(data)
  start(wrangler, ['dev', '-c', 'reminder/wrangler.jsonc', '--port', String(port), '--inspector-port', String(port + 200), '--persist-to', data, '--var', `VAPID_KEY:${key}`])
  await ready(`http://localhost:${port}/key`, 200)
  await check('reminder', [`http://localhost:${port}/`, String(port + 100), data])
}
async function run(name, port) {
  const data = join(dir, name), google = `http://localhost:${port + 100}/`, app = `http://localhost:${port}/`
  migrate(data)
  start('node', ['tests/fake-google.mjs', String(port + 100)])
  start(wrangler, ['pages', 'dev', '-c', 'wrangler.jsonc', '-c', 'box/wrangler.jsonc', '--port', String(port), '--inspector-port', String(port + 200), '--persist-to', data,
    ...['GOOGLE_CLIENT_ID=test-client', 'GOOGLE_CLIENT_SECRET=test-secret', `GOOGLE_AUTH_URL=${google}auth`, `GOOGLE_TOKEN_URL=${google}token`].flatMap((v) => ['-b', v])])
  await ready(app + 'api/me', 401)
  await check(name, [app, google, dir])
}
try {
  const all = {
    merge: () => check('merge', []), update: () => check('update', ['8996']), signin: () => run('signin', 8790), planner: () => run('planner', 8791),
    reminder: () => runReminder(8792), sync: () => run('sync', 8793), account: () => run('account', 8794), email: () => run('email', 8795), books: () => run('books', 8797), prayer: () => run('prayer', 8798), azkar: () => run('azkar', 8799),
  }
  // The longest first, a few at a time: more would only slow each other down
  const left = process.argv[2] ? [process.argv[2]] : ['sync', 'email', 'books', 'prayer', 'azkar', 'planner', 'account', 'signin', 'reminder', 'update', 'merge']
  await Promise.all(Array.from({ length: 4 }, async () => { while (left.length) await all[left.shift()]() }))
} finally {
  for (const s of started) s.kill()
  rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
}
console.log(failed ? `${failed} FAILED` : 'All passed')
process.exit(failed ? 1 : 0)
