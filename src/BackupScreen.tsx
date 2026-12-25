import { useLiveQuery } from 'dexie-react-hooks'
import { useRef, useState } from 'react'
import {
  allowFolder, canUseFolder, chooseFolder, makeBackup, Newer, NotOurs, readBackup, restore,
  type Backup, type FolderState,
} from './backup'
import { dayKey, longDate } from './dates'
import { db } from './db'
import { useText } from './text'

