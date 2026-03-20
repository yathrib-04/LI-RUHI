import type { Doc } from '../../box/types'
import { currentUser, type Env } from '../../server/accounts'

const LARGEST = 10_000_000 // bytes in one request

