import { budgetEntryGid } from '../../../sync-core/entities';
import { newGid } from '../gid';
import type { SQLiteDatabase } from '../../db/driver';
import {
  nextMonth,
  previousMonth,
  currentDateISO,
  currentMonth,
  lastNMonths,
} from '../../domain/month';
import {
  categoryBalanceCents,
  closePastMonths,
  unassignedCashCents,
} from '../../domain/budgetMath';
import type { CategoryMonthTotals } from '../../domain/budgetMath';
import type { SpendImpactBasis } from '../../domain/spendImpact';
import {
  ASSIGNED_THIS_MONTH,
  CUMULATIVE_ASSIGNED,
  CUMULATIVE_ACTIVITY,
  ACTIVITY_THIS_MONTH,
  TOTAL_ACTIVITY_BY_MONTH,
  MONTHLY_ASSIGNED_BY_CATEGORY,
  MONTHLY_ACTIVITY_BY_CATEGORY,
  TOTAL_ASSIGNED_THROUGH_MONTH,
  TOTAL_ASSIGNED_ALL_MONTHS,
  TOTAL_ASSIGNED_AFTER_MONTH,
  TOTAL_ACTIVITY_THROUGH_MONTH,
  CASH_ACCOUNTS_BALANCE_THROUGH_MONTH,
  CREDIT_CARD_BALANCE_THROUGH_MONTH,
  UPSERT_ASSIGNED_CENTS,
  ADD_ASSIGNED_CENTS,
  DAILY_OUTFLOW_IN_MONTH,
  CATEGORY_ACTIVITY_BY_MONTH,
  RECENT_CATEGORY_TRANSACTIONS,
  CATEGORY_PLAN_AND_ACTIVITY,
} from '../../../databases/queries/budgets';

async function sumOrZero(
  db: SQLiteDatabase,
  sql: string,
  ...params: (string | number)[]
): Promise<number> {
  const row = await db.getFirstAsync<{ total: number | null }>(sql, ...params);
  return row?.total ?? 0;
}

export async function assignedThisMonthByCategory(
  db: SQLiteDatabase,
  boardId: number,
  month: string,
): Promise<Record<number, number>> {
  const rows = await db.getAllAsync<{
    category_id: number;
    assigned_cents: number;
  }>(ASSIGNED_THIS_MONTH, month, boardId);
  const map: Record<number, number> = {};
  for (const r of rows) map[r.category_id] = r.assigned_cents;
  return map;
}

export async function cumulativeAssignedByCategory(
  db: SQLiteDatabase,
  boardId: number,
  throughMonth: string,
): Promise<Record<number, number>> {
  const rows = await db.getAllAsync<{ category_id: number; total: number }>(
    CUMULATIVE_ASSIGNED,
    throughMonth,
    boardId,
  );
  const map: Record<number, number> = {};
  for (const r of rows) map[r.category_id] = r.total;
  return map;
}

export async function cumulativeActivityByCategory(
  db: SQLiteDatabase,
  boardId: number,
  throughMonth: string,
): Promise<Record<number, number>> {
  const endExclusive = `${nextMonth(throughMonth)}-01`;
  const rows = await db.getAllAsync<{ category_id: number; total: number }>(
    CUMULATIVE_ACTIVITY,
    endExclusive,
    currentDateISO(),
    boardId,
  );
  const map: Record<number, number> = {};
  for (const r of rows) map[r.category_id] = r.total;
  return map;
}

export async function activityThisMonthByCategory(
  db: SQLiteDatabase,
  boardId: number,
  month: string,
): Promise<Record<number, number>> {
  const start = `${month}-01`;
  const endExclusive = `${nextMonth(month)}-01`;
  const rows = await db.getAllAsync<{ category_id: number; total: number }>(
    ACTIVITY_THIS_MONTH,
    start,
    endExclusive,
    currentDateISO(),
    boardId,
  );
  const map: Record<number, number> = {};
  for (const r of rows) map[r.category_id] = r.total;
  return map;
}

// Each category's net spending per month across the 12 months before
// `month` — a whole year, so a category bought once a quarter isn't judged
// by whichever month came last.
export async function averageMonthlySpentByCategory(
  db: SQLiteDatabase,
  boardId: number,
  month: string,
): Promise<Record<number, number>> {
  const rows = await db.getAllAsync<{ category_id: number; total: number }>(
    ACTIVITY_THIS_MONTH,
    `${lastNMonths(previousMonth(month), 12)[0]}-01`,
    `${month}-01`,
    currentDateISO(),
    boardId,
  );
  const map: Record<number, number> = {};
  for (const r of rows)
    map[r.category_id] = Math.round(Math.max(0, -r.total) / 12);
  return map;
}

// One row per calendar month (ungrouped by category) across `months` —
// ascending, contiguous, e.g. from domain/month.lastNMonths — for a
// trailing-months average/median comparison.
export async function totalActivityByMonth(
  db: SQLiteDatabase,
  boardId: number,
  months: string[],
): Promise<Record<string, number>> {
  if (months.length === 0) return {};
  const start = `${months[0]}-01`;
  const endExclusive = `${nextMonth(months[months.length - 1])}-01`;
  const rows = await db.getAllAsync<{ month: string; total: number }>(
    TOTAL_ACTIVITY_BY_MONTH,
    start,
    endExclusive,
    currentDateISO(),
    boardId,
  );
  const map: Record<string, number> = {};
  for (const r of rows) map[r.month] = r.total;
  return map;
}

// Assigned in every month there is an entry for, including future ones.
export async function totalAssigned(
  db: SQLiteDatabase,
  boardId: number,
): Promise<number> {
  return sumOrZero(db, TOTAL_ASSIGNED_ALL_MONTHS, boardId);
}

export async function totalAssignedThroughMonth(
  db: SQLiteDatabase,
  boardId: number,
  throughMonth: string,
): Promise<number> {
  return sumOrZero(db, TOTAL_ASSIGNED_THROUGH_MONTH, throughMonth, boardId);
}

export async function totalActivityThroughMonth(
  db: SQLiteDatabase,
  boardId: number,
  throughMonth: string,
): Promise<number> {
  const endExclusive = `${nextMonth(throughMonth)}-01`;
  return sumOrZero(
    db,
    TOTAL_ACTIVITY_THROUGH_MONTH,
    endExclusive,
    currentDateISO(),
    boardId,
  );
}

export async function cashAccountsBalanceThroughMonth(
  db: SQLiteDatabase,
  boardId: number,
  throughMonth: string,
): Promise<number> {
  const endExclusive = `${nextMonth(throughMonth)}-01`;
  return sumOrZero(
    db,
    CASH_ACCOUNTS_BALANCE_THROUGH_MONTH,
    boardId,
    boardId,
    endExclusive,
    currentDateISO(),
  );
}

// Unassigned Cash as the budget screen shows it, for callers that want the
// one number rather than the totals behind it.
export async function unassignedCashNow(
  db: SQLiteDatabase,
  boardId: number,
): Promise<number> {
  return (await unassignedBreakdown(db, boardId)).unassignedCents;
}

// Every category's month-by-month assigned and activity, for walking a
// running balance back to the month it first went negative (see
// domain/budgetMath.firstOverspentMonth).
export async function monthlyTotalsByCategory(
  db: SQLiteDatabase,
  boardId: number,
  throughMonth: string,
): Promise<Record<number, CategoryMonthTotals[]>> {
  const endExclusive = `${nextMonth(throughMonth)}-01`;
  const [assignedRows, activityRows] = await Promise.all([
    db.getAllAsync<{ category_id: number; month: string; total: number }>(
      MONTHLY_ASSIGNED_BY_CATEGORY,
      throughMonth,
      boardId,
    ),
    db.getAllAsync<{ category_id: number; month: string; total: number }>(
      MONTHLY_ACTIVITY_BY_CATEGORY,
      endExclusive,
      currentDateISO(),
      boardId,
    ),
  ]);

  const byCategory: Record<number, Map<string, CategoryMonthTotals>> = {};
  const entry = (categoryId: number, month: string): CategoryMonthTotals => {
    const months = (byCategory[categoryId] ??= new Map());
    let found = months.get(month);
    if (!found) {
      found = { month, assignedCents: 0, activityCents: 0 };
      months.set(month, found);
    }
    return found;
  };
  for (const row of assignedRows)
    entry(row.category_id, row.month).assignedCents = row.total;
  for (const row of activityRows)
    entry(row.category_id, row.month).activityCents = row.total;

  const result: Record<number, CategoryMonthTotals[]> = {};
  for (const [categoryId, months] of Object.entries(byCategory)) {
    result[Number(categoryId)] = [...months.values()].sort((a, b) =>
      a.month.localeCompare(b.month),
    );
  }
  return result;
}

export interface UnassignedBreakdown {
  cashCents: number;
  // What every category still holds between them — assigned minus spent,
  // all time, not just this month.
  envelopesCents: number;
  // The slice of the above promised to months after this one. Usually the
  // whole answer to "why is Unassigned negative?" — money given to next
  // month has left today's pile, and nothing else on screen says where.
  assignedAheadCents: number;
  unassignedCents: number;
  // Owed on credit cards, as a positive number. Spending on a card empties
  // an envelope without touching cash, so this much of `unassignedCents` is
  // already spoken for; see the query's own note.
  cardDebtCents: number;
}

// The arithmetic behind Unassigned Cash, so the number can be checked
// rather than taken on faith — it is cumulative across every month, which
// is not what "unassigned" sounds like.
// Deliberately not a function of the month on screen. Unassigned cash is a
// stock, not a flow: there is one pile of money, and either it has a job
// today or it doesn't. Scoping it to the month being browsed answered a
// different question — "had this been assigned yet, as of September?" — and
// the same dollars then read as free in September and spoken for in
// October, which is an invitation to assign them twice.
//
// So: cash and activity as of today, assignments across every month there is
// an entry for, future ones included.
export async function unassignedBreakdown(
  db: SQLiteDatabase,
  boardId: number,
): Promise<UnassignedBreakdown> {
  const throughMonth = currentMonth();
  const endExclusive = `${nextMonth(throughMonth)}-01`;
  const today = currentDateISO();
  const [assigned, activity, cashCents, cardBalance, assignedAheadCents] =
    await Promise.all([
      totalAssigned(db, boardId),
      totalActivityThroughMonth(db, boardId, throughMonth),
      cashAccountsBalanceThroughMonth(db, boardId, throughMonth),
      sumOrZero(
        db,
        CREDIT_CARD_BALANCE_THROUGH_MONTH,
        boardId,
        boardId,
        endExclusive,
        today,
      ),
      sumOrZero(db, TOTAL_ASSIGNED_AFTER_MONTH, throughMonth, boardId),
    ]);
  const envelopesCents = categoryBalanceCents(assigned, activity);
  return {
    cashCents,
    envelopesCents,
    assignedAheadCents,
    unassignedCents: unassignedCashCents(cashCents, envelopesCents),
    cardDebtCents: Math.max(0, -cardBalance),
  };
}

// Derived, not random: two devices assigning the same cell write the same
// entity (see docs/design/browser-sync/PROTOCOL.md).
async function entryGid(
  db: SQLiteDatabase,
  categoryId: number,
  month: string,
  categoryGids?: Map<number, string | null>,
): Promise<string> {
  let gid = categoryGids?.get(categoryId);
  if (gid === undefined) {
    const row = await db.getFirstAsync<{ gid: string | null }>(
      'SELECT gid FROM categories WHERE id = ?',
      categoryId,
    );
    gid = row?.gid ?? null;
    categoryGids?.set(categoryId, gid);
  }
  return gid ? budgetEntryGid(gid, month) : newGid();
}

export async function setAssignedCents(
  db: SQLiteDatabase,
  boardId: number,
  categoryId: number,
  month: string,
  assignedCents: number,
): Promise<void> {
  await db.runAsync(
    UPSERT_ASSIGNED_CENTS,
    categoryId,
    month,
    assignedCents,
    boardId,
    await entryGid(db, categoryId, month),
  );
}

// Takes `cents` of this month's assignment from one category and gives it to
// another, in one write so Unassigned never moves.
export async function moveAssignedCents(
  db: SQLiteDatabase,
  boardId: number,
  fromCategoryId: number,
  toCategoryId: number,
  month: string,
  cents: number,
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(ADD_ASSIGNED_CENTS, fromCategoryId, month, -cents, boardId, await entryGid(db, fromCategoryId, month));
    await db.runAsync(ADD_ASSIGNED_CENTS, toCategoryId, month, cents, boardId, await entryGid(db, toCategoryId, month));
  });
}

// Two screens refreshing at once would each add the same leftover.
let closing: Promise<void> | null = null;

// Closes every month before this one (see domain/budgetMath.closePastMonths).
// Runs before the budget is read, so a backdated spend or an edit to an old
// month settles into this month the next time anyone looks.
export function closePastBudgetMonths(
  db: SQLiteDatabase,
  boardId: number,
): Promise<void> {
  closing = (closing ?? Promise.resolve())
    .catch(() => {})
    .then(async () => {
      const current = currentMonth();
      const totals = await monthlyTotalsByCategory(
        db,
        boardId,
        previousMonth(current),
      );
      const changes = Object.entries(totals)
        .map(([id, months]) => ({
          categoryId: Number(id),
          ...closePastMonths(months, current),
        }))
        .filter((c) => c.assigned.length > 0 || c.carryCents !== 0);
      if (changes.length === 0) return;
      const categoryGids = new Map<number, string | null>();
      await db.withTransactionAsync(async () => {
        for (const c of changes) {
          for (const m of c.assigned)
            await db.runAsync(
              UPSERT_ASSIGNED_CENTS,
              c.categoryId,
              m.month,
              m.assignedCents,
              boardId,
              await entryGid(db, c.categoryId, m.month, categoryGids),
            );
          if (c.carryCents !== 0)
            await db.runAsync(
              ADD_ASSIGNED_CENTS,
              c.categoryId,
              current,
              c.carryCents,
              boardId,
              await entryGid(db, c.categoryId, current, categoryGids),
            );
        }
      });
    });
  return closing;
}

export async function dailyOutflow(
  db: SQLiteDatabase,
  boardId: number,
  month: string,
): Promise<Record<number, number>> {
  const rows = await db.getAllAsync<{ day: number; total: number }>(
    DAILY_OUTFLOW_IN_MONTH,
    `${month}-01`,
    `${nextMonth(month)}-01`,
    currentDateISO(),
    boardId,
  );
  const map: Record<number, number> = {};
  for (const r of rows) map[r.day] = r.total;
  return map;
}

// Spent (outflow net of refunds, floored at 0) per month, in `months` order.
export async function categorySpentByMonth(
  db: SQLiteDatabase,
  boardId: number,
  categoryId: number,
  months: string[],
): Promise<number[]> {
  if (months.length === 0) return [];
  const rows = await db.getAllAsync<{ month: string; total: number }>(
    CATEGORY_ACTIVITY_BY_MONTH,
    categoryId,
    `${months[0]}-01`,
    `${nextMonth(months[months.length - 1])}-01`,
    currentDateISO(),
    boardId,
  );
  const byMonth: Record<string, number> = {};
  for (const r of rows) byMonth[r.month] = r.total;
  return months.map((m) => Math.max(0, -(byMonth[m] ?? 0)));
}

export interface RecentCategoryTransaction {
  id: number;
  date: string;
  amountCents: number;
  payeeName: string | null;
}

export async function recentCategoryTransactions(
  db: SQLiteDatabase,
  boardId: number,
  categoryId: number,
  month: string,
  limit: number,
): Promise<RecentCategoryTransaction[]> {
  const rows = await db.getAllAsync<{
    id: number;
    date: string;
    amount_cents: number;
    payee_name: string | null;
  }>(
    RECENT_CATEGORY_TRANSACTIONS,
    categoryId,
    `${month}-01`,
    `${nextMonth(month)}-01`,
    currentDateISO(),
    boardId,
    limit,
  );
  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    amountCents: r.amount_cents,
    payeeName: r.payee_name,
  }));
}

// What Add Transaction needs to show a spend's effect: this month's spent,
// the usual (12-month average, as averageMonthlySpentByCategory) and the
// Flow header's free to spend.
export async function spendImpactBasis(
  db: SQLiteDatabase,
  boardId: number,
  categoryId: number,
): Promise<SpendImpactBasis> {
  const month = currentMonth();
  const monthStart = `${month}-01`;
  const row = await db.getFirstAsync<{
    assigned_total: number | null;
    month_total: number | null;
    past_total: number | null;
  }>(
    CATEGORY_PLAN_AND_ACTIVITY,
    categoryId,
    month,
    boardId,
    monthStart,
    monthStart,
    categoryId,
    `${nextMonth(month)}-01`,
    currentDateISO(),
    boardId,
  );
  const activityCents = row?.month_total ?? 0;
  const spentCents = Math.max(0, -activityCents);
  const balanceCents =
    (row?.assigned_total ?? 0) + (row?.past_total ?? 0) + activityCents;
  return { spentCents, plannedCents: balanceCents + spentCents };
}

export async function transactionCount(db: SQLiteDatabase, boardId: number): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM transactions WHERE board_id = ?',
    boardId,
  );
  return row?.n ?? 0;
}

export async function firstTransactionMonth(db: SQLiteDatabase, boardId: number): Promise<string | null> {
  const row = await db.getFirstAsync<{ m: string | null }>(
    'SELECT substr(MIN(date), 1, 7) AS m FROM transactions WHERE board_id = ?',
    boardId,
  );
  return row?.m ?? null;
}
