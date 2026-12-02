import { NO_MANUAL_STEPS, babyStepsProgress, resolveHome } from './babySteps';
import type { BabyStepsInput } from './babySteps';

const base: BabyStepsInput = {
  step1Linked: true,
  step1Cents: 200_000,
  nonMortgageDebtCents: 0,
  step3Cents: 0,
  avgMonthlySpendingCents: 300_000,
  step3bDone: false,
  rentsHome: false,
  step4Linked: false,
  avgMonthlyIncomeCents: 0,
  avgMonthlyRetirementCents: 0,
  step5Linked: false,
  step5Cents: 0,
  step5TargetCents: 0,
  ownsHome: true,
  mortgageDebtCents: 100,
  step7Linked: false,
  donationCentsThisYear: 0,
  manual: NO_MANUAL_STEPS,
};

describe('babyStepsProgress', () => {
  it('points at the first step not done', () => {
    const p = babyStepsProgress(base);
    expect(p.done.slice(0, 3)).toEqual([true, true, false]);
    expect(p.current).toBe(2);
    expect(p.nextIsDownPayment).toBe(false);
  });

  it('needs spending history before Step 3 can be done', () => {
    const p = babyStepsProgress({
      ...base,
      avgMonthlySpendingCents: 0,
      step3Cents: 5,
    });
    expect(p.done[2]).toBe(false);
  });

  it('counts Step 4 at 15% of income', () => {
    const p = babyStepsProgress({
      ...base,
      step3Cents: 1_200_000,
      step4Linked: true,
      avgMonthlyIncomeCents: 1_000_000,
      avgMonthlyRetirementCents: 150_000,
    });
    expect(p.done[3]).toBe(true);
    expect(p.current).toBe(4);
  });

  it('holds at the down payment while renting', () => {
    const p = babyStepsProgress({
      ...base,
      step3Cents: 1_200_000,
      rentsHome: true,
      ownsHome: false,
    });
    expect(p.current).toBe(3);
    expect(p.nextIsDownPayment).toBe(true);
  });

  it('is null when all seven are done', () => {
    const p = babyStepsProgress({
      ...base,
      step3Cents: 1_200_000,
      step4Linked: true,
      avgMonthlyIncomeCents: 100,
      avgMonthlyRetirementCents: 20,
      mortgageDebtCents: 0,
      manual: { step3b: false, step5: true, step7: true },
    });
    expect(p.current).toBeNull();
  });
});

describe('resolveHome', () => {
  it('treats a board with no mortgage and no answer as renting', () => {
    expect(resolveHome(null, [])).toEqual({
      homeMortgageId: null,
      ownsHome: false,
      rentsHome: true,
    });
  });
  it('finds the home mortgage', () => {
    expect(resolveHome('mortgage:7', [3, 7]).homeMortgageId).toBe(7);
    expect(resolveHome('mortgage:9', [3]).rentsHome).toBe(true);
  });
});
