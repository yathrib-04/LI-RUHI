// Joining two versions of a page: nothing written or ticked is lost.
import { merge, mergeWords, same } from '../src/merge.ts'
const ok = (n, c, x = '') => console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${c ? '' : JSON.stringify(x)}`)
