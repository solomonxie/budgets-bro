import { useEffect, useState } from 'react';
import { getDb } from '../db/client';
import * as settingsRepo from '../db/repositories/settingsRepo';
import * as reportsRepo from '../db/repositories/reportsRepo';
import type { AccountWithBalance } from '../db/repositories/accountsRepo';
import {
  DEFAULT_COLLEGE_FUND_TARGET_CENTS,
  NO_MANUAL_STEPS,
  RETIREMENT_NAME_PATTERN,
  babyStepsProgress,
  currentYearWindow,
  downPaymentFallbackCents,
  emergencyFundKey,
  homeKey,
  manualStepsKey,
  resolveHome,
  step1AccountsKey,
  step3AccountsKey,
  step3bAccountsKey,
  step3bDownPaymentKey,
  step3bHomePriceKey,
  step3bTargetKey,
  step4AccountsKey,
  step5AccountsKey,
  step5TargetKey,
  step7AccountsKey,
  step7CategoriesKey,
  trailingMonthsWindow,
} from '../domain/babySteps';
import type { BabyStepsProgress, Home, ManualSteps } from '../domain/babySteps';
import { useAppStore } from '../state/useAppStore';

// The Wealth ribbon's read of the Baby Steps page: same settings, same
// rules, without the page's paces. Null until loaded. Read-only — the page
// owns seeding the settings.
export function useBabyStepsProgress(
  accounts: AccountWithBalance[],
): BabyStepsProgress | null {
  const boardId = useAppStore((s) => s.currentBoardId);
  const dataVersion = useAppStore((s) => s.dataVersion);
  const [progress, setProgress] = useState<BabyStepsProgress | null>(null);

  useEffect(() => {
    if (accounts.length === 0) return;
    let cancelled = false;
    (async () => {
      const db = await getDb();
      const json = <T>(key: string, fallback: T) =>
        settingsRepo.getJsonSetting<T>(db, key, fallback);
      const [
        legacyEmergency,
        step1Ids,
        step3Ids,
        step3bIds,
        downPayment,
        legacyHomePrice,
        legacyTarget,
        home,
        step4Ids,
        step5Ids,
        step5Target,
        step7Categories,
        step7Accounts,
        manual,
      ] = await Promise.all([
        settingsRepo.getSetting(db, emergencyFundKey(boardId)),
        json<number[] | null>(step1AccountsKey(boardId), null),
        json<number[] | null>(step3AccountsKey(boardId), null),
        json<number[]>(step3bAccountsKey(boardId), []),
        json<number | null>(step3bDownPaymentKey(boardId), null),
        json<number | null>(step3bHomePriceKey(boardId), null),
        json<number | null>(step3bTargetKey(boardId), null),
        json<Home>(homeKey(boardId), null),
        json<number[] | null>(step4AccountsKey(boardId), null),
        json<number[]>(step5AccountsKey(boardId), []),
        json<number>(
          step5TargetKey(boardId),
          DEFAULT_COLLEGE_FUND_TARGET_CENTS,
        ),
        json<number[]>(step7CategoriesKey(boardId), []),
        json<number[] | null>(step7AccountsKey(boardId), null),
        json<ManualSteps>(manualStepsKey(boardId), NO_MANUAL_STEPS),
      ]);
      const seeded = legacyEmergency ? [Number(legacyEmergency)] : [];
      const ids1 = step1Ids ?? seeded;
      const ids3 = step3Ids ?? seeded;
      const ids4 =
        step4Ids ??
        accounts
          .filter((a) => RETIREMENT_NAME_PATTERN.test(a.account.name))
          .map((a) => a.account.id);
      const givingIds =
        step7Accounts ??
        accounts
          .filter((a) => a.account.type === 'giving')
          .map((a) => a.account.id);

      const sum = (ids: number[]) =>
        accounts
          .filter((a) => ids.includes(a.account.id))
          .reduce((s, a) => s + a.balanceCents, 0);
      const owed = (list: AccountWithBalance[]) =>
        list.reduce((s, a) => s + Math.max(0, -a.balanceCents), 0);
      const mortgages = accounts.filter((a) => a.account.type === 'mortgage');
      const { homeMortgageId, ownsHome, rentsHome } = resolveHome(
        home,
        mortgages.map((a) => a.account.id),
      );
      const downPaymentTarget =
        downPayment ?? downPaymentFallbackCents(legacyHomePrice, legacyTarget);
      const step3bCents = sum(step3bIds);

      const { startDate, endDateExclusive } = trailingMonthsWindow(3);
      const [totals, retirementCents] = await Promise.all([
        reportsRepo.incomeAndSpendingInRange(
          db,
          boardId,
          startDate,
          endDateExclusive,
        ),
        reportsRepo.depositsIntoAccountsInRange(
          db,
          boardId,
          ids4,
          startDate,
          endDateExclusive,
        ),
      ]);

      const input = {
        step1Linked: ids1.length > 0,
        step1Cents: sum(ids1),
        nonMortgageDebtCents: owed(
          accounts.filter(
            (a) =>
              a.account.type === 'credit_card' || a.account.type === 'loan',
          ),
        ),
        step3Cents: sum(ids3),
        avgMonthlySpendingCents: Math.round(totals.spendingCents / 3),
        step3bDone:
          manual.step3b ||
          (step3bIds.length > 0 && step3bCents >= downPaymentTarget),
        rentsHome,
        step4Linked: ids4.length > 0,
        avgMonthlyIncomeCents: Math.round(totals.incomeCents / 3),
        avgMonthlyRetirementCents: Math.round(retirementCents / 3),
        step5Linked: step5Ids.length > 0,
        step5Cents: sum(step5Ids),
        step5TargetCents: step5Target,
        ownsHome,
        mortgageDebtCents: owed(
          mortgages.filter((a) => a.account.id === homeMortgageId),
        ),
        step7Linked: step7Categories.length > 0 || givingIds.length > 0,
        donationCentsThisYear: 0,
        manual,
      };
      let result = babyStepsProgress(input);
      // Giving is only read once the first six are done.
      if (result.current === 6 && input.step7Linked) {
        const year = currentYearWindow();
        const [spent, setAside] = await Promise.all([
          reportsRepo.categorySpendingInRange(
            db,
            boardId,
            step7Categories,
            year.startDate,
            year.endDateExclusive,
          ),
          reportsRepo.depositsIntoAccountsInRange(
            db,
            boardId,
            givingIds,
            year.startDate,
            year.endDateExclusive,
          ),
        ]);
        result = babyStepsProgress({
          ...input,
          donationCentsThisYear: spent + setAside,
        });
      }
      if (!cancelled) setProgress(result);
    })();
    return () => {
      cancelled = true;
    };
  }, [boardId, dataVersion, accounts]);

  return progress;
}
