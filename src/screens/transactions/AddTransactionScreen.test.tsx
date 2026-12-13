import { act, create } from 'react-test-renderer';
import { Modal, Text, TextInput } from 'react-native';
import { AddTransactionScreen } from './AddTransactionScreen';
import { NumberPad } from '../../components/ui/NumberPad';
import { amountFromCents } from '../../domain/amountExpression';

// Every picker on this page unfolds in the row's own space (see
// components/ui/ExpandingField) — nothing on it may present a Modal over the
// form, and the options must be on screen alongside the fields.
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ setOptions: jest.fn(), goBack: jest.fn() }),
  useRoute: () => ({ params: {} }),
  useIsFocused: () => true,
}));
jest.mock('@react-navigation/elements', () => ({ useHeaderHeight: () => 0 }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: 'SafeAreaView',
}));
jest.mock('../../db/client', () => ({
  getDb: async () => ({ getFirstAsync: async () => null }),
}));
jest.mock('./scanReceipt', () => ({ scanReceipt: jest.fn() }));
jest.mock('../../hooks/useAccounts', () => ({
  useAccounts: () => ({
    accounts: [
      { account: { id: 1, name: 'Amex', type: 'credit_card', onBudget: true } },
    ],
    loading: false,
    refresh: jest.fn(),
  }),
}));
jest.mock('../../hooks/useCategories', () => ({
  useCategories: () => ({
    groups: [{ id: 1, name: 'Food' }],
    categories: [{ id: 10, name: 'Groceries', groupId: 1, icon: null }],
  }),
}));
jest.mock('../../hooks/useTrackedPrices', () => ({
  useTrackedPrices: () => ({
    items: [],
    names: ['Olive oil'],
    transactions: [],
    loading: false,
  }),
}));
jest.mock('../../hooks/usePayees', () => ({
  usePayees: () => ({
    payees: [{ id: 5, name: 'Costco', linkedAccountId: null }],
  }),
}));

function texts(root: ReturnType<typeof create>): string[] {
  return root.root.findAllByType(Text).flatMap((t) => {
    const c = t.props.children;
    return typeof c === 'string' ? [c] : [];
  });
}

function placeholders(root: ReturnType<typeof create>): string[] {
  return root.root
    .findAllByType(TextInput)
    .map((i) => i.props.placeholder)
    .filter((p): p is string => typeof p === 'string');
}

function pressRow(root: ReturnType<typeof create>, label: string) {
  const node = root.root
    .findAllByType(Text)
    .filter((t) => t.props.children === label)
    .pop()!;
  let p: typeof node | null = node.parent;
  while (p && typeof p.props?.onPress !== 'function') p = p.parent;
  act(() => {
    p!.props.onPress();
  });
}

function pressIn(node: ReturnType<typeof create>['root'], label: string) {
  const text = node
    .findAllByType(Text)
    .find((t) => t.props.children === label)!;
  let p: typeof text | null = text.parent;
  while (p && typeof p.props?.onPress !== 'function') p = p.parent;
  act(() => {
    p!.props.onPress();
  });
}

// The folded "Items · Memo" row — the first 'Items' text on the page.
function openDetails(root: ReturnType<typeof create>) {
  const node = root.root
    .findAllByType(Text)
    .find((t) => t.props.children === 'Items')!;
  let p: typeof node | null = node.parent;
  while (p && typeof p.props?.onPress !== 'function') p = p.parent;
  act(() => {
    p!.props.onPress();
  });
}

describe('AddTransactionScreen', () => {
  it('payee and category share a row; the rest folds into one line', async () => {
    let root!: ReturnType<typeof create>;
    await act(async () => {
      root = create(<AddTransactionScreen />);
    });
    const shown = texts(root);
    expect(shown).toEqual(
      expect.arrayContaining(['Payee', 'Category', 'Date', 'Items', ' · Memo']),
    );
    expect(placeholders(root)).not.toContain('Memo');

    openDetails(root);
    expect(placeholders(root)).toContain('Memo');

    openDetails(root);
    expect(placeholders(root)).not.toContain('Memo');
  });

  it('shows the impact line once a category and an amount are in', async () => {
    let root!: ReturnType<typeof create>;
    await act(async () => {
      root = create(<AddTransactionScreen />);
    });
    pressRow(root, 'Category');
    await act(async () => {
      pressIn(root.root, 'Groceries');
    });
    expect(texts(root).some((s) => s.includes('→'))).toBe(false);
    act(() => {
      root.root.findByType(NumberPad).props.onChange(amountFromCents(1200));
    });
    expect(texts(root).some((s) => s.includes('$12'))).toBe(true);
    // Next is done: payee is still missing.
    expect(texts(root)).toContain('Next');
  });

  it.each(['Payee', 'Category', 'Date'])(
    '%s unfolds in place, presenting no Modal',
    async (label) => {
      let root!: ReturnType<typeof create>;
      await act(async () => {
        root = create(<AddTransactionScreen />);
      });
      expect(texts(root)).toContain(label);

      pressRow(root, label);
      expect(root.root.findAllByType(Modal)).toHaveLength(0);
    },
  );

  it('the unfolded category list shows its options under the row', async () => {
    let root!: ReturnType<typeof create>;
    await act(async () => {
      root = create(<AddTransactionScreen />);
    });
    expect(texts(root)).not.toContain('Groceries');

    pressRow(root, 'Category');
    const shown = texts(root);
    expect(shown).toContain('Groceries');
    // The form is still there behind it — that's the whole point.
    expect(shown).toContain('Payee');
  });

  it('the account is a link under the amount, and unfolds in place', async () => {
    let root!: ReturnType<typeof create>;
    await act(async () => {
      root = create(<AddTransactionScreen />);
    });
    expect(texts(root)).not.toContain('Account');
    const link = root.root
      .findAllByType(Text)
      .find((t) => [t.props.children].flat().join('').startsWith('Spent from Amex'))!;
    let p: typeof link | null = link.parent;
    while (p && typeof p.props?.onPress !== 'function') p = p.parent;
    act(() => {
      p!.props.onPress();
    });
    expect(root.root.findAllByType(Modal)).toHaveLength(0);
    expect(texts(root)).toContain('Amex');
  });

  it('Items unfolds in place, the name first', async () => {
    let root!: ReturnType<typeof create>;
    await act(async () => {
      root = create(<AddTransactionScreen />);
    });
    expect(placeholders(root)).not.toContain('What you bought');

    openDetails(root);
    pressRow(root, 'Items');
    expect(root.root.findAllByType(Modal)).toHaveLength(0);
    const itemRows = () =>
      root.root
        .findAllByType(TextInput)
        .filter((i) => i.props.placeholder === 'What you bought');
    expect(itemRows()).toHaveLength(1);
    // No system keyboard for the price: the pad types it.
    expect(
      root.root
        .findAllByType(TextInput)
        .some((i) => i.props.placeholder === 'Price'),
    ).toBe(false);
    pressRow(root, 'Items');
    expect(itemRows()).toHaveLength(0);
  });

  it('past names show without a tap, and one fills the row, then its price', async () => {
    let root!: ReturnType<typeof create>;
    await act(async () => {
      root = create(<AddTransactionScreen />);
    });
    openDetails(root);
    pressRow(root, 'Items');
    pressIn(root.root, 'Olive oil');
    const names = root.root
      .findAllByType(TextInput)
      .filter((i) => i.props.placeholder === 'What you bought');
    expect(names[0].props.value).toBe('Olive oil');
    expect(names).toHaveLength(1);
    // The pad now types this row's price.
    expect(texts(root)).toContain('Done');
  });

  it('the memo is one line, and Return closes it', async () => {
    let root!: ReturnType<typeof create>;
    await act(async () => {
      root = create(<AddTransactionScreen />);
    });
    openDetails(root);
    const memo = root.root
      .findAllByType(TextInput)
      .find((i) => i.props.placeholder === 'Memo')!;
    expect(memo.props.multiline).toBeFalsy();
    expect(memo.props.submitBehavior).toBe('blurAndSubmit');
  });

  it('typing an item offers past names', async () => {
    let root!: ReturnType<typeof create>;
    await act(async () => {
      root = create(<AddTransactionScreen />);
    });
    openDetails(root);
    pressRow(root, 'Items');
    const name = () =>
      root.root
        .findAllByType(TextInput)
        .filter((i) => i.props.placeholder === 'What you bought')[0];
    act(() => {
      name().props.onFocus();
    });
    expect(texts(root)).toContain('Olive oil');

    act(() => {
      name().props.onChangeText('Ol');
    });
    expect(texts(root)).toContain('Olive oil');
  });
});
