import { runwayLevel } from '../../domain/runway';
import type { RunwayLevel, RunwayPoint } from '../../domain/runway';

// Debts as a whole percent of assets; null when there is nothing to divide by.
export function debtRatioPercent(
  assetsCents: number,
  debtsCents: number,
): number | null {
  if (debtsCents <= 0) return 0;
  if (assetsCents <= 0) return null;
  return Math.round((debtsCents / assetsCents) * 100);
}

// This month's runway: the trend's last point.
export function latestRunway(
  points: RunwayPoint[],
): { months: number; level: RunwayLevel } | null {
  const months = points.at(-1)?.months;
  return months == null ? null : { months, level: runwayLevel(months) };
}
