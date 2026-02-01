// Signing in, signing out, two people on one phone, and everything that must be refused.
import { chromium } from 'playwright-core'
const [U,GOOGLE,S]=process.argv.slice(2),HOST=new URL(U).host,ok=(n,c,x='')=>console.log(`${c?'PASS':'FAIL'} ${n} ${c?'':x}`)
const mode=m=>fetch(GOOGLE+'mode?m='+encodeURIComponent(JSON.stringify(m)))
