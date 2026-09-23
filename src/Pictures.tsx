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
