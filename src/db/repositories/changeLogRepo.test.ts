import type { SQLiteDatabase } from '../driver';
import { pruneChangeLogOlderThan } from './changeLogRepo';

describe('pruneChangeLogOlderThan', () => {
  it('deletes rows older than the window and reports how many', async () => {
    const calls: unknown[][] = [];
    const db = {
      runAsync: async (...args: unknown[]) => {
        calls.push(args);
        return { lastInsertRowId: 0, changes: 7 };
      },
    } as unknown as SQLiteDatabase;
    expect(await pruneChangeLogOlderThan(db, 30)).toBe(7);
    expect(calls[0][0]).toContain('DELETE FROM change_log');
    expect(calls[0][1]).toBe('-30 days');
  });
});
