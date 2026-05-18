import { useEffect } from 'react'
import type { Answer, Doc } from '../box/types'
import { account, checkAccount, signOut } from './account'
import { db, emptyDay, written, type Day, type Dua, type Todo } from './db'
import { merge, same } from './merge'
import { isOn, turnOff } from './reminder'

