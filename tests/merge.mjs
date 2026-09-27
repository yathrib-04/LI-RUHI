// Joining two versions of a page: nothing written or ticked is lost.
import { merge, mergeWords, same } from '../src/merge.ts'
const ok = (n, c, x = '') => console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${c ? '' : JSON.stringify(x)}`)
const is = (n, got, want) => ok(n, JSON.stringify(got) === JSON.stringify(want), got)
is('ticks from both', merge({ prayer: {} }, { prayer: { 'fajr.a': true } }, { prayer: { 'asr.b': true } }), { prayer: { 'asr.b': true, 'fajr.a': true } })
is('taking a tick away counts', merge({ h: { a: true } }, { h: { a: false } }, { h: { a: true, b: true } }).h, { a: false, b: true })
is('the higher azkar count', merge({ z: { s: 100 } }, { z: { s: 300 } }, { z: { s: 200 } }).z.s, 300)
is('a count set back to 0', merge({ z: { s: 1000 } }, { z: { s: 0 } }, { z: { s: 1000, t: 5 } }).z, { s: 0, t: 5 })
is('no common version', merge(undefined, { grateful: 'rain', at: 1 }, { grateful: 'sun', at: 1 }), { grateful: 'sun\nrain', at: 1 })
is('parts a newer version added', merge({ a: 1 }, { a: 2 }, { a: 1, ramadan: { fast: true } }), { a: 2, ramadan: { fast: true } })
is('short answers are not joined', merge({ page: '1' }, { page: '20' }, { page: '30' }).page, '20')
is('an emptied short answer keeps the other', merge({ page: '1' }, { page: '' }, { page: '30' }).page, '30')
is('both wrote on', mergeWords('I thank', 'I thank for sun', 'I thank for rain'), 'I thank for rain\nfor sun')
is('one wrote on further', mergeWords('a', 'a b c', 'a b'), 'a b c')
