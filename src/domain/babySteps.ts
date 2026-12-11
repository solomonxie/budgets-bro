import { currentMonth, nextMonth, previousMonth } from './month';

// Board-scoped settings keys shared by the Baby Steps page and the Wealth
// ribbon. `emergencyFundKey` is legacy (one account for Steps 1 and 3) —
// only read to seed the per-step keys.
export const emergencyFundKey = (boardId: number) =>
  `babySteps.emergencyFundAccountId:${boardId}`;
export const step1AccountsKey = (boardId: number) =>
  `babySteps.step1AccountIds:${boardId}`;
export const step3AccountsKey = (boardId: number) =>
  `babySteps.step3AccountIds:${boardId}`;
export const step3bAccountsKey = (boardId: number) =>
  `babySteps.step3bAccountIds:${boardId}`;
export const step3bTargetKey = (boardId: number) =>
  `babySteps.step3bTargetCents:${boardId}`;
export const step3bHomePriceKey = (boardId: number) =>
  `babySteps.step3bHomePriceCents:${boardId}`;
export const step3bDownPaymentKey = (boardId: number) =>
  `babySteps.step3bDownPaymentCents:${boardId}`;
// 'rent', 'owned' (no mortgage), or 'mortgage:<accountId>' for the one
// mortgage on your own home. Unset until answered.
export const homeKey = (boardId: number) => `babySteps.home:${boardId}`;
export const step4AccountsKey = (boardId: number) =>
  `babySteps.step4AccountIds:${boardId}`;
export const step5AccountsKey = (boardId: number) =>
  `babySteps.step5AccountIds:${boardId}`;
export const step5TargetKey = (boardId: number) =>
  `babySteps.step5TargetCents:${boardId}`;
export const step7CategoriesKey = (boardId: number) =>
  `babySteps.step7CategoryIds:${boardId}`;
export const step7AccountsKey = (boardId: number) =>
  `babySteps.step7AccountIds:${boardId}`;
export const manualStepsKey = (boardId: number) =>
  `babySteps.manual:${boardId}`;

export const STARTER_FUND_CENTS = 100_000;
export const RETIREMENT_TARGET_PERCENT = 15;
export const DEFAULT_COLLEGE_FUND_TARGET_CENTS = 5_000_000;
export const DEFAULT_DOWN_PAYMENT_CENTS = 5_000_000;
export const DOWN_PAYMENT_PERCENT = 20;
export const RETIREMENT_NAME_PATTERN =
  /401\s*\(?k\)?|403\s*\(?b\)?|\bira\b|\brrsp\b|\btfsa\b|pension|retirement/i;

export interface ManualSteps {
  step3b: boolean;
  step5: boolean;
  step7: boolean;
}

export const NO_MANUAL_STEPS: ManualSteps = {
  step3b: false,
  step5: false,
  step7: false,
};

export type Home = 'rent' | 'owned' | `mortgage:${number}` | null;

export function trailingMonthsWindow(count: number) {
  const month = currentMonth();
  let start = month;
  for (let i = 0; i < count; i++) start = previousMonth(start);
  return { startDate: `${start}-01`, endDateExclusive: `${month}-01` };
}

// The last `count` months counting this one.
export function monthsToDateWindow(count: number) {
  const month = currentMonth();
  let start = month;
  for (let i = 1; i < count; i++) start = previousMonth(start);
  return {
    startDate: `${start}-01`,
    endDateExclusive: `${nextMonth(month)}-01`,
  };
}

export function currentYearWindow() {
  const year = new Date().getFullYear();
  return {
    startDate: `${year}-01-01`,
    endDateExclusive: `${year + 1}-01-01`,
    year,
  };
}

// Three to six months of your own spending; four is the midpoint.
export function fullEmergencyFundTargetCentsFor(
  avgMonthlySpendingCents: number,
) {
  return avgMonthlySpendingCents * 4;
}

// Older builds stored a home price (20% of it), and before that a typed
// target; the newest one set wins.
export function downPaymentFallbackCents(
  legacyHomePrice: number | null,
  legacyTarget: number | null,
): number {
  return legacyHomePrice != null
    ? Math.round((legacyHomePrice * DOWN_PAYMENT_PERCENT) / 100)
    : (legacyTarget ?? DEFAULT_DOWN_PAYMENT_CENTS);
}

// A mortgage on the board doesn't settle Step 3.5 — a rental isn't your
// home — so until answered, a board with no mortgage is taken to be renting.
export function resolveHome(home: Home, mortgageAccountIds: number[]) {
  const homeMortgageId =
    home?.startsWith('mortgage:') === true
      ? (mortgageAccountIds.find((id) => `mortgage:${id}` === home) ?? null)
      : null;
  const ownsHome = home === 'owned' || homeMortgageId != null;
  const rentsHome =
    home === 'rent' ||
    (home?.startsWith('mortgage:') === true && homeMortgageId == null) ||
    (home == null && mortgageAccountIds.length === 0);
  return { homeMortgageId, ownsHome, rentsHome };
}

export interface BabyStepsInput {
  step1Linked: boolean;
  step1Cents: number;
  nonMortgageDebtCents: number;
  step3Cents: number;
  avgMonthlySpendingCents: number;
  step3bDone: boolean;
  rentsHome: boolean;
  step4Linked: boolean;
  avgMonthlyIncomeCents: number;
  avgMonthlyRetirementCents: number;
  step5Linked: boolean;
  step5Cents: number;
  step5TargetCents: number;
  ownsHome: boolean;
  mortgageDebtCents: number;
  step7Linked: boolean;
  donationCentsThisYear: number;
  manual: ManualSteps;
}

export interface BabyStepsProgress {
  done: boolean[];
  // 0-based index of the first step not done; null when all seven are.
  current: number | null;
  // Renting with no down payment yet: Steps 4–6 wait on Step 3.5.
  nextIsDownPayment: boolean;
}

export function babyStepsProgress(i: BabyStepsInput): BabyStepsProgress {
  const step3Target = fullEmergencyFundTargetCentsFor(
    i.avgMonthlySpendingCents,
  );
  const done = [
    i.step1Linked && i.step1Cents >= STARTER_FUND_CENTS,
    i.nonMortgageDebtCents === 0,
    step3Target > 0 && i.step3Cents >= step3Target,
    i.step4Linked &&
      i.avgMonthlyIncomeCents > 0 &&
      (i.avgMonthlyRetirementCents / i.avgMonthlyIncomeCents) * 100 >=
        RETIREMENT_TARGET_PERCENT,
    i.step5Linked
      ? i.step5TargetCents > 0 && i.step5Cents >= i.step5TargetCents
      : i.manual.step5,
    i.ownsHome && i.mortgageDebtCents === 0,
    i.step7Linked ? i.donationCentsThisYear > 0 : i.manual.step7,
  ];
  const first = done.indexOf(false);
  const current = first < 0 ? null : first;
  const pausedForHome = i.rentsHome && !i.step3bDone;
  const nextIsDownPayment = pausedForHome && current != null && current >= 3;
  return {
    done,
    current: nextIsDownPayment ? 3 : current,
    nextIsDownPayment,
  };
}
