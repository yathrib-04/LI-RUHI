// npm test: starts the app twice and the reminder backend once, each with its own database, and runs all tests.
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'li-ruhi-test-')), wrangler = 'node_modules/.bin/wrangler', started = []
const env = { ...process.env, WRANGLER_HIDE_BANNER: 'true', CI: '1' }
const start = (cmd, args) => started.push(spawn(cmd, args, { env, stdio: 'ignore' }))
let failed = 0

// A key only for the tests
const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
const key = `${Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url')}.${(await crypto.subtle.exportKey('jwk', pair.privateKey)).d}`

