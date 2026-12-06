import { createNavigationContainerRef } from '@react-navigation/native';
import { getDb } from '../db/client';
import * as settingsRepo from '../db/repositories/settingsRepo';
import { LANGUAGE_KEY } from '../hooks/useLanguage';
import { useAppStore } from '../state/useAppStore';
import { demoRunwayOpen } from './demoEvents';
import { enterDemoMode, leaveDemoMode } from './demoMode';
export const screenshotNav = createNavigationContainerRef<any>();

const insights = (screen: string) => () => screenshotNav.navigate('Tabs', { screen: 'Insights', params: { screen } });

const account = (accountId: number) => () =>
  screenshotNav.navigate('Tabs', { screen: 'Accounts', params: { screen: 'AccountDetail', params: { accountId } } });

const wealth = (screen: string, params?: object) => () =>
  screenshotNav.navigate('Tabs', { screen: 'Accounts', params: { screen, params, initial: false } });

const ROUTES: Record<string, () => void> = {
  qbr: insights('PaymentReview'),
  prices: insights('TrackedPrices'),
  income: insights('IncomeTrend'),
  house: insights('Housing'),
  loan: account(5),
  budgets: () => screenshotNav.navigate('Tabs', { screen: 'Budget' }),
  'accounts-runway': () => {
    screenshotNav.navigate('Tabs', { screen: 'Accounts' });
    setTimeout(demoRunwayOpen, 800);
  },
  spend: () => screenshotNav.navigate('AddTransaction'),
  'spend-math': () => screenshotNav.navigate('AddTransaction', { demo: 'math' }),
  'spend-income': () => screenshotNav.navigate('AddTransaction', { demo: 'income' }),
  'spend-long': () => screenshotNav.navigate('AddTransaction', { demo: 'long' }),
  'spend-category': () => screenshotNav.navigate('AddTransaction', { demo: 'category' }),
  'spend-payee': () => screenshotNav.navigate('AddTransaction', { demo: 'payee' }),
  accounts: () => screenshotNav.navigate('Tabs', { screen: 'Accounts' }),
  steps: wealth('BabySteps'),
  tax: wealth('TaxInsights'),
  exchange: wealth('ExchangeInsights'),
  cost: wealth('CostOfLiving'),
  homes: wealth('Housing'),
  tool: wealth('FinanceTool', { tool: 'loanPayoff' }),
  amortization: wealth('FinanceTool', { tool: 'amortization' }),
  'auto-loan': wealth('FinanceTool', { tool: 'autoLoan' }),
  compound: wealth('FinanceTool', { tool: 'compoundInterest' }),
  dti: wealth('FinanceTool', { tool: 'debtToIncome' }),
  investment: wealth('FinanceTool', { tool: 'investment' }),
  payoff: wealth('FinanceTool', { tool: 'loanPayoff' }),
  'tax-savings': wealth('FinanceTool', { tool: 'taxSavings' }),
  'house-compare': wealth('HouseCompare', { houseIds: [1, 2, 3] }),
  'house-detail': wealth('HouseDetail', { houseId: 1 }),
  history: () => screenshotNav.navigate('Tabs', { screen: 'Budget', params: { screen: 'Transactions', initial: false } }),
  trend: insights('IncomeTrend'),
  chequing: account(1),
  mortgage: insights('MortgageInsights'),
  insights: insights('InsightsHome'),
  payee: insights('PayeeTrend'),
  closed: wealth('ClosedAccounts'),
  flagged: () => screenshotNav.navigate('FlaggedTransactions'),
  'quick-payee': () => screenshotNav.navigate('QuickPayee', { presetAccountId: 1 }),
  settings: () => screenshotNav.navigate('Settings'),
  'setup-home': () => screenshotNav.navigate('AccountSetup'),
  'setup-saving': () => screenshotNav.navigate('AccountSetup', { step: 'saving' }),
  'setup-else': () => screenshotNav.navigate('AccountSetup', { step: 'else' }),
  'setup-review': () => screenshotNav.navigate('AccountSetup', { step: 'review' }),
  // Last launch of a screenshot run, so the phone is back on its real data.
  'leave-demo': () => leaveDemoMode().then(() => useAppStore.getState().setDemoModeFlag(false)),
};

// Only reachable when the native side passes `screen` (SCREENSHOTS builds).
export async function prepareScreenshot(lang?: string) {
  await enterDemoMode();
  useAppStore.getState().setDemoModeFlag(true);
  if (lang === 'en' || lang === 'zh') {
    useAppStore.getState().setLanguage(lang);
    await settingsRepo.setSetting(await getDb(), LANGUAGE_KEY, lang);
  }
}

export function openScreenshot(screen: string) {
  setTimeout(() => ROUTES[screen]?.(), 1500);
}
