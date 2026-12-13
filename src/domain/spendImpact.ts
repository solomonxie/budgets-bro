import { paceTone, vsUsualPercent } from './flowMath';
import type { PaceTone } from './flowMath';

export interface SpendImpactBasis {
  spentCents: number;
  usualCents: number;
  freeCents: number;
}

export interface SpendImpact {
  vsUsual: { before: number; after: number; tone: PaceTone } | null;
  freeBeforeCents: number;
  freeAfterCents: number;
  spentAfterCents: number;
  usualCents: number;
}

export function spendImpact(
  basis: SpendImpactBasis,
  amountCents: number,
): SpendImpact {
  const spentAfter = basis.spentCents + amountCents;
  const before = vsUsualPercent(basis.spentCents, basis.usualCents);
  const after = vsUsualPercent(spentAfter, basis.usualCents);
  return {
    vsUsual:
      before == null || after == null
        ? null
        : { before, after, tone: paceTone(spentAfter, basis.usualCents) },
    freeBeforeCents: basis.freeCents,
    freeAfterCents: basis.freeCents - amountCents,
    spentAfterCents: spentAfter,
    usualCents: basis.usualCents,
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
