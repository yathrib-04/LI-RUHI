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
await p.evaluate(()=>localStorage.setItem('account','{"id":"old","email":"x"}'));await p.route('**/api/me',r=>r.abort());await p.reload();await p.waitForSelector('.card');await p.locator('.card').first().click();await p.getByRole('checkbox').first().click();await p.goBack();await p.waitForSelector('footer');await p.waitForTimeout(200);await p.evaluate(()=>localStorage.clear());await p.unroute('**/api/me')
await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await p.waitForSelector('.google');ok('the app is offline-ready before sign-in',await p.evaluate(()=>!!navigator.serviceWorker.controller))
await login();ok('signed in',(await me()).startsWith('200')&&(await me()).includes('amina@example.com'),await me());ok('address is clean',p.url()===U,p.url());ok('old pages kept for the first account',(await p.locator('.card').first().innerText()).includes('1 of 16'))
const ck=(await c.cookies()).find(x=>x.name==='__Host-session');ok('cookie locked down',ck?.httpOnly&&ck.secure&&ck.sameSite==='Lax'&&ck.expires>Date.now()/1000+390*86400,JSON.stringify({...ck,value:'…'}));ok('sign-in cookie removed',!(await c.cookies()).some(x=>x.name==='__Host-signing-in'))
await p.locator('footer button').nth(5).click();await p.getByText('amina@example.com').waitFor();await p.screenshot({path:S+'/si-set.png'});await p.goBack();await p.waitForSelector('footer')
await c.setOffline(true);await p.reload();await p.waitForSelector('.card');ok('opens offline when signed in',true);await c.setOffline(false)
const idA=JSON.parse((await me()).slice(4)).id
await out();ok('signed out',(await me()).startsWith('401'))
const old=await fetch(U+'api/me',{headers:{Cookie:'__Host-session='+ck.value}});ok('old key is dead',old.status===401,old.status)
await mode(B);await login();ok('second person has an empty planner',(await p.locator('.card').first().innerText()).includes('0 of 16'));await p.locator('.card').nth(1).click();await p.locator('textarea').fill('B words');await p.waitForTimeout(150);await p.goBack();await p.waitForSelector('footer');await out()
await mode(A);await login();ok('first person’s pages are back',(await p.locator('.card').first().innerText()).includes('1 of 16'));await p.locator('.card').nth(1).click();ok('people do not mix',await p.locator('textarea').inputValue()==='');await p.goBack();await p.waitForSelector('footer')
const c2=await b.newContext(vp),q=await c2.newPage();await q.goto(U);await q.locator('.google').click();await q.waitForSelector('.card');ok('same person on another device',(await q.evaluate(()=>fetch('/api/me').then(r=>r.json()))).id===idA)
