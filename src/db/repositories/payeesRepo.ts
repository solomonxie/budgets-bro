import { newGid } from '../gid';
import type { SQLiteDatabase } from '../../db/driver';
import type { PayeeRow } from '../schema';
import type { Payee } from '../../domain/types';

function mapRow(row: PayeeRow): Payee {
  return { id: row.id, name: row.name, linkedAccountId: row.linked_account_id };
}

export type PayeeOrder = 'name' | 'usage';

// 'usage' puts the payees you actually use at the top of a picker — typing a
// name is the fast path anyway, so the list's job is to make the handful you
// reach for constantly reachable without typing. 'name' is for Settings'
// payee management, where you are hunting a specific one to rename or delete.
export async function listPayees(db: SQLiteDatabase, boardId: number, order: PayeeOrder = 'name'): Promise<Payee[]> {
  const orderBy = order === 'usage' ? 'usage_count DESC, p.name' : 'p.name';
  const rows = await db.getAllAsync<PayeeRow>(
    `SELECT p.*, COUNT(t.id) as usage_count
     FROM payees p LEFT JOIN transactions t ON t.payee_id = p.id
     WHERE p.board_id = ?
     GROUP BY p.id
     ORDER BY ${orderBy}`,
    boardId,
  );
  return rows.map(mapRow);
}

export async function getPayee(db: SQLiteDatabase, id: number): Promise<Payee | null> {
  const row = await db.getFirstAsync<PayeeRow>('SELECT * FROM payees WHERE id = ?', id);
  return row ? mapRow(row) : null;
}

export async function findPayeeByLinkedAccount(db: SQLiteDatabase, accountId: number): Promise<Payee | null> {
  const row = await db.getFirstAsync<PayeeRow>('SELECT * FROM payees WHERE linked_account_id = ?', accountId);
  return row ? mapRow(row) : null;
}

export async function findOrCreatePayee(db: SQLiteDatabase, boardId: number, name: string): Promise<number | null> {
  const trimmed = name.trim();
  if (!trimmed) return null;
  const existing = await db.getFirstAsync<PayeeRow>('SELECT * FROM payees WHERE name = ? AND board_id = ?', trimmed, boardId);
  if (existing) return existing.id;
  const result = await db.runAsync('INSERT INTO payees (board_id, name, gid) VALUES (?, ?, ?)', boardId, trimmed, newGid());
  return result.lastInsertRowId;
}

export async function renamePayee(db: SQLiteDatabase, id: number, name: string): Promise<void> {
  await db.runAsync('UPDATE payees SET name = ? WHERE id = ?', name, id);
}

export type RenamePayeeResult = 'renamed' | 'merged' | 'unchanged' | 'nameBelongsToAccount';

// Rename from the transaction form's payee picker, where renaming is the only
// edit offered: a payee is a name for money you actually moved, so there is
// no such thing as deleting one — the money still went somewhere, and saying
// where is a rename. Typing a name that already exists therefore merges,
// which is the same statement ("these were always the same shop") rather than
// a second, special operation to find.
//
// Merging into an account-linked payee is refused: that name means "a leg
// posted to this account", and quietly relabelling ordinary spending as a
// transfer isn't what the user asked for. Account-linked payees are also
// never renamed here (ensureAccountPayee names them after their account);
// the picker offers no edit on those rows.
export async function renameOrMergePayee(
  db: SQLiteDatabase,
  boardId: number,
  id: number,
  name: string,
): Promise<RenamePayeeResult> {
  const trimmed = name.trim();
  if (!trimmed) return 'unchanged';
  const current = await getPayee(db, id);
  if (!current || current.name === trimmed) return 'unchanged';

  const existing = await db.getFirstAsync<PayeeRow>(
    'SELECT * FROM payees WHERE name = ? AND board_id = ? AND id != ?',
    trimmed,
    boardId,
    id,
  );
  if (!existing) {
    await renamePayee(db, id, trimmed);
    return 'renamed';
  }
  if (existing.linked_account_id != null) return 'nameBelongsToAccount';

  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE transactions SET payee_id = ? WHERE payee_id = ?', existing.id, id);
    await db.runAsync('UPDATE scheduled_transactions SET payee_id = ? WHERE payee_id = ?', existing.id, id);
    await db.runAsync('UPDATE payment_decisions SET payee_id = ? WHERE payee_id = ?', existing.id, id);
    await db.runAsync(
      `UPDATE payees SET (review_on, review_note, review_mode) = (SELECT review_on, review_note, review_mode FROM payees WHERE id = ?)
       WHERE id = ? AND review_mode IS NULL`,
      id,
      existing.id,
    );
    await db.runAsync('DELETE FROM payees WHERE id = ?', id);
  });
  return 'merged';
}

// Manual delete from Settings' payee management — clears the payee off any
// transaction that used it (foreign_keys is ON, so leaving it set would
// block the delete) instead of deleting those transactions. Never call this
// on an account-linked payee (ensureAccountPayee owns those; deleting one
// out from under its account would silently break that account's transfer
// linkage until the account is next edited).
export async function deletePayee(db: SQLiteDatabase, id: number): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE transactions SET payee_id = NULL WHERE payee_id = ?', id);
    await db.runAsync('DELETE FROM payees WHERE id = ?', id);
  });
}

// Auto-creates/renames the payee every account owns 1:1, named after it —
// selecting it on a transaction posts a mirrored leg to that account (see
// transactionsRepo.postLinkedAccountLeg), which is how inter-account
// transfers and loan/mortgage payments both work, regardless of whatever
// category the transaction uses.
export async function ensureAccountPayee(db: SQLiteDatabase, boardId: number, accountId: number, accountName: string): Promise<void> {
  const existing = await findPayeeByLinkedAccount(db, accountId);
  if (existing) {
    if (existing.name !== accountName) await renamePayee(db, existing.id, accountName);
    return;
  }
  const byName = await db.getFirstAsync<PayeeRow>('SELECT * FROM payees WHERE name = ? AND board_id = ?', accountName, boardId);
  if (byName) {
    await db.runAsync('UPDATE payees SET linked_account_id = ? WHERE id = ?', accountId, byName.id);
    return;
  }
  await db.runAsync('INSERT INTO payees (board_id, name, linked_account_id, gid) VALUES (?, ?, ?, ?)', boardId, accountName, accountId, newGid());
}

export async function unlinkAccountPayee(db: SQLiteDatabase, accountId: number): Promise<void> {
  await db.runAsync('UPDATE payees SET linked_account_id = NULL WHERE linked_account_id = ?', accountId);
}

// Drops every payee nothing points at any more. Called after anything that
// can drop a payee's last reference (editing, relabelling or deleting
// transactions) so the picker stays the list of payees you actually use
// rather than accumulating every name ever typed or imported.
//
// Account-linked payees are exempt — ensureAccountPayee owns those, and an
// account with no transactions yet still needs its payee to exist for the
// next transfer. A scheduled transaction counts as a reference too: its
// payee has to survive until it posts.
export async function pruneUnusedPayees(db: SQLiteDatabase, boardId: number): Promise<number> {
  const result = await db.runAsync(
    `DELETE FROM payees
     WHERE board_id = ?
       AND linked_account_id IS NULL
       AND review_mode IS NULL
       AND id NOT IN (SELECT payee_id FROM transactions WHERE payee_id IS NOT NULL)
       AND id NOT IN (SELECT payee_id FROM scheduled_transactions WHERE payee_id IS NOT NULL)`,
    boardId,
  );
  return result.changes;
}

export interface PayeeUsage {
  id: number;
  name: string;
  linkedAccountId: number | null;
  count: number;
}

export async function listPayeesWithUsage(db: SQLiteDatabase, boardId: number): Promise<PayeeUsage[]> {
  const rows = await db.getAllAsync<{ id: number; name: string; linked_account_id: number | null; n: number }>(
    `SELECT p.id, p.name, p.linked_account_id, COUNT(t.id) AS n
     FROM payees p LEFT JOIN transactions t ON t.payee_id = p.id
     WHERE p.board_id = ?
     GROUP BY p.id
     ORDER BY n DESC, p.name`,
    boardId,
  );
  return rows.map((r) => ({ id: r.id, name: r.name, linkedAccountId: r.linked_account_id, count: r.n }));
}
