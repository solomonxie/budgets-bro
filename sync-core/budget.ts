import { formatMoneyExact } from './money';

export type CategoryStatus =
  'overspent' | 'fully-spent' | 'funded' | 'unbudgeted';

// Cumulative, not per-month: an unspent balance rolls forward automatically
// because this is a running sum, not a reset-each-month calculation.
export function categoryBalanceCents(
  cumulativeAssignedCents: number,
  cumulativeActivityCents: number,
): number {
  return cumulativeAssignedCents + cumulativeActivityCents;
}

// A month that hasn't started yet gets no carry-in: the current month's
// leftover only moves forward once it ends (see closePastMonths).
export function monthBalanceCents(
  month: string,
  current: string,
  cumulative: { assignedCents: number; activityCents: number },
  thisMonth: { assignedCents: number; activityCents: number },
): number {
  const m = month > current ? thisMonth : cumulative;
  return categoryBalanceCents(m.assignedCents, m.activityCents);
}

// Unassigned Cash = money actually sitting in cash accounts minus money
// already assigned to categories (spent or not) — same identity as a single
// category's balance, just summed over the whole budget instead of one
// category vs. one account.
export function unassignedCashCents(
  cashAccountsBalanceCents: number,
  totalCategoryBalanceCents: number,
): number {
  return cashAccountsBalanceCents - totalCategoryBalanceCents;
}

export interface CategoryMonthTotals {
  month: string; // 'YYYY-MM'
  assignedCents: number;
  activityCents: number;
}

// Every month that overspent, and by how much *that month* did.
//
// A balance is a running sum, so a hole dug in June still shows as a
// negative balance in July, August and September. Those aren't four
// problems — they're June's, seen four times. A month counts here only when
// it made things worse than it found them, and its shortfall is the new
// deficit it added, so fixing each one in turn actually converges.
//
// Past months are closed (see closePastMonths), so in practice this only
// ever finds the current month.
export function overspentMonths(
  months: CategoryMonthTotals[],
): { month: string; shortfallCents: number }[] {
  const found: { month: string; shortfallCents: number }[] = [];
  let balanceCents = 0;
  for (const entry of [...months].sort((a, b) =>
    a.month.localeCompare(b.month),
  )) {
    const before = Math.min(0, balanceCents);
    balanceCents += entry.assignedCents + entry.activityCents;
    const after = Math.min(0, balanceCents);
    if (after < before)
      found.push({ month: entry.month, shortfallCents: before - after });
  }
  return found;
}

// What the category had to spend this month: carried in plus assigned.
export function categoryFundedCents(
  balanceCents: number,
  activityThisMonthCents: number,
): number {
  return balanceCents - activityThisMonthCents;
}

export interface ClosedMonths {
  // New assignment for each past month whose figure changes.
  assigned: { month: string; assignedCents: number }[];
  // Leftover (or, if negative, shortfall) added to the current month's assignment.
  carryCents: number;
}

// Every month before `current` closes at zero: its assignment becomes
// exactly what was spent, and what is left over — or what is owed — moves up
// into the current month's assignment of the same category, so Unassigned
// never moves. Walked in order, so a leftover covers a later overspend just as it
// would have had each month been closed on time. Idempotent: once closed,
// past months net zero and this returns nothing.
export function closePastMonths(
  months: CategoryMonthTotals[],
  current: string,
): ClosedMonths {
  const assigned: ClosedMonths['assigned'] = [];
  let carryCents = 0;
  for (const m of [...months].sort((a, b) => a.month.localeCompare(b.month))) {
    if (m.month >= current) continue;
    carryCents += m.assignedCents + m.activityCents;
    const closedCents = -m.activityCents;
    if (closedCents !== m.assignedCents)
      assigned.push({ month: m.month, assignedCents: closedCents });
  }
  return { assigned, carryCents };
}

export function categoryStatus(
  balanceCents: number,
  fundedCents: number,
): CategoryStatus {
  if (balanceCents < 0) return 'overspent';
  if (balanceCents > 0) return 'funded';
  return fundedCents === 0 ? 'unbudgeted' : 'fully-spent';
}

// Exact cents, not whole dollars: $150.40 spent must not read as $150.
export function categoryCaption(
  status: CategoryStatus,
  spentThisMonthCents: number,
  fundedCents: number,
): string {
  switch (status) {
    case 'unbudgeted':
      return 'Not budgeted';
    // Overspent shows its excess in a pill beside this (see BudgetScreen).
    case 'overspent':
    case 'fully-spent':
      return `Fully spent ${formatMoneyExact(spentThisMonthCents)}`;
    default:
      return spentThisMonthCents > 0
        ? `Spent ${formatMoneyExact(spentThisMonthCents)} of ${formatMoneyExact(fundedCents)}`
        : 'Funded';
  }
}

export function accountBalanceCents(
  openingBalanceCents: number,
  transactionAmountsCents: number[],
): number {
  return transactionAmountsCents.reduce(
    (sum, amount) => sum + amount,
    openingBalanceCents,
  );
}

// This month's spending as a multiple of the usual month — "1.4×" — or
// null when it isn't above it (or there is no history to compare).
export function timesAverage(
  spentThisMonthCents: number,
  averageSpentCents: number,
): string | null {
  if (averageSpentCents <= 0 || spentThisMonthCents <= averageSpentCents)
    return null;
  const ratio = spentThisMonthCents / averageSpentCents;
  return `${ratio < 10 ? (Math.floor(ratio * 10) / 10).toFixed(1) : Math.floor(ratio)}×`;
}

export interface CategoryBarSegments {
  spentPercent: number;
  remainingPercent: number;
}

// How a category's bar is split between what has been spent and what is
// still in the envelope, against the two together rather than against what
// was assigned this month — so a category carrying a balance forward reads
// truthfully instead of pinning at 100% the moment this month's assignment
// is used up.
//
// Both zero means there is nothing to draw: nothing assigned and nothing
// spent, or an overspent category, which the caller colours as a whole
// rather than splitting (there is no "remaining" to show).
export function categoryBarSegments(
  balanceCents: number,
  spentThisMonthCents: number,
): CategoryBarSegments {
  const spent = Math.max(0, spentThisMonthCents);
  const remaining = Math.max(0, balanceCents);
  const total = spent + remaining;
  if (total <= 0) return { spentPercent: 0, remainingPercent: 0 };
  const spentPercent = (spent / total) * 100;
  return { spentPercent, remainingPercent: 100 - spentPercent };
}
