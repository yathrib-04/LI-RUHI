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

