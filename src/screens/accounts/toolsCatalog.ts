import type { TranslationKey } from '../../i18n';
import type { FinanceToolId } from '../finance-tools/registry';

export type ToolGroup = 'loans' | 'homes' | 'plan';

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
  { group: 'homes', labelKey: 'tools.groupHomes' },
  { group: 'plan', labelKey: 'tools.groupPlan' },
];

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

export const TOOLS: ToolEntry[] = screenEntries.sort(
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
