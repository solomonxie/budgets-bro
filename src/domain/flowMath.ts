export type PaceTone = 'good' | 'warn' | 'bad';

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

// Positive = under the usual pace by that much, negative = over.
export function usualPaceDelta(
  avgMonthlySpentCents: number,
  spentCents: number,
  day: number,
  monthDays: number,
): number {
  return Math.round((avgMonthlySpentCents * day) / monthDays) - spentCents;
}

export function paceTone(spentCents: number, usualCents: number): PaceTone {
  if (usualCents <= 0) return spentCents > 0 ? 'bad' : 'good';
  const ratio = spentCents / usualCents;
  if (ratio <= 1.05) return 'good';
  if (ratio <= 1.25) return 'warn';
  return 'bad';
}

// 0..1 along the track; the middle is usual, the end is twice usual.
export function dotPosition(spentCents: number, usualCents: number): number {
  if (usualCents <= 0) return spentCents > 0 ? 1 : 0;
  return Math.min(spentCents / usualCents, 2) / 2;
}

// Signed percent vs usual, e.g. -27 or 63. Null when there is no usual.
export function vsUsualPercent(
  spentCents: number,
  usualCents: number,
): number | null {
  if (usualCents <= 0) return null;
  return Math.round((spentCents / usualCents - 1) * 100);
}

export function looksLikePaidBill(
  plannedCents: number,
  spentCents: number,
  usualCents: number,
): boolean {
  if (plannedCents <= 0 || spentCents !== plannedCents) return false;
  return Math.abs(usualCents - spentCents) <= spentCents * 0.05;
}

export type HeatLevel = 0 | 1 | 2 | 3 | 4 | 'future';

export interface HeatDay {
  day: number;
  cents: number;
  level: HeatLevel;
}

// Level 0 = no spend; 1..4 = quartile among days that had spend.
export function heatDays(
  outflowByDay: Record<number, number>,
  monthDays: number,
  lastPastDay: number,
): HeatDay[] {
  const spent = Object.entries(outflowByDay)
    .filter(([d, c]) => Number(d) <= lastPastDay && c > 0)
    .map(([, c]) => c)
    .sort((a, b) => a - b);
  const q = (p: number) => spent[Math.min(spent.length - 1, Math.floor(p * spent.length))];
  const [q1, q2, q3] = spent.length ? [q(0.25), q(0.5), q(0.75)] : [0, 0, 0];
  const days: HeatDay[] = [];
  for (let day = 1; day <= monthDays; day++) {
    const cents = outflowByDay[day] ?? 0;
    let level: HeatLevel;
    if (day > lastPastDay) level = 'future';
    else if (cents <= 0) level = 0;
    else if (cents < q1) level = 1;
    else if (cents < q2) level = 2;
    else if (cents < q3) level = 3;
    else level = 4;
    days.push({ day, cents: day > lastPastDay ? 0 : cents, level });
  }
  return days;
}

export function peakDay(days: HeatDay[]): HeatDay | null {
  let peak: HeatDay | null = null;
  for (const d of days) if (d.cents > 0 && (!peak || d.cents > peak.cents)) peak = d;
  return peak;
}

// Last day of `month` that has happened, given today's date.
export function lastPastDay(month: string, todayISO: string): number {
  const todayMonth = todayISO.slice(0, 7);
  if (month < todayMonth) return daysInMonth(month);
  if (month > todayMonth) return 0;
  return Number(todayISO.slice(8, 10));
}
