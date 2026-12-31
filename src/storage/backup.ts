import type { Db } from './reports';
import type { Store } from './store';

interface Claude { use(name: 'db'): Promise<Db | null> }
/**
 * A second copy of the career in the page's own database, which only its owner can open. It means the record survives a phone that clears its storage.
 * One document for each match, so two devices add to the same career and never write over each other.
 * For anyone else the database says no, and the copy in their browser is the only one.
 */
export class Backup {
  private db: Db | null = null; private sent = new Map<string, string>(); private busy = false; private again = false; private wiped = false;
  constructor(private store: Store, private onChange: () => void = () => {}) { store.onCareer = (reset) => { if (reset) this.wiped = true; void this.sync(); }; }
  static open(store: Store, onChange: () => void): void {
    const b = new Backup(store, onChange), c = (window as unknown as { claude?: Claude }).claude; if (c?.use) void c.use('db').then((db) => (db ? b.connect(db) : undefined)).catch(() => {});
  }
  async connect(db: Db): Promise<void> {
    let docs; try { docs = (await db.collection('career').get()).docs; } catch { return; } // Not the owner.
    this.db = db; const got: unknown[] = []; for (const d of docs) { const x = d.data(); if (x) { got.push(x); this.sent.set(d.id, JSON.stringify(x)); } }
    if (this.store.adopt(got)) this.onChange(); await this.sync();
  }
  /** Sends whatever the database does not have yet. What fails is tried again after the next match, or the next time the game opens. */
  async sync(): Promise<void> {
    if (!this.db) return; if (this.busy) { this.again = true; return; } this.busy = true;
    const want = new Map(this.store.papers().map((p) => [p.id, p] as const));
    try {
      // After a reset the note of it goes first, so that no other device can bring the old matches back.
      for (const [id, p] of want) { const s = JSON.stringify(p); if (this.sent.get(id) !== s) { await this.db.doc(`career/${id}`).set(JSON.parse(s) as Record<string, unknown>); this.sent.set(id, s); } }
      if (this.wiped) { for (const id of [...this.sent.keys()]) if (!want.has(id)) { await this.db.doc(`career/${id}`).delete(); this.sent.delete(id); } this.wiped = false; }
    } catch { /* later */ }
    this.busy = false; if (this.again) { this.again = false; await this.sync(); }
  }
}
