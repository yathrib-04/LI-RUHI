// Signing in, signing out, two people on one phone, and everything that must be refused.
import { chromium } from 'playwright-core'
const [U,GOOGLE,S]=process.argv.slice(2),HOST=new URL(U).host,ok=(n,c,x='')=>console.log(`${c?'PASS':'FAIL'} ${n} ${c?'':x}`)
const mode=m=>fetch(GOOGLE+'mode?m='+encodeURIComponent(JSON.stringify(m)))
const A={sub:'g-a',email:'Amina@example.com'},B={sub:'g-b',email:'bilal@example.com'}
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'}),vp={viewport:{width:390,height:844},deviceScaleFactor:1.5}
try{const c=await b.newContext(vp),p=await c.newPage();p.on('pageerror',e=>ok('page error',false,e.message))
const me=()=>p.evaluate(()=>fetch('/api/me').then(async r=>r.status+' '+await r.text()))
const login=async()=>{await p.locator('.google').click();await p.waitForSelector('footer button >> nth=5')}
const out=async()=>{await p.locator('footer button').nth(5).click();await p.getByRole('button',{name:'Sign out'}).click();await p.waitForSelector('.google')}
await mode(A);await p.goto(U);await p.waitForSelector('.google');ok('sign-in page first',await p.locator('.card').count()===0&&(await me()).startsWith('401'));await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:S+'/si-en.png'})
// pages written before accounts existed
