/**
 * @jest-environment node
 */
import { openDatabase } from '../driver';
import { migrate } from '../migrate';
import { seedDemoBoard } from '../seed/demoBoard';
import * as budgetsRepo from './budgetsRepo';
import { currentMonth } from '../../domain/month';

jest.mock('@op-engineering/op-sqlite', () => {
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite') as typeof import('node:sqlite');
  return {
    IOS_DOCUMENT_PATH: '/documents',
    open: () => {
      const sqlite = new DatabaseSync(':memory:');
      return {
        execute: async (sql: string, params: unknown[] = []) => {
          const stmt = sqlite.prepare(sql);
          if (stmt.columns().length > 0) return { rows: stmt.all(...(params as never[])) };
          const r = stmt.run(...(params as never[]));
          return { rows: [], rowsAffected: Number(r.changes), insertId: Number(r.lastInsertRowid) };
        },
      };
    },
  };
});
jest.mock('../preMigrationSnapshot', () => ({ takeSnapshot: async () => {} }));

it('agrees with the Plan page balance for every category, past months closed or not', async () => {
  const db = openDatabase('demo.db', '/documents/SQLite');
  await migrate(db);
  const boardId = await seedDemoBoard(db);
  const check = async () => {
    const month = currentMonth();
    const assigned = await budgetsRepo.cumulativeAssignedByCategory(db, boardId, month);
    const activity = await budgetsRepo.cumulativeActivityByCategory(db, boardId, month);
    const ids = Object.keys(assigned).map(Number);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      const basis = await budgetsRepo.spendImpactBasis(db, boardId, id);
      expect(basis.plannedCents - basis.spentCents).toBe(assigned[id] + (activity[id] ?? 0));
    }
  };
  await check();
  await budgetsRepo.closePastBudgetMonths(db, boardId);
  await check();
}, 60000);
