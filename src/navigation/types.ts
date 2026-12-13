import type { SetupStep } from '../screens/accounts/setup/options';
import type { FinanceToolId } from '../screens/finance-tools/registry';
import type { NavigatorScreenParams } from '@react-navigation/native';

// `categoryIds` is the "All Others" case (every category outside Insights'
// top-N breakdown) — plural because Transactions' single-select Category
// dropdown can't represent it, so it's matched separately from
// `categoryId`. Shared by both stacks that push Transactions (Budget's own
// "Details" button, and Insights' category/"All Others" rows) so back
// navigation returns to wherever the user actually came from instead of
// always landing on Budget.
export type TransactionsFilterParams = { categoryId?: number; categoryIds?: number[]; month?: string; date?: string } | undefined;

export type BudgetStackParamList = {
  BudgetHome: undefined;
  Transactions: TransactionsFilterParams;
};

export type AccountsStackParamList = {
  AccountsList: undefined;
  AccountDetail: { accountId: number };
  ClosedAccounts: undefined;
  Transactions: TransactionsFilterParams;
  // The account's own calculators (AccountToolsSection), same route as
  // Insights'.
  FinanceTool: { tool: FinanceToolId };
  MortgageInsights: MortgageParams;
  // The Tools sheet's pages, pushed here so Back lands on Wealth.
  BabySteps: undefined;
  TaxInsights: undefined;
  ExchangeInsights: undefined;
  CostOfLiving: undefined;
  Housing: undefined;
  HouseDetail: { houseId?: number } | undefined;
  HouseCompare: { houseIds: number[] };
  PaymentReview: undefined;
  TrackedPrices: undefined;
  PayeeTrend: undefined;
  IncomeTrend: undefined;
};

// Opened from a house: a new plan at its price.
export type MortgageParams = { priceCents?: number; name?: string } | undefined;

export type InsightsStackParamList = {
  InsightsHome: undefined;
  Transactions: TransactionsFilterParams;
  BabySteps: undefined;
  MortgageInsights: MortgageParams;
  TaxInsights: undefined;
  TrackedPrices: undefined;
  PayeeTrend: undefined;
  IncomeTrend: undefined;
  PaymentReview: undefined;
  ExchangeInsights: undefined;
  CostOfLiving: undefined;
  Housing: undefined;
  // No houseId means a new one — same "one form, create or edit" shape the
  // account sheet uses.
  HouseDetail: { houseId?: number } | undefined;
  HouseCompare: { houseIds: number[] };
  // One route for every calculator — see screens/finance-tools/registry.ts.
  FinanceTool: { tool: FinanceToolId };
};

export type RootTabParamList = {
  Budget: NavigatorScreenParams<BudgetStackParamList>;
  // Fake tab — its tabPress listener pushes the root stack's
  // `AddTransaction` page instead of navigating to a tab; see
  // RootNavigator's NoopScreen. Named apart from that route on purpose: a
  // `navigate('AddTransaction')` from inside the tabs would otherwise
  // resolve to this empty tab. Settings isn't a tab at all anymore — it's a
  // pushed page on the root stack, opened from a corner button.
  SpendTab: undefined;
  ToolsTab: undefined;
  Accounts: NavigatorScreenParams<AccountsStackParamList>;
  Insights: NavigatorScreenParams<InsightsStackParamList>;
};

// The tabs sit inside a stack so Add Transaction can be a pushed page —
// a full screen with a back button and the swipe-right-to-go-back gesture,
// rather than a sheet you drag down. Every tab's own stack can reach it:
// `navigate('AddTransaction')` bubbles up to whichever navigator owns the
// route.
export type RootStackParamList = {
  Tabs: NavigatorScreenParams<RootTabParamList>;
  // `presetPayee` is from QuickPayee; no `id` means a newly typed name.
  AddTransaction:
    | {
        transactionId?: number;
        presetAccountId?: number;
        presetPayee?: { name: string; id?: number };
        // Screenshot builds only: a seeded entry state.
        demo?: 'math' | 'income' | 'payee' | 'long' | 'category';
      }
    | undefined;
  // The Spend tab's payee search, replaced by AddTransaction once picked.
  QuickPayee: { presetAccountId?: number } | undefined;
  // Settings is a page you go to and come back from, not a sheet you
  // dismiss: a route here gives it the native header's back button and the
  // swipe-back gesture, and lets anything it opens push on top of it.
  Settings: undefined;
  // The whole-board cleanup worklist, opened from the history page — every
  // transaction missing a payee or category, duplicated or zero.
  FlaggedTransactions: undefined;
  // Guided setup: questions, then the accounts they add up to. `step` only
  // lets a screenshot build open straight onto one question.
  AccountSetup: { step?: SetupStep } | undefined;
};
