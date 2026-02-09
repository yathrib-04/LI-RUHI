import { DurableObject } from 'cloudflare:workers'
import type { Answer, Doc } from './types'

const PART = 500, PART_SIZE = 2_000_000 // what one answer carries at most
const FULL = 100_000_000 // bytes; more than a lifetime of writing, so nobody can use up the space of others

