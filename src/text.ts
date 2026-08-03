import { createContext, useContext } from 'react'

const num = (n: number) => n.toLocaleString('en', { maximumFractionDigits: 2 })
const some = (n: number, what: string) => `${num(n)} ${what}${n === 1 ? '' : 's'}`

