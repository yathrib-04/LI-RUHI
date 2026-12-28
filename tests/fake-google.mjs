// Stands in for Google in the tests. /mode sets who signs in and what goes wrong.
// A browser with a `person` cookie signs in as that person instead.
// People whose name starts with "other" have an address that Google does not run itself.
import http from 'http'
let mode={sub:'g-a',email:'Amina@example.com'};const codes=new Map(),b=o=>Buffer.from(JSON.stringify(o)).toString('base64url')
http.createServer((q,r)=>{const u=new URL(q.url,'http://x');if(u.pathname==='/mode'){mode=JSON.parse(u.searchParams.get('m'));return r.end('ok')}
if(u.pathname==='/auth'){const p=u.searchParams,back=new URL(p.get('redirect_uri'));if(mode.deny){back.search='?error=access_denied&state='+p.get('state')}else{const c='c'+Math.random();codes.set(c,{person:/person=(\w+)/.exec(q.headers.cookie??'')?.[1],nonce:p.get('nonce'),aud:p.get('client_id'),scope:p.get('scope')});back.search=new URLSearchParams({code:c,state:mode.badState?'x':p.get('state')})}r.writeHead(302,{Location:back.href});return r.end()}
if(u.pathname==='/token'){let s='';q.on('data',d=>s+=d);q.on('end',()=>{const p=new URLSearchParams(s),k=codes.get(p.get('code'));codes.delete(p.get('code'));if(!k||p.get('client_secret')!=='test-secret'||mode.refuse){r.writeHead(400);return r.end('{"error":"invalid_grant"}')}
const c={iss:'https://accounts.google.com',aud:k.aud,exp:Date.now()/1000+3600,nonce:k.nonce,sub:k.person??mode.sub,email:k.person?k.person+'@example.com':mode.email,email_verified:true,hd:/^other/.test(k.person)?undefined:'example.com',...mode.claims};r.setHeader('content-type','application/json');r.end(JSON.stringify({id_token:'x.'+b(c)+'.y'}))})}}).listen(Number(process.argv[2]))
