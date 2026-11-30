// Puts the reminder on your Cloudflare account and tells the app its address.
// Safe to run again: it keeps the same key.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const keyFile = join(root, 'reminder', '.dev.vars')
const envFile = join(root, '.env')

if (!existsSync(keyFile)) {
  const { publicKey, privateKey } = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const open = Buffer.from(await crypto.subtle.exportKey('raw', publicKey)).toString('base64url')
  const { d } = await crypto.subtle.exportKey('jwk', privateKey)
  writeFileSync(keyFile, `VAPID_KEY=${open}.${d}\n`, { mode: 0o600 })
  console.log('Made a new key in reminder/.dev.vars. Keep a copy of it, and never share it.')
}

const output = join(mkdtempSync(join(tmpdir(), 'li-ruhi-')), 'deploy.ndjson')
const deploy = spawnSync('npx',
  ['wrangler', 'deploy', '--config', 'reminder/wrangler.jsonc', '--secrets-file', 'reminder/.dev.vars'],
  { cwd: root, stdio: 'inherit', env: { ...process.env, WRANGLER_OUTPUT_FILE_PATH: output } })
if (deploy.status !== 0) {
  console.error('\nCloudflare did not accept it. If you are not logged in, run "npx wrangler login" and try again.')
  process.exit(1)
}

const url = readFileSync(output, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
  .filter((entry) => entry.type === 'deploy').flatMap((entry) => entry.targets ?? [])
  .map((target) => target.match(/https:\/\/\S+/)?.[0]).find(Boolean)
if (!url) {
  console.error('\nIt is deployed, but I could not read its address. Copy the https://… address above into .env as\nVITE_REMINDER_URL=<address>')
  process.exit(1)
}
const other = existsSync(envFile)
  ? readFileSync(envFile, 'utf8').split('\n').filter((l) => l && !l.startsWith('VITE_REMINDER_URL=')) : []
writeFileSync(envFile, [...other, `VITE_REMINDER_URL=${url}`, ''].join('\n'))
console.log(`\nThe reminder is at ${url}\nNow run "npm run deploy" to publish the app with it.`)
