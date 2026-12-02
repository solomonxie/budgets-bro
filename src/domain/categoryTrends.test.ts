import {
  OTHERS_ID,
  buildTrendSeries,
  priorAverages,
  splitTopSpending,
  stackBands,
} from './categoryTrends';

const spend = (categoryId: number, spentCents: number) => ({
  categoryId,
  name: `c${categoryId}`,
  icon: null,
  spentCents,
});
const point = (categoryId: number, month: string, spentCents: number) => ({
  categoryId,
  name: `c${categoryId}`,
  icon: null,
  month,
  spentCents,
});

describe('splitTopSpending', () => {
  it('folds rows past the top N into others', () => {
    const split = splitTopSpending([spend(1, 50), spend(2, 30), spend(3, 20)], 2);
    expect(split.top.map((c) => c.categoryId)).toEqual([1, 2]);
    expect(split.other.map((c) => c.categoryId)).toEqual([3]);
    expect(split.otherCents).toBe(20);
    expect(split.totalCents).toBe(100);
  });
  it('is empty for no spending', () => {
    expect(splitTopSpending([])).toEqual({ totalCents: 0, top: [], other: [], otherCents: 0 });
  });
});

describe('buildTrendSeries', () => {
  const months = ['2026-01', '2026-02'];
  it('ranks by whole-window total and fills missing months with 0', () => {
    const series = buildTrendSeries(
      [point(1, '2026-01', 10), point(2, '2026-01', 5), point(2, '2026-02', 20)],
      months,
      'Others',
      5,
    );
    expect(series.map((s) => s.categoryId)).toEqual([2, 1]);
    expect(series[1].values).toEqual([10, 0]);
    expect(series.map((s) => s.colorIndex)).toEqual([0, 1]);
  });
  it('adds an others series for categories past the top N', () => {
    const series = buildTrendSeries(
      [point(1, '2026-01', 30), point(2, '2026-02', 10), point(3, '2026-02', 5)],
      months,
      'Others',
      1,
    );
    expect(series).toHaveLength(2);
    expect(series[1]).toMatchObject({
      categoryId: OTHERS_ID,
      name: 'Others',
      colorIndex: null,
      values: [0, 15],
    });
  });
});

describe('stackBands', () => {
  it('stacks each series on the running total', () => {
    const bands = stackBands(
      [
        { categoryId: 1, values: [1, 2] },
        { categoryId: 2, values: [3, 4] },
      ],
      2,
    );
    expect(bands[0]).toEqual({ categoryId: 1, bottoms: [0, 0], tops: [1, 2] });
    expect(bands[1]).toEqual({ categoryId: 2, bottoms: [1, 2], tops: [4, 6] });
  });
});

describe('priorAverages', () => {
  it('averages earlier months only, capped at the window', () => {
    expect(priorAverages([10, 20, 30, 40], 2)).toEqual([null, 10, 15, 25]);
  });
});
