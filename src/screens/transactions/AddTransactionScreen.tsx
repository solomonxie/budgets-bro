import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ActionSheetIOS,
  Alert,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppStore } from '../../state/useAppStore';
import { useAccounts } from '../../hooks/useAccounts';
import { useCategories } from '../../hooks/useCategories';
import { usePayees } from '../../hooks/usePayees';
import { getDb } from '../../db/client';
import * as transactionsRepo from '../../db/repositories/transactionsRepo';
import * as payeesRepo from '../../db/repositories/payeesRepo';
import * as scheduledTransactionsRepo from '../../db/repositories/scheduledTransactionsRepo';
import {
  DropdownField,
  DropdownOption,
} from '../../components/ui/DropdownField';
import { BlinkingCaret } from '../../components/ui/BlinkingCaret';
import { SearchableDropdownField } from '../../components/ui/SearchableDropdownField';
import { PromptModal } from '../../components/ui/PromptModal';
import { FieldCard, FieldRow } from '../../components/ui/FieldCard';
import {
  ExpandedPanel,
  ExpandingFieldGroup,
  PanelRevealContext,
  useExpandingField,
} from '../../components/ui/ExpandingField';
import {
  isLoanLikeType,
  isSpendingAccountType,
} from '../../domain/accountKind';
import { NumberPad } from '../../components/ui/NumberPad';
import { DateField } from '../../components/ui/DateField';
import { PurchaseItemsField } from '../../components/ui/PurchaseItemsField';
import { scanReceipt } from './scanReceipt';
import { useTrackedPrices } from '../../hooks/useTrackedPrices';
import { RepeatField } from '../../components/ui/RepeatField';
import { ConflictCard } from '../../components/ui/ConflictCard';
import { useRowConflicts } from '../../hooks/useSyncConflicts';
import { resolveConflict } from '../../sync/conflicts';
import { useI18n } from '../../i18n';
import * as budgetsRepo from '../../db/repositories/budgetsRepo';
import {
  spendImpact,
} from '../../domain/spendImpact';
import type { SpendImpactBasis } from '../../domain/spendImpact';
import { formatMoney } from '../../domain/money';
import {
  AmountExpression,
  EMPTY_AMOUNT,
  amountCents,
  amountFromCents,
  isEmptyAmount,
  formatAmountExpression,
  formatAmountParts,
} from '../../domain/amountExpression';
import {
  formatPurchaseItems,
  itemPriceCents,
  parsePurchaseItems,
} from '../../domain/purchaseItems';
import type { PurchaseItem } from '../../domain/purchaseItems';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { currentDateISO, currentMonth, lastNMonths } from '../../domain/month';
import type { RecurrenceRule } from '../../domain/recurrence';
import type { RootStackParamList } from '../../navigation/types';

const BLANK_ITEM: PurchaseItem = { key: '', value: '' };

function withBlankRow(items: PurchaseItem[]): PurchaseItem[] {
  return [...items, BLANK_ITEM];
}

const DEFAULT_RULE: RecurrenceRule = {
  frequency: 'monthly',
  intervalN: 1,
  daysOfWeekMask: null,
};

// The large row a panel unfolds from, plus a little air above it.
const PANEL_ROW_ALLOWANCE = 50 + spacing.sm;

type Nav = NativeStackNavigationProp<RootStackParamList, 'AddTransaction'>;
type Route = RouteProp<RootStackParamList, 'AddTransaction'>;

// A pushed page, not a sheet: back button top-left, swipe right from
// anywhere to leave (see RootNavigator's fullScreenGestureEnabled). It used
// to be a pageSheet you dismissed by dragging down, which fought the
// scrolling form underneath it.
function CategoryChips({
  groups,
  categories,
  selectedId,
  labelOf,
  uncategorizedLabel,
  onPick,
}: {
  groups: { id: number; name: string }[];
  categories: { id: number; groupId: number; icon: string | null; name: string }[];
  selectedId: number | null;
  labelOf: (c: { icon: string | null; name: string }) => string;
  uncategorizedLabel: string;
  onPick: (id: number | null) => void;
}) {
  const shownGroups = groups.filter((g) =>
    categories.some((c) => c.groupId === g.id),
  );
  return (
    <View>
      {shownGroups.map((g) => (
        <View key={g.id}>
          <Text style={styles.groupCap}>{g.name}</Text>
          <View style={styles.chipWrap}>
            {categories
              .filter((c) => c.groupId === g.id)
              .map((c) => (
                <Pressable
                  key={c.id}
                  style={[styles.chip, selectedId === c.id && styles.chipOn]}
                  onPress={() => onPick(c.id)}
                >
                  <Text style={[styles.chipText, selectedId === c.id && styles.chipTextOn]}>
                    {labelOf(c)}
                  </Text>
                </Pressable>
              ))}
          </View>
        </View>
      ))}
      <View style={styles.chipWrap}>
        <Pressable
          style={[styles.chip, selectedId == null && styles.chipOn]}
          onPress={() => onPick(null)}
        >
          <Text style={[styles.chipText, selectedId == null && styles.chipTextOn]}>
            {uncategorizedLabel}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

export function AddTransactionScreen() {
  // Every picker below opens in place: its options unfold in the row's own
  // space and push the pad down, rather than a sheet covering the amount and
  // the fields already filled in (see ExpandingField).
  return (
    <ExpandingFieldGroup>
      <AddTransactionForm />
    </ExpandingFieldGroup>
  );
}

function AddTransactionForm() {
  const { t } = useI18n();
  const navigation = useNavigation<Nav>();
  const params = useRoute<Route>().params;
  const editingTransactionId = params?.transactionId ?? null;
  const presetAccountId = params?.presetAccountId ?? null;
  const insets = useSafeAreaInsets();
  const bumpDataVersion = useAppStore((s) => s.bumpDataVersion);
  const boardId = useAppStore((s) => s.currentBoardId);
  const { accounts } = useAccounts();
  const { groups, categories } = useCategories();
  const { payees } = usePayees('usage');
  const isEditing = editingTransactionId != null;

  // Typed on the page's own calculator pad — digits read right-to-left as
  // cents, plus one pending arithmetic operation. No TextInput behind the
  // number at all (see domain/amountExpression).
  const [amount, setAmount] = useState<AmountExpression>(EMPTY_AMOUNT);
  const { total: amountDisplay, sub: amountSub } = formatAmountParts(amount);
  const [direction, setDirection] = useState<'out' | 'in'>('out');
  const [payee, setPayee] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [accountId, setAccountId] = useState<number | null>(null);
  const [memo, setMemo] = useState('');
  // The payee row's ✎, mid-picker. Renaming is the only edit a payee has:
  // it names money that did move, so there is nothing to delete, and giving
  // it a name already in the list merges the two (payeesRepo).
  const [renamingPayee, setRenamingPayee] = useState<{
    id: number;
    name: string;
  } | null>(null);
  // Typed rows, blank ones included; saved sanitized.
  const [itemRows, setItemRows] = useState<PurchaseItem[]>([BLANK_ITEM]);
  const memoRef = useRef<View>(null);
  const memoInputRef = useRef<TextInput>(null);
  const { names: itemNames } = useTrackedPrices();

  const itemsField = useExpandingField();
  const itemsOpen = itemsField?.expanded ?? false;
  const itemsRef = useRef<View>(null);
  const itemsSummary = itemRows
    .map((item) => item.key.trim())
    .filter(Boolean)
    .join(', ');
  // While a price is picked, the pad types it instead of the amount.
  const [priceRow, setPriceRow] = useState<number | null>(null);
  const [priceExpr, setPriceExpr] = useState<AmountExpression>(EMPTY_AMOUNT);
  const [nameToFocus, setNameToFocus] = useState<{
    index: number;
    seq: number;
  } | null>(null);
  const [scanning, setScanning] = useState(false);
  // Opened with no amount yet, the amount is the items' sum — nothing to
  // type twice — until the amount itself is typed.
  const amountFollowsItems = useRef(false);

  // The memo sits near the bottom of a long form, so the keyboard opens
  // straight over it. Nothing scrolls a focused input into view on its own
  // here, so the row says where it is and the page scrolls by exactly the
  // overlap. The scroll view's keyboard inset is what gives it
  // room to scroll that far.
  const scrollRef = useRef<ScrollView>(null);
  const scrollFrameRef = useRef<View>(null);
  const scrollY = useRef(0);
  const rowToReveal = useRef<View | null>(null);

  const revealNode = useCallback((node: View | null, keyboardTop: number) => {
    node?.measureInWindow((_x, y, _w, height) => {
      const overlap = y + height + spacing.md - keyboardTop;
      if (overlap > 0)
        scrollRef.current?.scrollTo({
          y: scrollY.current + overlap,
          animated: true,
        });
    });
  }, []);

  // Two ways in: the keyboard is already up (switching between item rows),
  // or it is about to come up and its height isn't known until it does.
  const revealRow = useCallback(
    (node: View | null) => {
      rowToReveal.current = node;
      const metrics = Keyboard.metrics();
      if (node && metrics)
        setTimeout(() => revealNode(node, metrics.screenY), 60);
    },
    [revealNode],
  );

  // The pad is pinned under the scroll, so "in view" is above it: scroll a
  // node just clear of the bottom, or to the top when `toTop`.
  const revealAbovePad = useCallback((node: View | null, toTop = false) => {
    const frame = scrollFrameRef.current;
    if (!node || !frame) return;
    frame.measureInWindow((_fx, fy, _fw, fh) =>
      node.measureInWindow((_x, y, _w, h) => {
        const below = y + h + spacing.md - (fy + fh);
        const above = fy + spacing.sm - y;
        const by = toTop
          ? y - fy - spacing.sm
          : below > 0
            ? below
            : above > 0
              ? -above
              : 0;
        if (by !== 0)
          scrollRef.current?.scrollTo({
            y: Math.max(0, scrollY.current + by),
            animated: true,
          });
      }),
    );
  }, []);

  // An unfolded picker would otherwise open behind the pad: lift it clear,
  // but never so far that the row it unfolded from leaves the top.
  const revealPanel = useCallback((panel: View) => {
    const frame = scrollFrameRef.current;
    if (!frame) return;
    frame.measureInWindow((_fx, fy, _fw, fh) =>
      panel.measureInWindow((_x, y, _w, h) => {
        const below = y + h + spacing.md - (fy + fh);
        const by = Math.min(below, y - fy - PANEL_ROW_ALLOWANCE);
        if (by > 0)
          scrollRef.current?.scrollTo({
            y: scrollY.current + by,
            animated: true,
          });
      }),
    );
  }, []);

  const focusPrice = (index: number, rows = itemRows) => {
    const next = index < rows.length ? rows : [...rows, BLANK_ITEM];
    if (next !== rows) setItemRows(next);
    Keyboard.dismiss();
    setPriceRow(index);
    setPriceExpr(amountFromCents(itemPriceCents(next[index].value) ?? 0));
  };

  const focusName = (index: number, rows = itemRows) => {
    if (index >= rows.length) setItemRows([...rows, BLANK_ITEM]);
    setPriceRow(null);
    setNameToFocus({ index, seq: Date.now() });
  };

  // On to the next row's name, reusing a blank last row rather than
  // stacking empty ones.
  const nextName = (index: number, rows = itemRows) => {
    const last = rows[rows.length - 1];
    const lastBlank = !last.key.trim() && !last.value;
    if (index + 1 < rows.length) return focusName(index + 1, rows);
    if (lastBlank) return focusName(rows.length - 1, rows);
    focusName(rows.length, rows);
  };

  const typePrice = (expr: AmountExpression) => {
    if (priceRow == null) return;
    setPriceExpr(expr);
    const cents = amountCents(expr);
    const rows = itemRows.map((item, i) =>
      i === priceRow
        ? { ...item, value: cents ? (cents / 100).toFixed(2) : '' }
        : item,
    );
    setItemRows(rows);
    if (amountFollowsItems.current) {
      const sum = rows.reduce(
        (total, item) => total + (itemPriceCents(item.value) ?? 0),
        0,
      );
      setAmount(sum ? amountFromCents(sum) : EMPTY_AMOUNT);
    }
  };

  const typeAmount = (expr: AmountExpression) => {
    amountFollowsItems.current = false;
    setAmount(expr);
  };

  // The pad's Next: a price with no name yet goes to its name; else on to
  // the next item's name.
  const padNext = () => {
    if (priceRow == null) return;
    if (!itemRows[priceRow]?.key.trim()) focusName(priceRow);
    else nextName(priceRow);
  };

  const toggleItems = () => {
    Keyboard.dismiss();
    if (itemsOpen) {
      itemsField?.close();
      return;
    }
    itemsField?.toggle();
    if (isEmptyAmount(amount)) amountFollowsItems.current = true;
    const last = itemRows[itemRows.length - 1];
    focusName(
      !last.key.trim() && !last.value ? itemRows.length - 1 : itemRows.length,
    );
  };

  // Opened, or the pad moved rows: bring it into view above the pad.
  useEffect(() => {
    if (!itemsOpen) {
      setPriceRow(null);
      return;
    }
    const timer = setTimeout(() => revealAbovePad(itemsRef.current, true), 60);
    return () => clearTimeout(timer);
  }, [itemsOpen, revealAbovePad]);

  const scanItems = (source: 'camera' | 'library') => {
    setScanning(true);
    scanReceipt(source, { knownNames: itemNames })
      .then((receipt) => {
        if (!receipt) return;
        if (receipt.items.length === 0) {
          Alert.alert(t('receiptScan.nothingFound'));
          return;
        }
        setItemRows((rows) => [
          ...rows.filter((item) => item.key.trim() || item.value),
          ...receipt.items.map((item) => ({
            key: item.name,
            value: (item.priceCents / 100).toFixed(2),
          })),
          BLANK_ITEM,
        ]);
        setPriceRow(null);
        if (receipt.totalCents && isEmptyAmount(amount))
          setAmount(amountFromCents(receipt.totalCents));
      })
      .catch((e: Error) => Alert.alert(t('receiptScan.failed'), e.message))
      .finally(() => setScanning(false));
  };

  const chooseScanSource = () =>
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [
          t('receiptScan.camera'),
          t('receiptScan.library'),
          t('common.cancel'),
        ],
        cancelButtonIndex: 2,
      },
      (index) => {
        if (index === 0) scanItems('camera');
        else if (index === 1) scanItems('library');
      },
    );

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', (e) => {
      const node = rowToReveal.current;
      // After the avoiding-view has finished lifting, or the measurement is
      // of where the row used to be.
      if (node)
        setTimeout(() => revealNode(node, e.endCoordinates.screenY), 60);
    });
    return () => sub.remove();
  }, [revealNode]);
  const realAccounts = accounts;
  // A loan/mortgage row is half of a payment pair, and every leg names the
  // account across from it, never itself (migration 027). So the payee here
  // is the *paying* account: read out when editing (rewriting it would
  // orphan the pair — and pinning it to this account's own name, which this
  // used to do, quietly undid that migration one row at a time), and picked
  // from the other accounts when entering a new payment from this page.
  const selectedAccount = accounts.find(
    (a) => a.account.id === accountId,
  )?.account;
  const isLoanAccount =
    selectedAccount != null && isLoanLikeType(selectedAccount.type);
  const payeeReadOnly = isLoanAccount && isEditing;
  // Only an account can pay a loan: a typed name would make a plain payee,
  // which posts no mirror leg and leaves the payment one-sided.
  const payeeOptions = useMemo(
    () =>
      isLoanAccount && !isEditing
        ? payees.filter(
            (p) => p.linkedAccountId != null && p.linkedAccountId !== accountId,
          )
        : payees,
    [payees, isLoanAccount, isEditing, accountId],
  );
  const payeePickerOptions = useMemo(
    () =>
      payeeOptions.map((p) => ({
        id: p.id,
        label: p.name,
        badge:
          p.linkedAccountId != null ? t('payeePicker.accountBadge') : undefined,
        editable: p.linkedAccountId == null,
      })),
    [payeeOptions, t],
  );
  // Opened from an account's page, the account is the context you came from,
  // not a field — and an existing loan row cannot move accounts at all
  // without orphaning its mirror.
  // Both locks render the account's name, so neither can engage before the
  // account is resolved: `accounts` loads async and `accountId` is set by an
  // effect, so the first render of a preset-opened form has neither yet.
  const accountLocked =
    selectedAccount != null &&
    ((isLoanAccount && isEditing) || presetAccountId != null);
  // A category only means something where money is actually spent out of
  // assigned cash — a cash account or a credit card. Savings and off-budget
  // accounts (Tracking, Asset) have no assigned cash for it to come out of,
  // and a loan account's rows are mirrored payment legs whose category lives
  // on the paying side. Budget activity queries already guard against this
  // (see databases/queries/budgets.ts); the field shouldn't be offered
  // either.
  // Choosing an account-linked payee makes this a transfer: the money is
  // moving between your own accounts, not being spent, and it gets its
  // category when it leaves the other side. Categorising it here would count
  // the same money twice.
  const isTransfer = payees.some(
    (p) => p.name === payee && p.linkedAccountId != null,
  );
  const linkedTarget = accounts.find(
    (a) =>
      a.account.id === payees.find((p) => p.name === payee)?.linkedAccountId,
  )?.account;
  const presetLoanCategoryId =
    linkedTarget && isLoanLikeType(linkedTarget.type)
      ? linkedTarget.loanPaymentCategoryId
      : null;
  const takesCategory =
    selectedAccount != null &&
    isSpendingAccountType(selectedAccount.type) &&
    !isTransfer;
  const [date, setDate] = useState(currentDateISO());
  // Recurring-schedule fields — only offered for a brand-new transaction
  // (see the toggle below); editing an already-posted one has no
  // "make this recurring" path. Nothing posts itself: a due occurrence waits
  // for Approve (see scheduledTransactionsRepo.approveOccurrence).
  const [isScheduled, setIsScheduled] = useState(false);
  const [rule, setRule] = useState<RecurrenceRule>(DEFAULT_RULE);
  const [hasEndDate, setHasEndDate] = useState(false);
  const [endDate, setEndDate] = useState(currentDateISO());

  const { conflicts, refresh: refreshConflicts } = useRowConflicts(
    'transactions',
    editingTransactionId ?? null,
  );
  const memoConflict = conflicts.find((c) => c.field === 'memo');
  const pickMemo = async (value: string | number | null) => {
    if (!memoConflict) return;
    await resolveConflict(await getDb(), memoConflict, value);
    setMemo(value == null ? '' : String(value));
    await refreshConflicts();
    bumpDataVersion();
  };

  useEffect(() => {
    if (editingTransactionId == null) return;
    (async () => {
      const db = await getDb();
      const txn = await transactionsRepo.getTransaction(
        db,
        editingTransactionId,
      );
      if (!txn) return;
      setAmount(amountFromCents(txn.amountCents));
      setDirection(txn.amountCents < 0 ? 'out' : 'in');
      setPayee(txn.payeeName ?? '');
      setCategoryId(txn.categoryId);
      setAccountId(txn.accountId);
      setMemo(txn.memo ?? '');
      setItemRows(withBlankRow(parsePurchaseItems(txn.purchaseItems)));
      setDate(txn.date);
    })();
  }, [editingTransactionId]);

  useEffect(() => {
    // A preset (opened from an account page) always wins; anywhere else it's
    // the cash account you spend from most.
    if (editingTransactionId != null || realAccounts.length === 0) return;
    if (presetAccountId != null) {
      setAccountId((prev) => prev ?? presetAccountId);
      return;
    }
    const fallback =
      realAccounts.find((a) => a.account.type === 'cash')?.account.id ??
      realAccounts.find((a) => isSpendingAccountType(a.account.type))?.account
        .id ??
      realAccounts[0].account.id;
    let cancelled = false;
    (async () => {
      const id = await transactionsRepo.getMainSpendingAccountId(
        await getDb(),
        boardId,
        `${lastNMonths(currentMonth(), 3)[0]}-01`,
      );
      const known = realAccounts.some((a) => a.account.id === id);
      if (!cancelled) setAccountId((prev) => prev ?? (known ? id : fallback));
    })();
    return () => {
      cancelled = true;
    };
  }, [editingTransactionId, presetAccountId, realAccounts, boardId]);

  // A schedule belongs to an account, so it's only offered on a new entry
  // opened from that account's page — any type, either direction (a loan's
  // payment is an inflow).
  const canRepeat = !isEditing && presetAccountId != null;

  const selectPayee = async (name: string, id: number) => {
    setPayee(name);
    const db = await getDb();
    const lastCategoryId = await transactionsRepo.getLastCategoryIdForPayee(
      db,
      id,
    );
    if (lastCategoryId != null) setCategoryId(lastCategoryId);
  };

  const presetPayee = params?.presetPayee;
  useEffect(() => {
    if (!presetPayee) return;
    if (presetPayee.id != null) selectPayee(presetPayee.name, presetPayee.id);
    else setPayee(presetPayee.name);
    // Once, on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submitPayeeRename = async (name: string) => {
    if (!renamingPayee) return;
    const db = await getDb();
    const result = await payeesRepo.renameOrMergePayee(
      db,
      boardId,
      renamingPayee.id,
      name,
    );
    if (result === 'nameBelongsToAccount') {
      Alert.alert(
        t('payeePicker.renameBlockedTitle'),
        t('payeePicker.renameBlockedMessage'),
      );
      return;
    }
    // The form holds the payee by name, not id, so a rename of the one
    // currently picked has to follow it here too.
    if (payee === renamingPayee.name) setPayee(name.trim());
    setRenamingPayee(null);
    bumpDataVersion();
  };

  const [payeeSignal, setPayeeSignal] = useState(0);
  const [categorySignal, setCategorySignal] = useState(0);
  const demo = params?.demo;
  useEffect(() => {
    if (demo === 'math')
      setAmount({ leftCents: 1250, operator: '+', digits: '800' });
    if (demo === 'income') {
      setDirection('in');
      setAmount({ leftCents: 200000, operator: '−', digits: '15000' });
    }
    if (demo === 'long')
      setAmount({ leftCents: 987654321, operator: '×', digits: '123456' });
    if (demo === 'category') {
      setAmount({ leftCents: 1250, operator: null, digits: '1250' });
      setTimeout(() => setCategorySignal((n) => n + 1), 600);
    }
    if (demo === 'payee') setTimeout(() => setPayeeSignal((n) => n + 1), 600);
  }, [demo]);
  const needsPayee = !payeeReadOnly && !payee;
  const needsCategory =
    direction === 'out' && takesCategory && categoryId == null;
  const needsMore = !isEditing && (needsPayee || needsCategory);
  const next = () => {
    if (needsPayee) setPayeeSignal((n) => n + 1);
    else setCategorySignal((n) => n + 1);
  };

  const save = async () => {
    Keyboard.dismiss();
    const enteredCents = amountCents(amount);
    if (!enteredCents || accountId == null) {
      navigation.goBack();
      return;
    }
    const signedCents = enteredCents * (direction === 'out' ? -1 : 1);
    const db = await getDb();
    // Defense in depth — the field is already hidden where a category means
    // nothing, but never let a stale categoryId slip through after the
    // account or the direction changed under it.
    const categoryIdToSave =
      takesCategory && direction === 'out'
        ? categoryId
        : isTransfer &&
            direction === 'out' &&
            linkedTarget &&
            isLoanLikeType(linkedTarget.type)
          ? (linkedTarget.loanPaymentCategoryId ?? null)
          : null;
    // Whatever the row already names on the other side, unchanged — see
    // payeeReadOnly.
    const payeeToSave = payee;
    if (isScheduled && editingTransactionId == null) {
      await scheduledTransactionsRepo.createScheduledTransaction(db, boardId, {
        accountId,
        categoryId: categoryIdToSave,
        payeeName: payeeToSave,
        memo: memo || null,
        amountCents: signedCents,
        frequency: rule.frequency,
        intervalN: rule.intervalN,
        daysOfWeekMask: rule.daysOfWeekMask,
        nextDate: date,
        endDate: hasEndDate ? endDate : null,
      });
    } else {
      const input = {
        accountId,
        categoryId: categoryIdToSave,
        payeeName: payeeToSave,
        memo: memo || null,
        amountCents: signedCents,
        date,
        purchaseItems: formatPurchaseItems(itemRows),
      };
      if (editingTransactionId != null) {
        await transactionsRepo.updateTransaction(db, boardId, {
          ...input,
          id: editingTransactionId,
        });
      } else {
        await transactionsRepo.createTransaction(db, boardId, input);
      }
    }
    bumpDataVersion();
    navigation.goBack();
  };

  const remove = () => {
    if (editingTransactionId == null) return;
    Keyboard.dismiss();
    Alert.alert(t('spend.deleteConfirmTitle'), t('common.cannotBeUndone'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          const db = await getDb();
          await transactionsRepo.deleteTransactions(db, boardId, [
            editingTransactionId,
          ]);
          bumpDataVersion();
          navigation.goBack();
        },
      },
    ]);
  };

  const directionColor = direction === 'out' ? colors.negative : colors.positive;
  const accountName = selectedAccount?.name ?? '';
  const accountLinkLabel = accountName
    ? t(direction === 'in' ? 'spend.toAccount' : 'spend.fromAccount', {
        name: accountName,
      })
    : t('spend.pickAccount');

  // A ghost copy on the left balances the real one, so the account name
  // stays centred under the amount.
  const repeatPill = (ghost: boolean) => (
    <Pressable
      style={[
        styles.scheduledPill,
        isScheduled && styles.scheduledPillActive,
        ghost && styles.ghost,
      ]}
      disabled={ghost}
      hitSlop={8}
      onPress={() => {
        Keyboard.dismiss();
        setIsScheduled((v) => !v);
      }}
    >
      <Text
        style={[
          styles.scheduledPillText,
          isScheduled && styles.scheduledPillTextActive,
        ]}
      >
        {t(
          isScheduled
            ? 'addTransactionModal.scheduledToggleLabelActive'
            : 'addTransactionModal.scheduledToggleLabel',
        )}
      </Text>
    </Pressable>
  );

  const dateLabel = t(
    isScheduled ? 'addTransactionModal.startDateLabel' : 'common.date',
  );

  const labelOf = (c: { icon: string | null; name: string }) =>
    c.icon ? `${c.icon} ${c.name}` : c.name;
  const chosenCategory = categories.find((c) => c.id === categoryId);
  const categoryLabel = chosenCategory ? labelOf(chosenCategory) : '';
  const categoryPickable = direction === 'out' && takesCategory;
  const loanCategory =
    direction === 'out' &&
    isTransfer &&
    linkedTarget != null &&
    isLoanLikeType(linkedTarget.type);
  const loanCategoryLabel = (() => {
    if (!loanCategory) return '';
    const c = categories.find((cat) => cat.id === presetLoanCategoryId);
    return c ? labelOf(c) : t('common.uncategorized');
  })();

  const cell = (
    text: string,
    placeholder: string,
    align: 'left' | 'right',
    onPress: (() => void) | null,
    active = false,
  ) => {
    const content = (
      <Text
        style={[
          styles.cellText,
          align === 'right' && styles.cellTextRight,
          !text && styles.cellPlaceholder,
          active && styles.cellActive,
        ]}
        numberOfLines={1}
      >
        {text || placeholder}
      </Text>
    );
    if (!onPress) return <View style={styles.cell}>{content}</View>;
    return (
      <Pressable
        style={({ pressed }) => [styles.cell, pressed && styles.cellPressed]}
        onPress={onPress}
      >
        {content}
      </Pressable>
    );
  };

  const whoWhatRow = (
    openPayee: (() => void) | null,
    payeeOpen: boolean,
    search?: ReactNode,
  ) => (
    <View style={styles.splitRow}>
      {search ? (
        <View style={styles.cell}>{search}</View>
      ) : cell(
        payee,
        t(isLoanAccount ? 'spend.paidFromPlaceholder' : 'spend.payeePlaceholder'),
        'left',
        openPayee,
        payeeOpen,
      )}
    </View>
  );

  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsShown = detailsOpen || memoConflict != null;
  const itemCount = itemRows.filter(
    (item) => item.key.trim() || item.value,
  ).length;
  const detailsParts = useMemo(() => {
    const parts: { text: string; filled: boolean }[] = [];
    if (!isScheduled)
      parts.push(
        itemCount > 0
          ? {
              text:
                itemCount === 1
                  ? t('spend.detailsOneItem')
                  : t('spend.detailsItemCount', { count: itemCount }),
              filled: true,
            }
          : { text: t('spend.detailsItems'), filled: false },
      );
    parts.push(
      memo.trim()
        ? { text: memo.trim(), filled: true }
        : { text: t('spend.detailsMemo'), filled: false },
    );
    return parts;
  }, [isScheduled, itemCount, memo, t]);

  // Fetched once per category, never per keystroke; the arrows below are
  // recomputed in memory as the amount changes.
  const dataVersion = useAppStore((s) => s.dataVersion);
  const impactKey =
    !isEditing && !isScheduled && categoryPickable && categoryId != null
      ? `${boardId}:${categoryId}:${dataVersion}`
      : null;
  const impactCache = useRef(new Map<string, SpendImpactBasis>());
  const [impactBasis, setImpactBasis] = useState<{
    key: string;
    basis: SpendImpactBasis;
  } | null>(null);
  useEffect(() => {
    if (impactKey == null || categoryId == null) return;
    const cached = impactCache.current.get(impactKey);
    if (cached) {
      setImpactBasis({ key: impactKey, basis: cached });
      return;
    }
    let cancelled = false;
    (async () => {
      const basis = await budgetsRepo.spendImpactBasis(
        await getDb(),
        boardId,
        categoryId,
      );
      impactCache.current.set(impactKey, basis);
      if (!cancelled) setImpactBasis({ key: impactKey, basis });
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
    // categoryId and boardId are part of impactKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [impactKey]);
  const typedCents = amountCents(amount);
  const impact = useMemo(
    () =>
      impactBasis &&
      impactBasis.key === impactKey &&
      typedCents > 0 &&
      date.slice(0, 7) === currentMonth()
        ? spendImpact(impactBasis.basis, typedCents)
        : null,
    [impactBasis, impactKey, typedCents, date],
  );
  const impactOver =
    impact != null && impact.usualCents > 0 && impact.spentAfterCents > impact.usualCents * 1.05;

  return (
    <View style={styles.flex}>
      {/* Amount and direction stay pinned above the scroll: the pad further
          down is always editing this number, so it must stay in sight
          however far the form is scrolled. */}
      <View style={styles.amountHeader}>
        {amountSub ? (
          <Text style={styles.amountSub}>
            {amountPieces(amountSub, amount.operator, direction).map((p, i) => (
              <Text key={i} style={p.color ? { color: p.color } : undefined}>
                {p.text}
              </Text>
            ))}
          </Text>
        ) : null}
        <Pressable
          style={styles.amountRow}
          onPress={() => {
            Keyboard.dismiss();
            setPriceRow(null);
          }}
        >
          <Text
            style={[
              styles.amount,
              { color: directionColor },
              !amountDisplay && styles.amountPlaceholder,
              priceRow != null && styles.amountIdle,
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.5}
          >
            {`${direction === 'out' ? '−' : '+'}${amountDisplay || t('spend.amountPlaceholder')}`}
          </Text>
          {priceRow == null ? (
            <BlinkingCaret style={styles.amountCaret} resetKey={amount} />
          ) : null}
        </Pressable>
        {/* Right most of the time, so a line under the amount it moves
            rather than a field competing with the ones that change. */}
        <View style={[styles.accountLink, canRepeat && styles.accountRow]}>
          {canRepeat ? repeatPill(true) : null}
          {accountLocked ? (
            <Text
              style={[styles.accountLocked, canRepeat && styles.flex1, { color: directionColor }]}
              numberOfLines={1}
            >
              {accountLinkLabel}
            </Text>
          ) : (
            <DropdownField
              link
              center
              label={t('common.account')}
              valueLabel={accountLinkLabel}
              tint={directionColor}
            >
              {(close) => (
                <>
                  {realAccounts.map(({ account }) => (
                    <DropdownOption
                      key={account.id}
                      label={account.name}
                      selected={accountId === account.id}
                      onPress={() => {
                        setAccountId(account.id);
                        if (!account.onBudget) setCategoryId(null);
                        close();
                      }}
                    />
                  ))}
                </>
              )}
            </DropdownField>
          )}
          {canRepeat ? repeatPill(false) : null}
        </View>
      </View>

      <View ref={scrollFrameRef} style={styles.flex}>
        <ScrollView
          ref={scrollRef}
          onScroll={(e) => {
            scrollY.current = e.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={16}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: isEditing ? spacing.sm : 0 },
          ]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          // The memo's keyboard is the only thing on this page that floats
          // over the form — so it goes away the moment you drag, rather than
          // hanging over the pad and Save button while you scroll past them.
          keyboardDismissMode="on-drag"
        >
          {/* Tapping any blank gap between fields dismisses the memo's
            keyboard — keyboardShouldPersistTaps="handled" above already lets
            taps on the fields/buttons themselves still register in one tap. */}
          <PanelRevealContext.Provider value={revealPanel}>
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
              <View style={styles.form}>
                {impact ? (
                  <View style={[styles.impact, impactOver && styles.impactOver]}>
                    <View style={styles.impactTop}>
                      <Text style={styles.impactName} numberOfLines={1}>
                        {categoryLabel}
                      </Text>
                      <Text style={styles.impactAmt}>
                        {formatMoney(impact.spentAfterCents)}
                        {impact.usualCents > 0 ? (
                          <Text style={styles.impactMuted}>
                            {` ${t('flow.ofUsual', { amount: formatMoney(impact.usualCents) })}`}
                          </Text>
                        ) : null}
                      </Text>
                    </View>
                    {impact.usualCents > 0 ? (
                      <View style={styles.impactTrack}>
                        <View
                          style={[
                            styles.impactFill,
                            impactOver && styles.impactFillOver,
                            {
                              width: `${Math.min(100, (impact.spentAfterCents / impact.usualCents) * 100)}%`,
                            },
                          ]}
                        />
                      </View>
                    ) : null}
                    {impactOver ? (
                      <Text style={styles.impactOverText}>
                        {t('flow.overUsual', {
                          amount: formatMoney(impact.spentAfterCents - impact.usualCents),
                        })}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
                {/* One card: payee and category share a row, the rest folds
                into one summary line until tapped. */}
                <FieldCard large>
                  <View>
                    {payeeReadOnly ? (
                      whoWhatRow(null, false)
                    ) : (
                      <SearchableDropdownField
                        compact
                        inCell
                        row
                        autoFocusSearch={false}
                        openSignal={payeeSignal}
                        label={t('common.payee')}
                        valueLabel={payee}
                        searchPlaceholder={t('spend.payeeSearchPlaceholder')}
                        options={payeePickerOptions}
                        onSelect={(o) => selectPayee(o.label, o.id)}
                        onEditOption={(o) =>
                          setRenamingPayee({ id: o.id, name: o.label })
                        }
                        onUseText={isLoanAccount ? () => {} : setPayee}
                        renderField={whoWhatRow}
                      />
                    )}
                    {categoryPickable ? (
                      <DropdownField
                        row
                        label={t('common.category')}
                        openSignal={categorySignal}
                        valueLabel={categoryLabel}
                      >
                        {(close) => (
                          <CategoryChips
                            groups={groups}
                            categories={categories}
                            selectedId={categoryId}
                            labelOf={labelOf}
                            uncategorizedLabel={t('common.uncategorized')}
                            onPick={(id) => {
                              setCategoryId(id);
                              close();
                            }}
                          />
                        )}
                      </DropdownField>
                    ) : loanCategory ? (
                      <View style={styles.splitRow}>
                        {cell(
                          loanCategoryLabel,
                          t('common.category'),
                          'left',
                          null,
                        )}
                      </View>
                    ) : null}
                  </View>
                  <DateField
                    row
                    label={dateLabel}
                    value={date}
                    onChange={setDate}
                  />
                  <Pressable
                    style={({ pressed }) => [
                      styles.detailsRow,
                      pressed && styles.cellPressed,
                    ]}
                    onPress={() => {
                      Keyboard.dismiss();
                      setDetailsOpen((v) => !v);
                    }}
                  >
                    <Text style={styles.detailsText} numberOfLines={1}>
                      {detailsParts.map((part, i) => (
                        <Text
                          key={i}
                          style={part.filled ? styles.detailsFilled : null}
                        >
                          {(i > 0 ? ' · ' : '') + part.text}
                        </Text>
                      ))}
                    </Text>
                    <Text
                      style={[
                        styles.chevron,
                        detailsShown && styles.chevronOpen,
                      ]}
                    >
                      ›
                    </Text>
                  </Pressable>
                  {/* Only on a real row: the scheduled-transaction table has no
                  items column, so a template would drop them silently. */}
                  {detailsShown && !isScheduled ? (
                    <View ref={itemsRef}>
                      <FieldRow
                        label={t('purchaseItems.label')}
                        value={itemsSummary}
                        expanded={itemsOpen}
                        onPress={toggleItems}
                      />
                      {itemsOpen ? (
                        <ExpandedPanel scroll={false}>
                          <View style={styles.itemsPanel}>
                            <Pressable
                              style={styles.scan}
                              hitSlop={8}
                              disabled={scanning}
                              onPress={chooseScanSource}
                            >
                              <Text style={styles.scanText}>
                                {scanning
                                  ? t('receiptScan.reading')
                                  : t('receiptScan.scan')}
                              </Text>
                            </Pressable>
                            <PurchaseItemsField
                              rows={itemRows}
                              onChangeRows={(rows) => {
                                if (rows.length !== itemRows.length)
                                  setPriceRow(null);
                                setItemRows(rows);
                              }}
                              onRevealPrice={revealAbovePad}
                              nameOptions={itemNames}
                              totalCents={amountCents(amount) || undefined}
                              activePrice={priceRow}
                              activePriceText={formatAmountExpression(
                                priceExpr,
                              )}
                              onPressPrice={(index) => {
                                focusPrice(index);
                              }}
                              onFocusName={(node) => {
                                setPriceRow(null);
                                revealRow(node);
                              }}
                              onBlurName={() => revealRow(null)}
                              onNameDone={focusPrice}
                              onAdd={nextName}
                              nameToFocus={nameToFocus}
                            />
                          </View>
                        </ExpandedPanel>
                      ) : null}
                    </View>
                  ) : null}
                  {/* A row of the card like any other: placeholder alone until
                  there is a note, then the label above it. One line — Return
                  finishes the note rather than starting a second line. */}
                  {detailsShown ? (
                  <View>
                    <Pressable
                      ref={memoRef}
                      style={styles.memoRow}
                      onPress={() => memoInputRef.current?.focus()}
                    >
                      {memo ? (
                        <Text style={styles.memoLabel}>
                          {t('spend.memoSection')}
                        </Text>
                      ) : null}
                      <TextInput
                        ref={memoInputRef}
                        style={styles.memoInput}
                        placeholder={t('spend.memoPlaceholder')}
                        value={memo}
                        onChangeText={setMemo}
                        placeholderTextColor={colors.textMuted}
                        keyboardAppearance="dark"
                        returnKeyType="done"
                        submitBehavior="blurAndSubmit"
                        onFocus={() => {
                          revealRow(memoRef.current);
                        }}
                        onBlur={() => revealRow(null)}
                      />
                    </Pressable>
                    {memoConflict ? (
                      <ConflictCard
                        conflict={memoConflict}
                        fieldLabel={t('spend.memoSection')}
                        onPick={pickMemo}
                      />
                    ) : null}
                  </View>
                  ) : null}
                </FieldCard>
                {isScheduled ? (
                  <>
                    <RepeatField
                      label={t('addTransactionModal.repeatLabel')}
                      rule={rule}
                      onChange={setRule}
                      startDate={date}
                    />
                    <Pressable
                      style={styles.checkboxRow}
                      onPress={() => {
                        Keyboard.dismiss();
                        setHasEndDate((v) => !v);
                      }}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          hasEndDate && styles.checkboxChecked,
                        ]}
                      >
                        {hasEndDate ? (
                          <Text style={styles.checkboxMark}>✓</Text>
                        ) : null}
                      </View>
                      <Text style={styles.checkboxLabel}>
                        {t('addTransactionModal.hasEndDateLabel')}
                      </Text>
                    </Pressable>
                    {hasEndDate ? (
                      <DateField
                        label={t('addTransactionModal.endDateLabel')}
                        value={endDate}
                        onChange={setEndDate}
                      />
                    ) : null}
                  </>
                ) : null}
                {isEditing ? (
                  <Pressable style={styles.deleteButton} onPress={remove}>
                    <Text style={styles.deleteButtonText}>
                      {t('spend.deleteTransaction')}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </TouchableWithoutFeedback>
          </PanelRevealContext.Provider>
        </ScrollView>
      </View>
      {/* Pinned under the scroll, never moving with it: it is always typing
          something on screen — the amount, or the picked item price. */}
      <View style={[styles.padWrap, { paddingBottom: insets.bottom }]}>
        {priceRow != null ? (
          <NumberPad
            value={priceExpr}
            onChange={typePrice}
            submitLabel={t('common.next')}
            onSubmit={padNext}
            extra={{
              label: t('common.done'),
              onPress: () => itemsField?.close(),
            }}
          />
        ) : (
          <NumberPad
            value={amount}
            onChange={typeAmount}
            submitLabel={needsMore ? t('common.next') : t('common.save')}
            onSubmit={needsMore ? next : save}
            onLeadingSign={(sign) => setDirection(sign === '+' ? 'in' : 'out')}
            invertSigns={direction === 'out'}
          />
        )}
      </View>
      {/* Mounted only while renaming: every picker on this page unfolds in
          place, and the form's test asserts no Modal exists until something
          actually asks for one. */}
      {renamingPayee ? (
        <PromptModal
          visible
          title={t('payeePicker.renameTitle')}
          hint={t('payeePicker.renameHint')}
          placeholder={t('payeePicker.renamePlaceholder')}
          initialValue={renamingPayee.name}
          onCancel={() => setRenamingPayee(null)}
          onSubmit={submitPayeeRename}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  amountHeader: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  // Big, because it is the only thing on this page the pad is editing — but
  // no bigger than leaves the card's rows and the whole pad on screen at
  // once. Shrinks itself to fit a long figure (adjustsFontSizeToFit above),
  // so the size is a ceiling.
  amount: {
    flexShrink: 1,
    fontSize: 68,
    fontWeight: '700',
    textAlign: 'center',
    color: colors.text,
    paddingVertical: 8,
  },
  amountPlaceholder: { opacity: 0.55 },
  amountSub: {
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: -spacing.sm,
  },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  // A caret after the last digit: digits arrive at the right end, the way a
  // price is typed without a decimal point.
  amountCaret: {
    width: 2,
    height: 54,
    borderRadius: 1,
    marginLeft: 4,
    backgroundColor: colors.accent,
  },
  // Pulled up against the amount it belongs to, apart from the toggle below.
  accountLink: { alignSelf: 'stretch', marginTop: -(spacing.sm + spacing.xs) },
  accountLocked: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textMuted,
    textAlign: 'center',
  },
  scrollContent: { flexGrow: 1 },
  // Grows into leftover space but never shrinks below its content — same as
  // FieldCard's `grow`: an unfolded picker pushes the pad past the bottom of
  // the screen and the page scrolls to it.
  form: { flexGrow: 1, flexShrink: 0, padding: spacing.md, gap: spacing.sm },
  padWrap: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    backgroundColor: colors.background,
  },
  amountIdle: { color: colors.textMuted },
  itemsPanel: { gap: spacing.xs, paddingTop: spacing.xs },
  scan: { alignSelf: 'flex-end' },
  scanText: { fontSize: 14, fontWeight: '600', color: colors.accent },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flex1: { flex: 1 },
  ghost: { opacity: 0 },
  scheduledPill: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 10,
  },
  scheduledPillActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  scheduledPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
  },
  scheduledPillTextActive: { color: '#fff' },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
  },
  checkboxMark: { color: '#fff', fontSize: 13, fontWeight: '700' },
  checkboxLabel: { fontSize: 14, color: colors.text },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 3,
    gap: 3,
  },
  segment: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 11,
    alignItems: 'center',
  },
  segmentActive: { backgroundColor: colors.accent },
  segmentText: { fontSize: 15, fontWeight: '600', color: colors.textMuted },
  segmentTextActive: { color: '#fff' },
  // Sized like the card's large FieldRow, because it is one.
  memoRow: {
    justifyContent: 'center',
    minHeight: 50,
    paddingVertical: 5,
    paddingHorizontal: spacing.md,
  },
  memoLabel: { fontSize: 12, color: colors.textMuted, marginBottom: 1 },
  memoInput: {
    padding: 0,
    fontSize: 16,
    color: colors.text,
  },
  impact: {
    backgroundColor: colors.positiveTint,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.positiveFaded,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 6,
  },
  impactOver: { backgroundColor: colors.negativeTint, borderColor: colors.negative },
  impactTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  impactName: { flex: 1, fontSize: 15, color: colors.text },
  impactAmt: { fontSize: 15, fontWeight: '700', color: colors.text },
  impactMuted: { fontWeight: '400', color: colors.textMuted },
  impactTrack: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  impactFill: { height: 6, borderRadius: 3, backgroundColor: colors.textMuted },
  impactFillOver: { backgroundColor: colors.negative },
  impactOverText: { fontSize: 12.5, fontWeight: '600', color: colors.negative },
  splitRow: { flexDirection: 'row', minHeight: 50 },
  groupCap: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.textMuted,
    marginTop: 10,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 6 },
  chips: { gap: spacing.sm, paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  chipOn: { borderColor: colors.accent, backgroundColor: colors.tint },
  chipText: { fontSize: 13, color: colors.textMuted },
  chipTextOn: { color: colors.accent },
  cell: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
  },
  cellPressed: { backgroundColor: colors.border },
  cellText: { fontSize: 16, color: colors.text },
  cellTextRight: { textAlign: 'right' },
  cellPlaceholder: { color: colors.textMuted },
  cellActive: { color: colors.accent },
  detailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    paddingVertical: 5,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  detailsText: { flex: 1, fontSize: 16, color: colors.textMuted },
  detailsFilled: { color: colors.text },
  chevron: { fontSize: 22, color: colors.textMuted },
  chevronOpen: { transform: [{ rotate: '90deg' }], color: colors.accent },
  deleteButton: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    marginTop: spacing.xs,
  },
  deleteButtonText: { color: colors.negative, fontWeight: '700' },
});

// Each piece wears the sign of its effect on the total: red adds to a spend,
// green takes off. × and ÷ keep the plain sum.
function amountPieces(
  sub: string,
  operator: string | null,
  direction: 'out' | 'in',
): { text: string; color?: string }[] {
  if (operator !== '+' && operator !== '−') return [{ text: `${sub} =` }];
  const [left, right] = sub.split(` ${operator} `);
  const base = direction === 'out' ? -1 : 1;
  const piece = (v: string, sign: number) => ({
    text: `${sign < 0 ? '−' : '+'}$${v}`,
    color: sign < 0 ? colors.negative : colors.positive,
  });
  const out: { text: string; color?: string }[] = [piece(left, base)];
  if (right) out.push({ text: ' ' }, piece(right, operator === '+' ? base : -base));
  out.push({ text: ' =' });
  return out;
}
