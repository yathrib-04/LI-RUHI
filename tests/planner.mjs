// The planner itself: saving, new days, past days, totals, backup, both languages and dark mode.
import { chromium } from 'playwright-core'
import fs from 'fs'
const [U, , S] = process.argv.slice(2), exe = { executablePath: '/usr/bin/google-chrome' }
const ok = (n, c, x = '') => console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${c ? '' : x}`)
const b = await chromium.launch(exe)
const login = async (p) => { await p.goto(U); await p.locator('.google').click(); await p.waitForSelector('footer button >> nth=5') }
const make = async (at = '2026-12-25T10:00', width = 390, stored = {}) => {
  const c = await b.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 1.5, acceptDownloads: true })
  await c.addInitScript((l) => { for (const k in l) if (!localStorage.getItem(k)) localStorage.setItem(k, l[k]) }, stored)
  const p = await c.newPage()
  p.on('pageerror', (e) => ok('page error', false, e.message))
  await p.clock.setFixedTime(new Date(at))
  await login(p)
  return p
