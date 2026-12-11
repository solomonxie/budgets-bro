import { relativeDay, signedPercent, spendImpact } from './spendImpact';

describe('spendImpact', () => {
  it('moves percent vs usual and free to spend by the typed amount', () => {
    const r = spendImpact(
      { spentCents: 16300, usualCents: 10000, freeCents: 125400 },
      1800,
    );
    expect(r.vsUsual).toEqual({ before: 63, after: 81, tone: 'bad' });
    expect(r.freeBeforeCents).toBe(125400);
    expect(r.freeAfterCents).toBe(123600);
  });

  it('tones the result with the Flow dot rule', () => {
    const basis = { spentCents: 5000, usualCents: 10000, freeCents: 0 };
    expect(spendImpact(basis, 5000).vsUsual?.tone).toBe('good');
    expect(spendImpact(basis, 7000).vsUsual?.tone).toBe('warn');
    expect(spendImpact(basis, 8000).vsUsual?.tone).toBe('bad');
  });

  it('has no vs-usual part without a usual spend', () => {
    const r = spendImpact({ spentCents: 0, usualCents: 0, freeCents: 500 }, 900);
    expect(r.vsUsual).toBeNull();
    expect(r.freeAfterCents).toBe(-400);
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
