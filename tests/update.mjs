// A new version must reach a browser that still holds the old one, without a reload by hand.
import { createServer } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { chromium } from 'playwright-core'
const port = process.argv[2], U = `http://localhost:${port}/`
const ok = (n, c, x = '') => console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${c ? '' : x}`)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }

// The same build, published again and again: only the version in the title is different
let version = 1
const server = createServer((req, res) => {
  const path = req.url.split('?')[0], file = join('dist', path === '/' ? 'index.html' : path)
  if (path.startsWith('/api/')) return res.writeHead(401).end()
  if (!existsSync(file)) return res.writeHead(404).end()
  let body = readFileSync(file)
  if (file.endsWith('index.html')) body = String(body).replace('<title>', `<title>v${version} `)
  if (path === '/sw.js') body = String(body).replace(/\{[^{}]*index\.html[^{}]*\}/, `{url:"index.html",revision:"v${version}"}`)
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain', 'cache-control': 'max-age=0, must-revalidate' }).end(body)
}).listen(port)

const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' })
const c = await b.newContext()
let loads = 0
const open = async () => {
  const p = await c.newPage()
  p.setDefaultTimeout(10_000)
  loads = 0
  p.on('load', () => { loads++ })
  await p.goto(U)
  await p.waitForSelector('.google')
  return p
}
const shows = (p, v) => p.waitForFunction((v) => document.title.startsWith(v), `v${v} `).then(() => true, () => false)
const taken = (p) => p.evaluate(() => new Promise((done) => navigator.serviceWorker.addEventListener('controllerchange', () => setTimeout(done, 500))))
try {
  let p = await open()
  await p.waitForFunction(() => navigator.serviceWorker.controller)
  await p.waitForTimeout(700)
  ok('first visit does not reload', loads === 1, `${loads} loads`)
  await p.close()

  version = 2
  p = await open()
  ok('new version comes by itself', await shows(p, 2), await p.title())
  await p.waitForTimeout(1500)
  ok('it reloads only once', loads === 2, `${loads} loads`)

  version = 3
  const email = p.locator('input[type=email]')
  await email.fill('someone@example.com')
  await Promise.all([taken(p), p.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => { r.update() }))])
  ok('typing is never interrupted', await email.inputValue() === 'someone@example.com' && (await p.title()).startsWith('v2 '), await p.title())
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  ok('it changes over when out of sight', await shows(p, 3), await p.title())
} catch (e) { ok('update test', false, e.stack.slice(0, 500)) }
await b.close()
server.close()
