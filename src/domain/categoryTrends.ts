import type {
  CategorySpend,
  CategoryTrendPoint,
} from '../db/repositories/reportsRepo';

export const TOP_N = 5;
export const OTHERS_ID = -1;

export interface SpendingSplit {
  totalCents: number;
  top: CategorySpend[];
  other: CategorySpend[];
  otherCents: number;
}

// Rows arrive ranked by spend; past the top few they fold into "All others".
export function splitTopSpending(
  spending: CategorySpend[],
  topN = TOP_N,
): SpendingSplit {
  const other = spending.slice(topN);
  return {
    totalCents: spending.reduce((s, c) => s + c.spentCents, 0),
    top: spending.slice(0, topN),
    other,
    otherCents: other.reduce((s, c) => s + c.spentCents, 0),
  };
}

export interface TrendSeries {
  categoryId: number;
  name: string;
  icon: string | null;
  // Index into the series palette; null = the "All others" series.
  colorIndex: number | null;
  values: number[];
}

// Top categories over the whole window, one value per month, plus an
// "All others" series when anything past them was spent.
export function buildTrendSeries(
  points: CategoryTrendPoint[],
  months: string[],
  othersName: string,
  topN = TOP_N,
): TrendSeries[] {
  const totals = new Map<
    number,
    { name: string; icon: string | null; total: number }
  >();
  const byKey = new Map<string, number>();
  for (const p of points) {
    const entry = totals.get(p.categoryId) ?? {
      name: p.name,
      icon: p.icon,
      total: 0,
    };
    entry.total += p.spentCents;
    totals.set(p.categoryId, entry);
    byKey.set(`${p.categoryId}:${p.month}`, p.spentCents);
  }
  const topIds = [...totals.entries()]
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, topN)
    .map(([id]) => id);

  const series: TrendSeries[] = topIds.map((categoryId, i) => {
    const meta = totals.get(categoryId)!;
    return {
      categoryId,
      name: meta.name,
      icon: meta.icon,
      colorIndex: i,
      values: months.map((m) => byKey.get(`${categoryId}:${m}`) ?? 0),
    };
  });
  const shown = new Set(topIds);
  const monthIdx = new Map(months.map((m, i) => [m, i]));
  const othersValues = months.map(() => 0);
  for (const p of points) {
    const i = monthIdx.get(p.month);
    if (i != null && !shown.has(p.categoryId)) othersValues[i] += p.spentCents;
  }
  if (othersValues.some((v) => v > 0))
    series.push({
      categoryId: OTHERS_ID,
      name: othersName,
      icon: null,
      colorIndex: null,
      values: othersValues,
    });
  return series;
}

export interface StackedBand {
  categoryId: number;
  bottoms: number[];
  tops: number[];
}

// Each band sits between the running total before it and after it.
export function stackBands(
  series: { categoryId: number; values: number[] }[],
  monthCount: number,
): StackedBand[] {
  const bands: StackedBand[] = [];
  for (const s of series) {
    const bottoms =
      bands.length > 0
        ? bands[bands.length - 1].tops
        : Array.from({ length: monthCount }, () => 0);
    const tops = bottoms.map((b, i) => b + (s.values[i] ?? 0));
    bands.push({ categoryId: s.categoryId, bottoms, tops });
  }
  return bands;
}

// Trailing 12 months before each month, excluding the month itself.
export function priorAverages(totals: number[], window = 12): (number | null)[] {
  return totals.map((_, i) => {
    const slice = totals.slice(Math.max(0, i - window), i);
    return slice.length > 0
      ? Math.round(slice.reduce((sum, v) => sum + v, 0) / slice.length)
      : null;
  });
}

export const AVERAGE_MONTHS = 3;

// Each value averaged with the ones just before it, starting from the first
// that has a full window.
export function trailingAverages(values: number[], window = AVERAGE_MONTHS): number[] {
  return values.slice(window - 1).map((_, i) =>
    Math.round(values.slice(i, i + window).reduce((s, v) => s + v, 0) / window),
  );
}
