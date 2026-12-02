import { en } from '../../i18n/en';
import { zh } from '../../i18n/zh';
import type { TranslationKey } from '../../i18n';
import { TOOLS, TOOL_GROUPS, filterTools } from './toolsCatalog';

// The registry imports the calculator screens; only their metadata is used.
jest.mock('@op-engineering/op-sqlite', () => ({}));

const tEn = (key: TranslationKey) => en[key];
const tZh = (key: TranslationKey) => zh[key];
const ids = (list: { id: string }[]) => list.map((e) => e.id);

describe('TOOLS', () => {
  it('lists every calculator and former utility once, in a known group', () => {
    expect(new Set(ids(TOOLS)).size).toBe(TOOLS.length);
    expect(ids(TOOLS)).toEqual(
      expect.arrayContaining([
        'mortgage',
        'loanPayoff',
        'autoLoan',
        'debtToIncome',
        'amortization',
        'investment',
        'compoundInterest',
        'taxSavings',
        'homes',
        'costOfLiving',
        'babySteps',
        'exchange',
        'taxInsights',
      ]),
    );
    const groups = TOOL_GROUPS.map((g) => g.group);
    TOOLS.forEach((e) => expect(groups).toContain(e.group));
  });

  it('opens Mortgage first under Loans', () => {
    expect(TOOLS[0].id).toBe('mortgage');
  });
});

describe('filterTools', () => {
  it('returns everything for a blank query', () => {
    expect(filterTools(TOOLS, '   ', tEn)).toBe(TOOLS);
  });

  it('matches title, case-insensitively', () => {
    expect(ids(filterTools(TOOLS, 'LOAN', tEn))).toEqual(
      expect.arrayContaining(['loanPayoff', 'autoLoan']),
    );
  });

  it('matches the subtitle too', () => {
    expect(ids(filterTools(TOOLS, 'schedule', tEn))).toEqual(['amortization']);
  });

  it('matches the shown language', () => {
    expect(ids(filterTools(TOOLS, '汇率', tZh))).toEqual(['exchange']);
  });

  it('ignores accents', () => {
    const t = (key: TranslationKey) =>
      key === 'insights.costOfLiving' ? 'Coût de la vie' : en[key];
    expect(ids(filterTools(TOOLS, 'cout', t))).toEqual(['costOfLiving']);
  });

  it('is empty when nothing matches', () => {
    expect(filterTools(TOOLS, 'zzzz', tEn)).toEqual([]);
  });
});
