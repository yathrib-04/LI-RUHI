// The reminder: the right moment in every time zone, and the backend sending once a day, to each at their time.
import { spawnSync } from 'node:child_process'
import http from 'node:http'
import { isTime, isZone, nextTime } from '../reminder/times.ts'
const [W, pushPort, data] = process.argv.slice(2), ok = (n, c, x = '') => console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${c ? '' : x}`)
const at = (s) => Date.parse(s), next = (t, z, a) => new Date(nextTime(t, z, at(a))).toISOString().slice(0, 16)

ok('Addis Ababa', next('21:10', 'Africa/Addis_Ababa', '2026-12-25T18:09:59Z') === '2026-12-25T18:10' && next('21:10', 'Africa/Addis_Ababa', '2026-12-25T18:10:00Z') === '2026-12-26T18:10')
ok('summer time', next('21:00', 'Europe/London', '2026-03-28T22:00:00Z') === '2026-03-29T20:00' && next('21:00', 'Europe/London', '2026-10-24T21:00:00Z') === '2026-10-25T21:00')
let wrong = 0, n = 0
for (const zone of ['Africa/Addis_Ababa', 'America/New_York', 'Asia/Kathmandu', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Australia/Lord_Howe', 'UTC'])
  for (const time of ['00:00', '05:17', '12:00', '21:10', '23:59'])
    for (let a = at('2026-01-01T00:13:07Z'); a < at('2027-01-01T00:00:00Z'); a += 9.7 * 3_600_000, n++) {
      const r = nextTime(time, zone, a), clock = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(r)
      if (clock !== time || r <= a || r - a > 25 * 3_600_000) wrong++
    }
ok(`right on ${n} other moments`, wrong === 0, wrong)
ok('refuses bad times and zones', ['24:00', '9:5', '', null, '21:60'].every((t) => !isTime(t)) && !isZone('Mars/Base') && !isZone(5))

// A stand-in for the push service
const got = {}, answer = {}
http.createServer((q, r) => { (got[q.url] ??= []).push(q.headers); r.writeHead(answer[q.url] ?? 201); r.end() }).listen(pushPort)
const sql = (command) => JSON.parse(spawnSync('node_modules/.bin/wrangler', ['d1', 'execute', 'li-ruhi', '--local', '--persist-to', data, '--json', '--command', command], { encoding: 'utf8', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } }).stdout)[0].results
const post = (body, method = 'POST') => fetch(W + 'devices', { method, body: JSON.stringify(body) }).then((r) => r.status)
const minute = (s) => fetch(`${W}cdn-cgi/local/scheduled?time=${at(s)}`).then((r) => r.status)
const seen = () => Object.fromEntries(Object.entries(got).map(([k, v]) => [k, v.length]))

const phone = 'https://fcm.googleapis.com/wp/one'
ok('keeps the chosen time', await post({ endpoint: phone, time: '05:30', zone: 'Asia/Dubai' }) === 204 && await post({ endpoint: phone, time: '06:45', zone: 'Asia/Dubai' }) === 204)
ok('older apps get 21:10', await post({ endpoint: phone + '-old' }) === 204)
ok('refuses nonsense', (await Promise.all([{ endpoint: phone, time: '25:00', zone: 'UTC' }, { endpoint: phone, time: '10:00', zone: 'Nope' }, { endpoint: 'https://example.com/x', time: '10:00', zone: 'UTC' }].map((b) => post(b)))).every((s) => s === 400))
const rows = sql('SELECT endpoint, time, zone FROM reminders ORDER BY endpoint')
ok('one row for each phone', JSON.stringify(rows.map((r) => [r.time, r.zone])) === '[["06:45","Asia/Dubai"],["21:10","Africa/Addis_Ababa"]]', JSON.stringify(rows))
ok('turning off removes it', await post({ endpoint: phone }, 'DELETE') === 204 && await post({ endpoint: phone + '-old' }, 'DELETE') === 204)

const row = (id, time, zone, due) => `('${id}','http://localhost:${pushPort}/${id}','https://li-ruhi.pages.dev','${time}','${zone}',${at(due)})`
answer['/gone'] = 410
sql('DELETE FROM reminders; INSERT INTO reminders (id,endpoint,origin,time,zone,next_at) VALUES ' + [
  row('addis', '21:10', 'Africa/Addis_Ababa', '2030-01-01T18:10:00Z'), row('gone', '21:10', 'Africa/Addis_Ababa', '2030-01-01T18:10:00Z'),
  row('london', '07:00', 'Europe/London', '2030-01-02T07:00:00Z'), row('late', '09:00', 'UTC', '2030-01-01T09:00:00Z')].join(','))
await minute('2030-01-01T18:09:00Z'); ok('nothing before the time', Object.keys(seen()).length === 0, JSON.stringify(seen()))
await minute('2030-01-01T18:10:00Z'); await minute('2030-01-01T18:11:00Z')
ok('sent once, at the time', JSON.stringify(seen()) === '{"/addis":1,"/gone":1}' || JSON.stringify(seen()) === '{"/gone":1,"/addis":1}', JSON.stringify(seen()))
ok('signed, urgent, and empty', /^vapid t=.+, k=.+/.test(got['/addis'][0].authorization) && got['/addis'][0].urgency === 'high' && got['/addis'][0]['content-length'] === '0')
ok('an ended address is removed', sql('SELECT id FROM reminders').map((r) => r.id).sort().join() === 'addis,late,london')
await minute('2030-01-02T07:00:00Z'); await minute('2030-01-02T18:10:00Z'); ok('each at their own time, every day', seen()['/london'] === 1 && seen()['/addis'] === 2, JSON.stringify(seen()))
sql('DELETE FROM reminders; INSERT INTO reminders (id,endpoint,origin,time,zone,next_at) VALUES ' + Array.from({ length: 60 }, (_, i) => row('many' + i, '10:00', 'UTC', '2030-02-01T10:00:00Z')).join(','))
const many = () => Object.keys(got).filter((k) => k.startsWith('/many')).length, steps = []
for (const m of ['00', '01', '02', '03']) { await minute(`2030-02-01T10:${m}:00Z`); steps.push(many()) }
ok('60 people at one time all get it', steps.join() === '25,50,60,60' && Object.entries(seen()).every(([k, v]) => !k.startsWith('/many') || v === 1), steps.join())
process.exit(0)
