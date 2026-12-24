import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FlaggedBanner } from '../../components/ui/FlaggedBanner';
import { BackupBanner } from '../../components/ui/BackupBanner';
import { slimBanner } from '../../components/ui/slimBanner';
import { ScreenContainer } from '../../components/ui/ScreenContainer';
import { RowMenuButton } from '../../components/ui/RowMenuButton';
import { PromptModal } from '../../components/ui/PromptModal';
import { DisclosureChevron } from '../../components/ui/DisclosureChevron';
import { PendingScheduledTransactionsModal } from '../../components/ui/PendingScheduledTransactionsModal';
import { CategoryAssignPanel } from './CategoryAssignPanel';
import { TakeFromSheet } from './TakeFromSheet';
import { MoveToGroupSheet } from './MoveToGroupSheet';
import { PlanAttention } from './PlanAttention';
import { AssignUnplannedSheet, suggestAssignments } from './AssignUnplannedSheet';
import { FlowHeader } from './FlowHeader';
import { SpendCalendar } from './SpendCalendar';
import { FlowCategoryRow } from './FlowCategoryRow';
import { AllTransactionsRow } from '../../components/ui/AllTransactionsRow';
import { FlowLinks } from './FlowLinks';
import { useBudget } from '../../hooks/useBudget';
import { usePendingScheduledTransactions } from '../../hooks/usePendingScheduledTransactions';
import { useAppStore } from '../../state/useAppStore';
import { getDb } from '../../db/client';
import * as categoriesRepo from '../../db/repositories/categoriesRepo';
import * as budgetsRepo from '../../db/repositories/budgetsRepo';
import {
  previousMonth,
  lastNMonths,
  formatMonthLabel,
  currentMonth,
} from '../../domain/month';
import { formatMoney } from '../../domain/money';
import { useI18n, localeTag } from '../../i18n';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import type { CategoryBudgetItem } from '../../hooks/useBudget';
import type { Category, CategoryGroup } from '../../domain/types';
import type { BudgetStackParamList, RootStackParamList } from '../../navigation/types';

type Nav = NativeStackNavigationProp<BudgetStackParamList, 'BudgetHome'>;


type PromptState =
  | { type: 'newGroup' }
  | { type: 'newCategory'; groupId: number }
  | { type: 'renameGroup'; groupId: number; initial: string }
  | { type: 'renameCategory'; categoryId: number; initial: string }
  | null;

const spentOf = (item: CategoryBudgetItem) =>
  Math.max(0, -item.activityThisMonthCents);

export function BudgetScreen() {
  const { t, language } = useI18n();
  const navigation = useNavigation<Nav>();
  const rootNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const month = useAppStore((s) => s.currentMonth);
  const setMonth = useAppStore((s) => s.setCurrentMonth);
  const bumpDataVersion = useAppStore((s) => s.bumpDataVersion);
  const boardId = useAppStore((s) => s.currentBoardId);
  const dataVersion = useAppStore((s) => s.dataVersion);
  const {
    groups,
    itemsByGroup,
    unassignedCents,
    setAssigned,
    moveAssigned,
  } = useBudget(month);
  const totalSpentCents = useMemo(
    () =>
      Object.values(itemsByGroup)
        .flat()
        .reduce((sum, item) => sum + spentOf(item), 0),
    [itemsByGroup],
  );
  const totalAssignedCents = useMemo(
    () =>
      Object.values(itemsByGroup)
        .flat()
        .reduce((sum, item) => sum + item.assignedThisMonthCents, 0),
    [itemsByGroup],
  );
  const outOfMoney = useMemo(
    () => Object.values(itemsByGroup).flat().filter((i) => i.balanceCents < 0),
    [itemsByGroup],
  );
  const { pending, approve } = usePendingScheduledTransactions();
  const [pendingModalOpen, setPendingModalOpen] = useState(false);

  // "Usual" per category: its average month over the last 12.
  const [avgSpentByCategory, setAvgSpentByCategory] = useState<
    Record<number, number>
  >({});
  useEffect(() => {
    (async () => {
      const db = await getDb();
      setAvgSpentByCategory(
        await budgetsRepo.averageMonthlySpentByCategory(db, boardId, month),
      );
    })();
  }, [month, boardId, dataVersion]);

  // Trailing 12 months before this one: the usual pace in the header.
  const [avgMonthlySpentCents, setAvgMonthlySpentCents] = useState<
    number | null
  >(null);
  useEffect(() => {
    (async () => {
      const db = await getDb();
      const months = lastNMonths(previousMonth(month), 12);
      const totals = await budgetsRepo.totalActivityByMonth(db, boardId, months);
      const spentByMonth = months.map((m) => Math.max(0, -(totals[m] ?? 0)));
      setAvgMonthlySpentCents(
        Math.round(
          spentByMonth.reduce((sum, v) => sum + v, 0) / spentByMonth.length,
        ),
      );
    })();
  }, [month, boardId, dataVersion]);

  const [calendarOpen, setCalendarOpen] = useState(false);

  const scrollRef = useRef<ScrollView>(null);
  // Group offsets in the scroll content plus row offsets in their group:
  // where the assign panel's bottom is, to scroll it into view.
  const groupYs = useRef(new Map<number, number>());
  const rowBoxes = useRef(new Map<number, { y: number; height: number }>());
  const viewportHeight = useRef(0);
  const [collapsedGroupIds, setCollapsedGroupIds] = useState<number[]>([]);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [assigningId, setAssigningId] = useState<number | null>(null);
  const [prompt, setPrompt] = useState<PromptState>(null);
  const [moving, setMoving] = useState<CategoryBudgetItem | null>(null);
  const [takeFrom, setTakeFrom] = useState<{
    target: CategoryBudgetItem;
    cents: number;
  } | null>(null);

  const [assignOpen, setAssignOpen] = useState(false);
  const suggestions = useMemo(
    () => suggestAssignments(outOfMoney, unassignedCents),
    [outOfMoney, unassignedCents],
  );
  const applySuggested = async () => {
    setAssignOpen(false);
    for (const s of suggestions)
      await setAssigned(s.item.category.id, s.item.assignedThisMonthCents + s.cents);
  };

  const saveAssigned = (categoryId: number, cents: number) => {
    setAssigned(categoryId, cents);
    setAssigningId(null);
  };

  const takeFromSources = (target: CategoryBudgetItem, cents: number) =>
    Object.values(itemsByGroup)
      .flat()
      .filter((i) => i.category.id !== target.category.id && i.balanceCents >= cents)
      .sort((a, b) => b.balanceCents - a.balanceCents);

  const pickTakeFrom = async (source: CategoryBudgetItem) => {
    if (!takeFrom) return;
    const { target, cents } = takeFrom;
    setTakeFrom(null);
    setAssigningId(null);
    await moveAssigned(source.category.id, target.category.id, cents);
  };

  const pickTakeFromUnassigned = () => {
    if (!takeFrom) return;
    const { target, cents } = takeFrom;
    setTakeFrom(null);
    setAssigningId(null);
    setAssigned(target.category.id, target.assignedThisMonthCents + cents);
  };

  // An overspent category goes straight to picking a source for the gap;
  // otherwise the amount has to be typed first, in the assign panel.
  const moveMoney = (item: CategoryBudgetItem) => {
    if (item.balanceCents < 0)
      setTakeFrom({ target: item, cents: -item.balanceCents });
    else setAssigningId(item.category.id);
  };

  const categoryMenuItems = (item: CategoryBudgetItem) => [
    {
      label: t('budget.moveUp'),
      onPress: () => moveCategory(item.category.id, 'up'),
    },
    {
      label: t('budget.moveDown'),
      onPress: () => moveCategory(item.category.id, 'down'),
    },
    {
      label: t('budget.moveToGroup'),
      onPress: () => {
        setAssigningId(null);
        setMoving(item);
      },
    },
    {
      label: t('common.rename'),
      onPress: () => {
        setAssigningId(null);
        setPrompt({
          type: 'renameCategory',
          categoryId: item.category.id,
          initial: item.category.name,
        });
      },
    },
    {
      label: t('common.delete'),
      destructive: true,
      onPress: () => {
        setAssigningId(null);
        deleteCategory(item.category);
      },
    },
  ];

  const revealRow = (groupId: number, categoryId: number) => {
    const groupY = groupYs.current.get(groupId);
    const row = rowBoxes.current.get(categoryId);
    const viewport = viewportHeight.current;
    if (groupY == null || row == null || viewport === 0) return;
    const bottom = groupY + row.y + row.height;
    scrollRef.current?.scrollTo({
      y: Math.max(0, bottom - viewport + spacing.md),
      animated: true,
    });
  };

  const seeAll = (categoryId: number) => {
    navigation.navigate('Transactions', { categoryId });
    setAssigningId(null);
  };

  const toggleRow = (categoryId: number) => {
    setAssigningId(null);
    setExpandedId((id) => (id === categoryId ? null : categoryId));
  };

  const toggleGroup = (id: number) => {
    setCollapsedGroupIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const submitPrompt = async (value: string) => {
    const db = await getDb();
    if (prompt?.type === 'newGroup')
      await categoriesRepo.createCategoryGroup(db, boardId, value);
    else if (prompt?.type === 'newCategory')
      await categoriesRepo.createCategory(db, boardId, {
        groupId: prompt.groupId,
        name: value,
        icon: null,
      });
    else if (prompt?.type === 'renameGroup')
      await categoriesRepo.renameCategoryGroup(db, prompt.groupId, value);
    else if (prompt?.type === 'renameCategory')
      await categoriesRepo.renameCategory(db, prompt.categoryId, value);
    bumpDataVersion();
    setPrompt(null);
  };

  const deleteGroup = (group: CategoryGroup) => {
    Alert.alert(
      t('budget.deleteGroupConfirmTitle', { name: group.name }),
      t('budget.deleteGroupConfirmMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: async () => {
            const db = await getDb();
            await categoriesRepo.archiveCategoryGroup(db, boardId, group.id);
            bumpDataVersion();
          },
        },
      ],
    );
  };

  const deleteCategory = (category: Category) => {
    Alert.alert(
      t('budget.deleteCategoryConfirmTitle', { name: category.name }),
      t('common.cannotBeUndone'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: async () => {
            const db = await getDb();
            await categoriesRepo.archiveCategory(db, category.id);
            bumpDataVersion();
          },
        },
      ],
    );
  };

  const moveGroup = async (groupId: number, direction: 'up' | 'down') => {
    const db = await getDb();
    await categoriesRepo.moveCategoryGroup(db, boardId, groupId, direction);
    bumpDataVersion();
  };

  const moveToGroup = async (groupId: number) => {
    if (!moving) return;
    const db = await getDb();
    await categoriesRepo.moveCategoryToGroup(db, moving.category.id, groupId);
    setMoving(null);
    bumpDataVersion();
  };

  const moveCategory = async (categoryId: number, direction: 'up' | 'down') => {
    const db = await getDb();
    await categoriesRepo.moveCategory(db, boardId, categoryId, direction);
    bumpDataVersion();
  };

  return (
    <ScreenContainer
      scroll
      scrollRef={scrollRef}
      onScrollViewLayout={(e) => {
        viewportHeight.current = e.nativeEvent.layout.height;
      }}
    >
      <FlowHeader
        month={month}
        spentCents={totalSpentCents}
        usualCents={avgMonthlySpentCents}
        assignedCents={totalAssignedCents}
        onPressMonth={() => setCalendarOpen((o) => !o)}
        calendarOpen={calendarOpen}
      />
      {calendarOpen ? (
        <SpendCalendar
          month={month}
          boardId={boardId}
          dataVersion={dataVersion}
          onSelectMonth={setMonth}
          onSelectDay={(date) => navigation.navigate('Transactions', { date })}
        />
      ) : null}


      <PlanAttention
        over={outOfMoney}
        unassignedCents={unassignedCents}
        onFixOver={moveMoney}
        onAssign={() => setAssignOpen(true)}
      />

      <BackupBanner slim />
      <FlaggedBanner slim skipOverspent />
      {pending.length > 0 ? (
        <Pressable
          style={[styles.slim, styles.slimAmber]}
          onPress={() => setPendingModalOpen(true)}
        >
          <Text style={[styles.slimText, styles.slimAmberText]} numberOfLines={1}>
            {t('budget.pendingApprovals', { count: String(pending.length) })}
          </Text>
          <Text style={styles.slimAmberText}>›</Text>
        </Pressable>
      ) : null}
      <PendingScheduledTransactionsModal
        visible={pendingModalOpen}
        items={pending}
        onApprove={approve}
        onClose={() => setPendingModalOpen(false)}
      />



      {groups.map((group) => {
        const items = itemsByGroup[group.id] ?? [];
        const collapsed = collapsedGroupIds.includes(group.id);
        const groupSpent = items.reduce((s, it) => s + spentOf(it), 0);

        return (
          <View
            key={group.id}
            onLayout={(e) =>
              groupYs.current.set(group.id, e.nativeEvent.layout.y)
            }
          >
            <View style={styles.groupHeader}>
              <Pressable
                style={styles.groupHeaderMain}
                onPress={() => toggleGroup(group.id)}
              >
                <Text style={styles.groupLabel}>{group.name}</Text>
                <DisclosureChevron expanded={!collapsed} size={12} />
              </Pressable>
              <Text style={styles.groupSub}>{formatMoney(groupSpent)}</Text>
              <RowMenuButton
                title={group.name}
                items={[
                  {
                    label: t('budget.addCategory'),
                    onPress: () =>
                      setPrompt({ type: 'newCategory', groupId: group.id }),
                  },
                  {
                    label: t('budget.newGroupButton'),
                    onPress: () => setPrompt({ type: 'newGroup' }),
                  },
                  {
                    label: t('budget.renameGroup'),
                    onPress: () =>
                      setPrompt({
                        type: 'renameGroup',
                        groupId: group.id,
                        initial: group.name,
                      }),
                  },
                  {
                    label: t('budget.moveUp'),
                    onPress: () => moveGroup(group.id, 'up'),
                  },
                  {
                    label: t('budget.moveDown'),
                    onPress: () => moveGroup(group.id, 'down'),
                  },
                  {
                    label: t('budget.deleteGroup'),
                    destructive: true,
                    onPress: () => deleteGroup(group),
                  },
                ]}
              />
            </View>
            {collapsed ? null : items.length === 0 ? (
              <Text style={styles.emptyGroup}>
                {t('budget.noCategoriesYet')}
              </Text>
            ) : (
              items.map((item) => {
                const id = item.category.id;
                const expanded = expandedId === id;
                const assigning = expanded && assigningId === id;
                const usual = avgSpentByCategory[id] ?? 0;
                const menuItems = categoryMenuItems(item);
                const menuTitle = `${item.category.icon ? item.category.icon + ' ' : ''}${item.category.name}`;
                return (
                  <View
                    key={id}
                    onLayout={(e) => {
                      const { y, height } = e.nativeEvent.layout;
                      rowBoxes.current.set(id, { y, height });
                      if (assigning) revealRow(group.id, id);
                    }}
                  >
                    <FlowCategoryRow
                      item={item}
                      usualCents={usual}
                      expanded={expanded}
                      onToggle={() => toggleRow(id)}
                      month={month}
                      boardId={boardId}
                      dataVersion={dataVersion}
                      onPlanned={() =>
                        setAssigningId((cur) => (cur === id ? null : id))
                      }
                      onMoveMoney={() => moveMoney(item)}
                      onSeeAll={() => seeAll(id)}
                      menuItems={menuItems}
                      menuTitle={menuTitle}
                    >
                      {assigning ? (
                        <CategoryAssignPanel
                          initialCents={item.assignedThisMonthCents}
                          unassignedCents={unassignedCents}
                          avgSpentCents={usual}
                          rolloverCents={
                            item.balanceCents -
                            item.assignedThisMonthCents -
                            item.activityThisMonthCents
                          }
                          closed={month < currentMonth()}
                          currentMonthLabel={formatMonthLabel(
                            currentMonth(),
                            localeTag(language),
                          )}
                          onSave={(cents) => saveAssigned(id, cents)}
                          onHistory={() => seeAll(id)}
                          balanceCents={item.balanceCents}
                          onTakeFrom={(cents) =>
                            setTakeFrom({ target: item, cents })
                          }
                          menuItems={menuItems}
                          menuTitle={menuTitle}
                          onLaidOut={() => revealRow(group.id, id)}
                        />
                      ) : null}
                    </FlowCategoryRow>
                  </View>
                );
              })
            )}
          </View>
        );
      })}
      <FlowLinks month={month} />
      <AllTransactionsRow onPress={() => navigation.navigate('Transactions')} />
      <View style={{ height: 80 }} />

      {assignOpen ? (
        <AssignUnplannedSheet
          unassignedCents={unassignedCents}
          suggestions={suggestions}
          onApply={applySuggested}
          onPick={() => setAssignOpen(false)}
          onAccount={() => {
            setAssignOpen(false);
            rootNavigation.navigate('AddTransaction');
          }}
          onClose={() => setAssignOpen(false)}
        />
      ) : null}
      {moving ? (
        <MoveToGroupSheet
          name={moving.category.name}
          groups={groups}
          currentGroupId={moving.category.groupId}
          onPick={moveToGroup}
          onClose={() => setMoving(null)}
        />
      ) : null}
      {takeFrom ? (
        <TakeFromSheet
          cents={takeFrom.cents}
          targetName={takeFrom.target.category.name}
          sources={takeFromSources(takeFrom.target, takeFrom.cents)}
          unassignedCents={unassignedCents}
          onPickUnassigned={pickTakeFromUnassigned}
          onPick={pickTakeFrom}
          onClose={() => setTakeFrom(null)}
        />
      ) : null}

      <PromptModal
        visible={prompt != null}
        title={
          prompt?.type === 'newGroup'
            ? t('budget.newGroupTitle')
            : prompt?.type === 'newCategory'
              ? t('budget.newCategoryTitle')
              : prompt?.type === 'renameGroup'
                ? t('budget.renameGroup')
                : t('budget.renameCategory')
        }
        placeholder={
          prompt?.type === 'newGroup' || prompt?.type === 'renameGroup'
            ? t('budget.groupNamePlaceholder')
            : t('budget.categoryNamePlaceholder')
        }
        initialValue={prompt && 'initial' in prompt ? prompt.initial : ''}
        onCancel={() => setPrompt(null)}
        onSubmit={submitPrompt}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  slim: {
    ...slimBanner.banner,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  slimText: { ...slimBanner.text, flex: 1, fontWeight: '600' },
  slimNegative: { backgroundColor: colors.negativeTint },
  slimNegativeText: { color: colors.negative },
  slimAmber: { backgroundColor: colors.amberTint },
  slimAmberText: { color: colors.amber },
  breakdownCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: spacing.md,
    gap: 6,
  },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between' },
  breakdownTotalRow: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 6,
    marginTop: 2,
  },
  breakdownLabel: { fontSize: 13, color: colors.textMuted },
  breakdownValue: { fontSize: 13, color: colors.text, fontWeight: '600' },
  breakdownTotalLabel: { fontSize: 13, color: colors.text, fontWeight: '700' },
  breakdownTotalValue: { fontSize: 13, color: colors.text, fontWeight: '700' },
  breakdownNote: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
    marginTop: 2,
  },
  breakdownAdvice: {
    fontSize: 12,
    color: colors.negative,
    fontWeight: '600',
    lineHeight: 17,
  },
  breakdownWarning: { fontSize: 12, color: colors.negative, lineHeight: 17 },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 2,
    paddingTop: 4,
    paddingBottom: 3,
  },
  groupHeaderMain: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  groupLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  groupSub: {
    marginLeft: 'auto',
    fontSize: 11,
    fontWeight: '600',
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  emptyGroup: {
    fontSize: 12,
    color: colors.textMuted,
    paddingHorizontal: 2,
    paddingVertical: 6,
  },
});
