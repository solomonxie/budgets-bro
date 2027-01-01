export interface SpendImpactBasis {
  // This month, before the entry being typed.
  spentCents: number;
  // Assigned to this month, leftovers included: what the Plan page's
  // balance is measured from.
  plannedCents: number;
}

export interface SpendImpact {
  spentAfterCents: number;
  plannedCents: number;
  // Negative once the entry takes the category past its plan.
  leftAfterCents: number;
}

export function spendImpact(
  basis: SpendImpactBasis,
  amountCents: number,
): SpendImpact {
  const spentAfterCents = basis.spentCents + amountCents;
  return {
    spentAfterCents,
    plannedCents: basis.plannedCents,
    leftAfterCents: basis.plannedCents - spentAfterCents,
  };
}

export function signedPercent(percent: number): string {
  if (percent > 0) return `+${percent}`;
  if (percent < 0) return `−${-percent}`;
  return '0';
}

export type RelativeDay = 'today' | 'yesterday' | null;

export function relativeDay(dateISO: string, todayISO: string): RelativeDay {
  if (dateISO === todayISO) return 'today';
  const [y, m, d] = todayISO.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
  return dateISO === prev ? 'yesterday' : null;
}
