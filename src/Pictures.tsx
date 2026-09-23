import type { ReactNode } from 'react'

// The golds are set in style.css, so dark mode can soften them
const accent = 'var(--pic-accent)', gold = 'var(--pic-gold)', pale = 'var(--pic-pale)'
const deep = 'var(--pic-deep)', string = 'var(--pic-string)', ink = 'var(--pic-ink)', white = 'var(--pic-white)'
const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const pictures = {
  prayer: (
    <>
      <path fill={gold} d="M30.5 55V29C30.5 15 41 8 49 5 57 8 68 15 68 29V55Z" />
      <path fill={pale} d="M39 55V34C39 26 44 21 49 19 54 21 59.5 26 59.5 34V55Z" />
      <path {...line} stroke={accent} strokeWidth="2.5" d="M21 56H77.5" />
    </>
  ),
  quran: (
    <>
      <path fill={deep} d="M15 13C25 10 38 10 48 16V52C38 46 25 46 15 49ZM51 16C60 10 74 10 83 13V49C74 46 60 46 51 52Z" />
      <path {...line} stroke={white} strokeWidth="2" d="M49.5 16V53M23.5 24Q33 21 42 25.5M23.5 33Q33 30 42 35M57 25.5Q66 21 75.5 24M57 35Q66 30 75.5 33" />
    </>
  ),
  azkar: (
    <>
      <path {...line} strokeLinecap="butt" stroke={string} strokeWidth="2.5" d="M49.5 45V56.5" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6
        return <circle key={i} fill={deep} r="3.4" cx={49.5 + 18 * Math.sin(a)} cy={26 - 18 * Math.cos(a)} />
      })}
    </>
  ),
  habits: (
    <>
      <path fill={gold} d="M27 28C38 28 48 34 49 45 37 45 28 38 27 28ZM71.5 28C60 28 50 34 49 45 61 45 70.5 38 71.5 28ZM27 9.5C38 9.5 48 15.5 49 26.5 37 26.5 28 19.5 27 9.5ZM71.5 9.5C60 9.5 50 15.5 49 26.5 61 26.5 70.5 19.5 71.5 9.5Z" />
      <path {...line} stroke={accent} strokeWidth="2.5" d="M49 10V56" />
    </>
  ),
  book: (
    <>
      <path fill={gold} d="M23 18H68V29H23ZM21 43H77.5V54.5H21Z" />
      <path fill={accent} d="M27 30H74V42H27Z" />
      <path stroke={pale} strokeWidth="2" d="M33 18V29M62 43V54.5" />
    </>
  ),
  grateful: (
    <>
      <path fill={deep} d="M49.5 54C36 47 23 36 23 23 23 13 30 7.5 37 7.5 43 7.5 48 11 49.5 17 51 11 56 7.5 61.5 7.5 69 7.5 75.5 13 75.5 23 75.5 36 62 47 49.5 54Z" />
      <path {...line} stroke={white} strokeWidth="2.2" d="M31.5 24.5Q32 17 39.5 16" />
    </>
  ),
  todo: (
    <>
      <path fill={white} d="M25 5H74V55H25Z" />
      <path {...line} stroke={deep} strokeWidth="2.2" d="M31 17.5 34.5 21 38.5 15M31 29.5 34.5 33 38.5 27" />
      <path {...line} stroke={ink} strokeWidth="2.2" d="M42.5 18H64.5M42.5 30H64.5M42.5 42H59" />
    </>
  ),
  dua: (
    <>
      <path fill={gold} d="M17.5 9.5H81V52.5H17.5Z" />
      <path fill={pale} d="M18 10H80.5L49.2 33.5Z" />
      <circle fill={accent} cx="49.2" cy="31.7" r="5.7" />
    </>
  ),
} satisfies Record<string, ReactNode>

export type CardId = keyof typeof pictures

export function Picture({ of }: { of: CardId }) {
  return <svg className="picture" viewBox="0 0 100 60" aria-hidden="true">{pictures[of]}</svg>
}
