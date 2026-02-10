// The planner itself: saving, new days, past days, totals, backup, both languages and dark mode.
import { chromium } from 'playwright-core'
import fs from 'fs'
const [U, , S] = process.argv.slice(2), exe = { executablePath: '/usr/bin/google-chrome' }
const ok = (n, c, x = '') => console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${c ? '' : x}`)
const b = await chromium.launch(exe)
const login = async (p) => { await p.goto(U); await p.locator('.google').click(); await p.waitForSelector('footer button >> nth=5') }
