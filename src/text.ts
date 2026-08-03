import { createContext, useContext } from 'react'

const num = (n: number) => n.toLocaleString('en', { maximumFractionDigits: 2 })
const some = (n: number, what: string) => `${num(n)} ${what}${n === 1 ? '' : 's'}`

const en = {
  months: ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'],
  weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  shortDays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],

