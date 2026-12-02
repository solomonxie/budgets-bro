import type { TranslationKey } from '../../i18n';
import { FINANCE_TOOLS } from '../finance-tools/registry';
import type { FinanceToolId } from '../finance-tools/registry';

export type ToolGroup = 'loans' | 'grow' | 'homes' | 'plan';

export type ToolScreen =
  | 'BabySteps'
  | 'MortgageInsights'
  | 'TaxInsights'
  | 'ExchangeInsights'
  | 'CostOfLiving'
  | 'Housing';

export type SpendToolScreen = 'PaymentReview' | 'TrackedPrices' | 'PayeeTrend' | 'IncomeTrend';

export type ToolTarget =
  | { screen: 'FinanceTool'; tool: FinanceToolId }
  | { screen: ToolScreen }
  | { screen: SpendToolScreen };

export interface ToolEntry {
  id: string;
  group: ToolGroup;
  glyph: string;
  titleKey: TranslationKey;
  subtitleKey: TranslationKey;
  target: ToolTarget;
}

export const TOOL_GROUPS: { group: ToolGroup; labelKey: TranslationKey }[] = [
  { group: 'loans', labelKey: 'tools.groupLoans' },
  { group: 'grow', labelKey: 'tools.groupGrow' },
  { group: 'homes', labelKey: 'tools.groupHomes' },
  { group: 'plan', labelKey: 'tools.groupPlan' },
];

// Keyed by id so a new calculator in the registry fails to compile until
// it has a place here.
const FINANCE_TOOL_META: Record<
  FinanceToolId,
  { group: ToolGroup; glyph: string; subtitleKey: TranslationKey }
> = {
  loanPayoff: {
    group: 'loans',
    glyph: '📉',
    subtitleKey: 'tools.subLoanPayoff',
  },
  autoLoan: { group: 'loans', glyph: '🚗', subtitleKey: 'tools.subAutoLoan' },
  debtToIncome: { group: 'loans', glyph: '⚖️', subtitleKey: 'tools.subDti' },
  amortization: {
    group: 'loans',
    glyph: '📅',
    subtitleKey: 'tools.subAmortization',
  },
  investment: {
    group: 'grow',
    glyph: '📈',
    subtitleKey: 'tools.subInvestment',
  },
  compoundInterest: {
    group: 'grow',
    glyph: '🔁',
    subtitleKey: 'tools.subCompound',
  },
  taxSavings: {
    group: 'grow',
    glyph: '🧾',
    subtitleKey: 'tools.subTaxSavings',
  },
};

const financeEntries: ToolEntry[] = FINANCE_TOOLS.map((tool) => ({
  id: tool.id,
  ...FINANCE_TOOL_META[tool.id],
  titleKey: tool.titleKey,
  target: { screen: 'FinanceTool', tool: tool.id },
}));

const screenEntries: ToolEntry[] = [
  {
    id: 'mortgage',
    group: 'loans',
    glyph: '🏡',
    titleKey: 'insights.mortgageInsights',
    subtitleKey: 'tools.subMortgage',
    target: { screen: 'MortgageInsights' },
  },
  {
    id: 'homes',
    group: 'homes',
    glyph: '🏘️',
    titleKey: 'insights.housing',
    subtitleKey: 'tools.subHomes',
    target: { screen: 'Housing' },
  },
  {
    id: 'costOfLiving',
    group: 'homes',
    glyph: '🏙️',
    titleKey: 'insights.costOfLiving',
    subtitleKey: 'tools.subCostOfLiving',
    target: { screen: 'CostOfLiving' },
  },
  {
    id: 'babySteps',
    group: 'plan',
    glyph: '🪜',
    titleKey: 'insights.babySteps',
    subtitleKey: 'tools.subBabySteps',
    target: { screen: 'BabySteps' },
  },
  {
    id: 'exchange',
    group: 'plan',
    glyph: '🌍',
    titleKey: 'insights.exchangeInsights',
    subtitleKey: 'tools.subExchange',
    target: { screen: 'ExchangeInsights' },
  },
  {
    id: 'taxInsights',
    group: 'plan',
    glyph: '🧮',
    titleKey: 'insights.taxInsights',
    subtitleKey: 'tools.subTaxInsights',
    target: { screen: 'TaxInsights' },
  },
  {
    id: 'paymentReview',
    group: 'plan',
    glyph: '📋',
    titleKey: 'insights.paymentReview',
    subtitleKey: 'insights.paymentReviewDesc',
    target: { screen: 'PaymentReview' },
  },
  {
    id: 'trackedPrices',
    group: 'plan',
    glyph: '🥚',
    titleKey: 'insights.trackedPrices',
    subtitleKey: 'insights.trackedPricesDesc',
    target: { screen: 'TrackedPrices' },
  },
  {
    id: 'payeeTrend',
    group: 'plan',
    glyph: '🏪',
    titleKey: 'insights.payeeTrend',
    subtitleKey: 'insights.payeeTrendDesc',
    target: { screen: 'PayeeTrend' },
  },
  {
    id: 'incomeTrend',
    group: 'plan',
    glyph: '💼',
    titleKey: 'insights.incomeTrend',
    subtitleKey: 'insights.incomeTrendDesc',
    target: { screen: 'IncomeTrend' },
  },
];

const ORDER = [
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
  'paymentReview',
  'trackedPrices',
  'payeeTrend',
  'incomeTrend',
];

const rank = (id: string) => {
  const i = ORDER.indexOf(id);
  return i < 0 ? ORDER.length : i;
};

export const TOOLS: ToolEntry[] = [...screenEntries, ...financeEntries].sort(
  (a, b) => rank(a.id) - rank(b.id),
);

// Case- and accent-insensitive match on the shown title and subtitle.
export function filterTools(
  entries: ToolEntry[],
  query: string,
  t: (key: TranslationKey) => string,
): ToolEntry[] {
  const q = fold(query.trim());
  if (!q) return entries;
  return entries.filter((e) =>
    fold(`${t(e.titleKey)} ${t(e.subtitleKey)}`).includes(q),
  );
}

function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}
