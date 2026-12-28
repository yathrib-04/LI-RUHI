import { DurableObject } from 'cloudflare:workers'
import type { Answer, Doc } from './types'

const PART = 500, PART_SIZE = 2_000_000 // what one answer carries at most
const FULL = 100_000_000 // bytes; more than a lifetime of writing, so nobody can use up the space of others

/**
 * The private box of one person. Only the app's server can reach it, and only
 * after it knows who is asking. It does not look inside the pages: joining two
 * versions of a page is done on the phone (src/merge.ts).
 */
export class Box extends DurableObject {
  private removed = false

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env)
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS docs (key TEXT PRIMARY KEY, rev INTEGER NOT NULL, data TEXT);
      CREATE UNIQUE INDEX IF NOT EXISTS docs_rev ON docs (rev);
    `)
  }

  /**
   * Saves changes and returns everything newer than `since`. A change counts only if it
   * was made to the newest version; otherwise that version is in the answer, to be joined.
   */
  sync(since: number, changes: Doc[]): Answer {
    if (this.removed) throw new Error('This account was deleted')
    const { sql } = this.ctx.storage
    return this.ctx.storage.transactionSync(() => {
      let last = sql.exec<{ rev: number }>('SELECT coalesce(max(rev), 0) AS rev FROM docs').one().rev
      const saved = new Map<string, number>()
      for (const { key, rev, data } of sql.databaseSize < FULL ? changes : []) {
        const [now] = sql.exec<{ rev: number }>('SELECT rev FROM docs WHERE key = ?', key).toArray()
        if ((now?.rev ?? 0) !== rev) continue
        sql.exec(`INSERT INTO docs (key, rev, data) VALUES (?, ?, ?)
          ON CONFLICT (key) DO UPDATE SET rev = excluded.rev, data = excluded.data`, key, ++last, data)
        saved.set(key, last)
      }
      const docs: Doc[] = []
      let size = 0
      for (const doc of sql.exec<Doc & Record<string, SqlStorageValue>>(
        'SELECT key, rev, data FROM docs WHERE rev > ? ORDER BY rev', since)) {
        if (saved.get(doc.key) === doc.rev) continue
        if (docs.length === PART || size > PART_SIZE) {
          return { saved: [...saved], docs, cursor: docs[docs.length - 1].rev, more: true }
        }
        docs.push(doc)
        size += doc.data?.length ?? 0
      }
      return { saved: [...saved], docs, cursor: last, more: false }
    })
  }

  /** Empties the box for good. A device that is saving at this moment cannot fill it again. */
  async remove(): Promise<void> {
    this.removed = true
    await this.ctx.storage.deleteAll()
  }
}

// Nothing answers here: this worker has no address of its own
export default { fetch: () => new Response(null, { status: 404 }) }
