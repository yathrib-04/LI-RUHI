export interface Account { id: string; email: string }

const read = (key: string) => {
  try { return localStorage.getItem(key) } catch { return null }
}
