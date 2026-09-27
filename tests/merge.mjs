// Joining two versions of a page: nothing written or ticked is lost.
import { merge, mergeWords, same } from '../src/merge.ts'
const ok = (n, c, x = '') => console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${c ? '' : JSON.stringify(x)}`)
const is = (n, got, want) => ok(n, JSON.stringify(got) === JSON.stringify(want), got)
is('ticks from both', merge({ prayer: {} }, { prayer: { 'fajr.a': true } }, { prayer: { 'asr.b': true } }), { prayer: { 'asr.b': true, 'fajr.a': true } })
is('taking a tick away counts', merge({ h: { a: true } }, { h: { a: false } }, { h: { a: true, b: true } }).h, { a: false, b: true })
is('the higher azkar count', merge({ z: { s: 100 } }, { z: { s: 300 } }, { z: { s: 200 } }).z.s, 300)
