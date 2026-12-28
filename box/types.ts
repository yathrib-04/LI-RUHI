/** One page, task or dua: "day:2026-12-28", "todo:…", "dua:…". Without data, it was removed. */
export interface Doc { key: string; rev: number; data: string | null }
export interface Answer { saved: [key: string, rev: number][]; docs: Doc[]; cursor: number; more: boolean }
