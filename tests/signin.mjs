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
// server ends the session elsewhere
const k2=(await c.cookies()).find(x=>x.name==='__Host-session').value;const so=(h)=>fetch(U+'api/auth/signout',{method:'POST',headers:{Cookie:'__Host-session='+k2,...h}});ok('other sites cannot sign you out',(await so({Origin:'https://evil.example'})).status===403&&(await so({})).status===403);ok('own page can',(await so({Origin:new URL(U).origin})).status===204);await p.reload();await p.waitForSelector('.google');ok('ended session shows sign-in',true);ok('other device stays signed in',await q.evaluate(()=>fetch('/api/me').then(r=>r.status))===200)
for(const [n,m] of [['wrong state',{...A,badState:1}],['Google refuses',{...A,refuse:1}],['wrong app',{...A,claims:{aud:'other'}}],['wrong nonce',{...A,claims:{nonce:'z'}}],['wrong issuer',{...A,claims:{iss:'https://evil'}}],['expired',{...A,claims:{exp:1}}],['email not confirmed',{...A,claims:{email_verified:false}}]]){await mode(m);await p.locator('.google').click();const r=await p.getByText('Please try again').waitFor({timeout:6000}).then(()=>true,()=>false);ok('refuses: '+n,r&&(await me()).startsWith('401')&&p.url()===U)}
await mode({...A,deny:1});await p.locator('.google').click();await p.waitForTimeout(800);await p.waitForSelector('.google');ok('changing your mind is fine',await p.getByText('Please try again').count()===0)
await c.setOffline(true);await p.reload();await p.getByText('You need internet').waitFor();ok('offline words',true);await c.setOffline(false)
const g=new URL((await fetch(U+'api/auth/google',{redirect:'manual'})).headers.get('location'));ok('asks Google for email only',g.searchParams.get('scope')==='openid email'&&g.searchParams.get('redirect_uri')===U+'api/auth/callback',g.search)
await Promise.all([[320,'am','light'],[360,'en','dark'],[390,'am','dark']].map(async([w,language,theme])=>{const x=await b.newContext({viewport:{width:w,height:760},deviceScaleFactor:1.5});await x.addInitScript(l=>{for(const k in l)localStorage.setItem(k,l[k])},{language,theme});const y=await x.newPage();await y.goto(U);await y.waitForSelector('.google');await y.evaluate(()=>document.fonts.ready);await y.waitForTimeout(200);ok(`fits ${w} ${language}`,await y.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await y.screenshot({path:`${S}/si-${w}.png`})}))
const wv=await b.newContext({...vp,userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel; wv) AppleWebKit/537.36 Version/4.0 Chrome/130 Mobile Safari/537.36'}),v=await wv.newPage();await v.goto(U);await v.getByText(`Please open ${HOST} in Chrome`).waitFor();ok('inside another app',await v.locator('.google').count()===0)
}catch(e){ok('run',false,e.message.slice(0,500))}finally{await b.close()}
