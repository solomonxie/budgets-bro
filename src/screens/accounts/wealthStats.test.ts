import { debtRatioPercent, latestRunway } from './wealthStats';

describe('debtRatioPercent', () => {
  it('is debts over assets, rounded', () => {
    expect(debtRatioPercent(1_439_837_00, 648_495_00)).toBe(45);
  });
  it('is 0 with no debt, even with no assets', () => {
    expect(debtRatioPercent(0, 0)).toBe(0);
    expect(debtRatioPercent(500, 0)).toBe(0);
  });
  it('is null when owing with nothing owned', () => {
    expect(debtRatioPercent(0, 100)).toBeNull();
  });
  it('can pass 100%', () => {
    expect(debtRatioPercent(100, 250)).toBe(250);
  });
});

describe('latestRunway', () => {
  const point = (months: number | null) => ({
    month: '2026-12',
    cashCents: 0,
    avgCostCents: 0,
    months,
  });
  it('reads the last month and its level', () => {
    expect(latestRunway([point(2), point(6.8)])).toEqual({
      months: 6.8,
      level: 'strong',
    });
    expect(latestRunway([point(2.5)])?.level).toBe('thin');
  });
  it('is null with no history', () => {
    expect(latestRunway([])).toBeNull();
    expect(latestRunway([point(null)])).toBeNull();
  });
});
