import { useEffect, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getDb } from '../../db/client';
import * as reportsRepo from '../../db/repositories/reportsRepo';
import type {
  CategorySpend,
  CategoryTrendPoint,
} from '../../db/repositories/reportsRepo';
import { monthsBetween } from '../../domain/month';
import { OTHERS_ID } from '../../domain/categoryTrends';
import type { BudgetStackParamList } from '../../navigation/types';
import { useAppStore } from '../../state/useAppStore';

// One entry per kind, keyed by board + month + dataVersion; the in-flight
// promise is shared so two open sections never run the same query twice.
const cache = new Map<string, { key: string; promise: Promise<unknown>; value?: unknown }>();

function useCached<T>(kind: string, key: string, load: () => Promise<T>): T | null {
  const hit = cache.get(kind);
  const [value, setValue] = useState<T | null>(
    hit?.key === key && 'value' in hit ? (hit.value as T) : null,
  );
  useEffect(() => {
    let entry = cache.get(kind);
    if (entry?.key !== key) {
      const promise = load();
      const fresh: { key: string; promise: Promise<unknown>; value?: unknown } = { key, promise };
      promise.then(
        (v) => {
          fresh.value = v;
        },
        () => {
          if (cache.get(kind) === fresh) cache.delete(kind);
        },
      );
      cache.set(kind, fresh);
      entry = fresh;
    }
    let live = true;
    entry.promise.then(
      (v) => {
        if (live) setValue(v as T);
      },
      () => {},
    );
    return () => {
      live = false;
    };
    // load is derived from key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, key]);
  return value;
}

function useKey(month: string) {
  const boardId = useAppStore((s) => s.currentBoardId);
  const dataVersion = useAppStore((s) => s.dataVersion);
  return { boardId, key: `${boardId}:${month}:${dataVersion}` };
}

export function useMonthSpending(month: string): CategorySpend[] | null {
  const { boardId, key } = useKey(month);
  return useCached('spending', key, async () =>
    reportsRepo.spendingByCategory(await getDb(), boardId, month),
  );
}

export interface TrendData {
  points: CategoryTrendPoint[];
  months: string[];
}

export function useCategoryTrend(month: string): TrendData | null {
  const { boardId, key } = useKey(month);
  return useCached('trend', key, async () => {
    const db = await getDb();
    const earliest = await reportsRepo.earliestTransactionMonth(db, boardId);
    const months = monthsBetween(earliest ?? month, month);
    const points = await reportsRepo.spendingByCategoryOverMonths(db, boardId, months);
    return { points, months };
  });
}

type Nav = NativeStackNavigationProp<BudgetStackParamList, 'BudgetHome'>;

// "All others" is synthetic: Transactions matches the set it's made of.
export function useOpenCategoryTransactions(month: string) {
  const navigation = useNavigation<Nav>();
  return (categoryId: number, otherIds: number[]) =>
    categoryId === OTHERS_ID
      ? navigation.navigate('Transactions', { categoryIds: otherIds, month })
      : navigation.navigate('Transactions', { categoryId, month });
}
