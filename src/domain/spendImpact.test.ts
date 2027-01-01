import { relativeDay, signedPercent, spendImpact } from './spendImpact';

describe('spendImpact', () => {
  it('counts the typed amount against the plan', () => {
    expect(spendImpact({ spentCents: 70000, plannedCents: 80000 }, 4500)).toEqual({
      spentAfterCents: 74500,
      plannedCents: 80000,
      leftAfterCents: 5500,
    });
  });

  it('goes negative past the plan, or with no plan at all', () => {
    expect(spendImpact({ spentCents: 70000, plannedCents: 50000 }, 4500).leftAfterCents).toBe(-24500);
    expect(spendImpact({ spentCents: 0, plannedCents: 0 }, 900).leftAfterCents).toBe(-900);
  });
});

describe('signedPercent', () => {
  it('signs with a real minus', () => {
    expect(signedPercent(63)).toBe('+63');
    expect(signedPercent(-27)).toBe('−27');
    expect(signedPercent(0)).toBe('0');
  });
});

describe('relativeDay', () => {
  it('names today and yesterday, across a month edge', () => {
    expect(relativeDay('2026-12-01', '2026-12-01')).toBe('today');
    expect(relativeDay('2026-11-30', '2026-12-01')).toBe('yesterday');
    expect(relativeDay('2026-11-29', '2026-12-01')).toBeNull();
    expect(relativeDay('2026-12-02', '2026-12-01')).toBeNull();
  });
});
