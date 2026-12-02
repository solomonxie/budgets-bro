import {
  daysInMonth,
  dotPosition,
  heatDays,
  lastPastDay,
  looksLikePaidBill,
  paceTone,
  peakDay,
  usualPaceDelta,
  vsUsualPercent,
} from './flowMath';

describe('usualPaceDelta', () => {
  it('is under pace when spent less than the prorated average', () => {
    // $3,100 usual, day 10 of 31 → $1,000 so far; spent $600 → $400 under.
    expect(usualPaceDelta(310000, 60000, 10, 31)).toBe(40000);
  });
  it('is negative when over pace', () => {
    expect(usualPaceDelta(300000, 200000, 15, 30)).toBe(-50000);
  });
});

describe('paceTone', () => {
  it('splits at 1.05x and 1.25x', () => {
    expect(paceTone(105, 100)).toBe('good');
    expect(paceTone(106, 100)).toBe('warn');
    expect(paceTone(125, 100)).toBe('warn');
    expect(paceTone(126, 100)).toBe('bad');
  });
  it('handles no usual', () => {
    expect(paceTone(0, 0)).toBe('good');
    expect(paceTone(10, 0)).toBe('bad');
  });
});

describe('dotPosition', () => {
  it('puts usual in the middle and clamps at 2x', () => {
    expect(dotPosition(100, 100)).toBe(0.5);
    expect(dotPosition(50, 100)).toBe(0.25);
    expect(dotPosition(500, 100)).toBe(1);
    expect(dotPosition(0, 100)).toBe(0);
  });
});

describe('vsUsualPercent', () => {
  it('rounds the signed difference', () => {
    expect(vsUsualPercent(34200, 21000)).toBe(63);
    expect(vsUsualPercent(64010, 88000)).toBe(-27);
    expect(vsUsualPercent(10, 0)).toBeNull();
  });
});

describe('looksLikePaidBill', () => {
  it('needs spent == planned and usual within 5%', () => {
    expect(looksLikePaidBill(222252, 222252, 222252)).toBe(true);
    expect(looksLikePaidBill(10000, 10000, 10400)).toBe(true);
    expect(looksLikePaidBill(10000, 10000, 12000)).toBe(false);
    expect(looksLikePaidBill(10000, 9000, 9000)).toBe(false);
    expect(looksLikePaidBill(0, 0, 0)).toBe(false);
  });
});

describe('heatDays', () => {
  it('buckets past days by quartile and dims the future', () => {
    const days = heatDays({ 1: 100, 2: 200, 3: 300, 4: 400, 6: 999 }, 7, 5);
    expect(days.map((d) => d.level)).toEqual([1, 2, 3, 4, 0, 'future', 'future']);
    expect(days[5].cents).toBe(0);
    expect(peakDay(days)?.day).toBe(4);
  });
  it('has no peak in an empty month', () => {
    expect(peakDay(heatDays({}, 30, 30))).toBeNull();
  });
});

describe('month days', () => {
  it('counts month length and the last past day', () => {
    expect(daysInMonth('2026-02')).toBe(28);
    expect(daysInMonth('2028-02')).toBe(29);
    expect(lastPastDay('2026-12', '2026-12-19')).toBe(19);
    expect(lastPastDay('2026-11', '2026-12-19')).toBe(30);
    expect(lastPastDay('2027-01', '2026-12-19')).toBe(0);
  });
});
