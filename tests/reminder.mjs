// The reminder: the right moment in every time zone, and the backend sending once a day, to each at their time.
import { spawnSync } from 'node:child_process'
import http from 'node:http'
import { isTime, isZone, nextTime } from '../reminder/times.ts'
const [W, pushPort, data] = process.argv.slice(2), ok = (n, c, x = '') => console.log(`${c ? 'PASS' : 'FAIL'} ${n} ${c ? '' : x}`)
const at = (s) => Date.parse(s), next = (t, z, a) => new Date(nextTime(t, z, at(a))).toISOString().slice(0, 16)

