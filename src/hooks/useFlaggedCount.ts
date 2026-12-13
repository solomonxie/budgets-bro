import { useEffect, useState } from 'react';
import { getDb } from '../db/client';
import * as budgetsRepo from '../db/repositories/budgetsRepo';
import * as transactionsRepo from '../db/repositories/transactionsRepo';
import { auditBoardTransfers } from '../db/repositories/transferIntegrityRepo';
import {
  duplicateTransactionIds,
  reviewReasons,
} from '../domain/transactionReview';
import { overspentMonths } from '../domain/budgetMath';
import { currentMonth } from '../domain/month';
import { useAppStore } from '../state/useAppStore';

// How many cards the review page would show — counted by row, not by
// problem, so a transaction missing both a payee and a category is one thing
// to go and look at rather than two. Overspent categories are cards there
// too, so they count here. Every entry point to that page shows the same
// number from here.
//
// Both the budget and history banners mount this, and a tab stays mounted:
// one count per board and data version, shared, not one per banner.
interface Counts {
  transactions: number;
  overspent: number;
}

let cached: { key: string; count: Promise<Counts> } | null = null;

function flaggedCount(boardId: number, dataVersion: number): Promise<Counts> {
  const key = `${boardId}:${dataVersion}`;
  if (cached?.key !== key) cached = { key, count: countFlagged(boardId).catch(() => ({ transactions: 0, overspent: 0 })) };
  return cached.count;
}

// `skipOverspent`: the page already shows those as its own rows.
export function useFlaggedCount(skipOverspent = false): number {
  const [counts, setCounts] = useState<Counts>({ transactions: 0, overspent: 0 });
  const dataVersion = useAppStore((s) => s.dataVersion);
  const boardId = useAppStore((s) => s.currentBoardId);

  useEffect(() => {
    let cancelled = false;
    flaggedCount(boardId, dataVersion).then((n) => {
      if (!cancelled) setCounts(n);
    });
    return () => {
      cancelled = true;
    };
  }, [boardId, dataVersion]);

  return skipOverspent ? counts.transactions : counts.transactions + counts.overspent;
}

async function countFlagged(boardId: number): Promise<Counts> {
  const db = await getDb();
  await budgetsRepo.closePastBudgetMonths(db, boardId);
  const [all, violations, monthTotals] = await Promise.all([
    transactionsRepo.listTransactions(db, boardId),
    auditBoardTransfers(db, boardId),
    budgetsRepo.monthlyTotalsByCategory(db, boardId, currentMonth()),
  ]);
  const duplicates = duplicateTransactionIds(all);
  const ids = new Set<number>();
  for (const txn of all) {
    if (reviewReasons(txn, duplicates).length > 0) ids.add(txn.id);
  }
  for (const violation of violations) ids.add(violation.row.id);

  // One per category-month that overspent — the same cards the review
  // page shows.
  const overspent = Object.values(monthTotals).reduce(
    (total, months) => total + overspentMonths(months).length,
    0,
  );

  return { transactions: ids.size, overspent };
}
