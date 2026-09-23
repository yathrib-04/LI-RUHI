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
