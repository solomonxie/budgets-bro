import { formatMoneyExact } from '../../domain/money';
import { colors } from '../../theme/colors';
import type { PaceTone } from '../../domain/flowMath';

export const TONE_COLORS: Record<PaceTone, string> = {
  good: colors.positive,
  warn: colors.amber,
  bad: colors.negative,
};

// A real minus sign, which formatMoneyExact's hyphen is not.
export function signedMoneyExact(cents: number): string {
  return cents < 0 ? `−${formatMoneyExact(-cents)}` : formatMoneyExact(cents);
}

export function formatDayShort(dateISO: string, locale: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatMonthShort(month: string, locale: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, {
    month: 'short',
    timeZone: 'UTC',
  });
}

export function formatMonthName(month: string, locale: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale, {
    month: 'long',
    timeZone: 'UTC',
  });
}
