import { act, create } from 'react-test-renderer';
import { CategoryAssignPanel } from './CategoryAssignPanel';
import { MoneySourceSheet } from './MoneySourceSheet';
import { NumberPad } from '../../components/ui/NumberPad';
import { amountFromCents } from '../../domain/amountExpression';
import type { CategoryBudgetItem } from '../../hooks/useBudget';

jest.mock('../../components/ui/BlinkingCaret', () => ({ BlinkingCaret: () => null }));
jest.mock('../../components/ui/BottomSheet', () => ({ BottomSheet: () => null }));

const item = (id: number, assigned: number, balance: number) =>
  ({
    category: { id, name: `c${id}`, icon: null, groupId: 1 },
    assignedThisMonthCents: assigned,
    activityThisMonthCents: balance - assigned,
    balanceCents: balance,
  }) as unknown as CategoryBudgetItem;

function open(target: CategoryBudgetItem, unassignedCents: number) {
  const onSave = jest.fn();
  let root!: ReturnType<typeof create>;
  act(() => {
    root = create(
      <CategoryAssignPanel
        item={target}
        unassignedCents={unassignedCents}
        others={[item(2, 9000, 9000), item(3, 1000, 1000), item(4, 0, -500)]}
        onSave={onSave}
        onHistory={jest.fn()}
      />,
    );
  });
  const pad = () => root.root.findByType(NumberPad).props;
  const sheet = () => root.root.findAllByType(MoneySourceSheet)[0]?.props;
  return {
    onSave,
    sheet,
    openSources: () => {
      let row = root.root.findAllByProps({ children: 'From' })[0].parent;
      while (row && typeof row.props.onPress !== 'function') row = row.parent;
      act(() => row!.props.onPress());
    },
    type: (cents: number) => act(() => pad().onChange(amountFromCents(cents))),
    done: () => act(() => pad().onSubmit()),
    pick: (id: number | null) => act(() => sheet().onPick(id)),
  };
}
const ids = (items: CategoryBudgetItem[]) => items.map((i) => i.category.id);

it('takes from unplanned cash by default', () => {
  const p = open(item(1, 30000, 20000), 12000);
  p.type(34000);
  p.done();
  expect(p.onSave).toHaveBeenCalledWith(34000, null);
});

it('asks for a source that can cover it instead of overdrawing', () => {
  const p = open(item(1, 30000, 20000), 1000);
  p.type(34000);
  p.done();
  expect(p.onSave).not.toHaveBeenCalled();
  expect(ids(p.sheet().categories)).toEqual([2]);
  p.pick(2);
  p.done();
  expect(p.onSave).toHaveBeenCalledWith(34000, 2);
});

it('can give money back to any category, even with unplanned cash negative', () => {
  const p = open(item(1, 30000, 20000), -5000);
  p.type(25000);
  p.done();
  expect(p.onSave).toHaveBeenCalledWith(25000, null);
});

it('fills in the gap of an overspent category once a source is picked', () => {
  const p = open(item(1, 10000, -4500), 0);
  p.openSources();
  p.pick(2);
  p.done();
  expect(p.onSave).toHaveBeenCalledWith(14500, 2);
});

it('leaves a negative plan alone when nothing was typed', () => {
  const p = open(item(1, -5000, 100), 0);
  p.done();
  expect(p.onSave).toHaveBeenCalledWith(-5000, null);
});
