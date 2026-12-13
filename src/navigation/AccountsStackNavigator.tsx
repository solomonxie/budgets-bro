import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AccountsScreen } from '../screens/accounts/AccountsScreen';
import { AccountDetailScreen } from '../screens/accounts/AccountDetailScreen';
import { TransactionsScreen } from '../screens/transactions/TransactionsScreen';
import { ClosedAccountsScreen } from '../screens/accounts/ClosedAccountsScreen';
import { SettingsButton } from '../components/ui/SettingsButton';
import { useT } from '../i18n';
import { FinanceToolScreen } from '../screens/finance-tools/FinanceToolScreen';
import { MortgageInsightsScreen } from '../screens/finance-tools/MortgageInsightsScreen';
import { financeTool } from '../screens/finance-tools/registry';
import { BabyStepsScreen } from '../screens/insights/BabyStepsScreen';
import { TaxInsightsScreen } from '../screens/tax/TaxInsightsScreen';
import { ExchangeInsightsScreen } from '../screens/insights/ExchangeInsightsScreen';
import { CostOfLivingScreen } from '../screens/insights/CostOfLivingScreen';
import { HomesScreen } from '../screens/housing/HomesScreen';
import { HouseDetailScreen } from '../screens/housing/HouseDetailScreen';
import { HouseCompareScreen } from '../screens/housing/HouseCompareScreen';
import { TrackedPricesScreen } from '../screens/insights/TrackedPricesScreen';
import { IncomeTrendScreen, PayeeTrendScreen } from '../screens/insights/PayeeTrendScreen';
import { PaymentReviewScreen } from '../screens/insights/PaymentReviewScreen';
import type { AccountsStackParamList } from './types';

const Stack = createNativeStackNavigator<AccountsStackParamList>();

export function AccountsStackNavigator() {
  const t = useT();
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="AccountsList"
        component={AccountsScreen}
        options={{ title: t('nav.accounts'), headerLeft: () => <SettingsButton /> }}
      />
      <Stack.Screen name="AccountDetail" component={AccountDetailScreen} options={{ title: '' }} />
      <Stack.Screen name="Transactions" component={TransactionsScreen} options={{ title: t('nav.transactions') }} />
      <Stack.Screen name="ClosedAccounts" component={ClosedAccountsScreen} options={{ title: t('accounts.closedAccounts') }} />
      <Stack.Screen
        name="MortgageInsights"
        component={MortgageInsightsScreen}
        // Sliders drag sideways; only the edge goes back (see InsightsStack).
        options={{ title: t('insights.mortgageInsights'), fullScreenGestureEnabled: false }}
      />
      <Stack.Screen
        name="FinanceTool"
        component={FinanceToolScreen}
        options={({ route }) => ({ title: t(financeTool(route.params.tool).titleKey) })}
      />
      <Stack.Screen name="BabySteps" component={BabyStepsScreen} options={{ title: t('insights.babySteps') }} />
      <Stack.Screen name="TaxInsights" component={TaxInsightsScreen} options={{ title: t('insights.taxInsights') }} />
      <Stack.Screen name="ExchangeInsights" component={ExchangeInsightsScreen} options={{ title: t('insights.exchangeInsights') }} />
      <Stack.Screen name="CostOfLiving" component={CostOfLivingScreen} options={{ title: t('insights.costOfLiving') }} />
      <Stack.Screen name="Housing" component={HomesScreen} options={{ title: t('insights.housing') }} />
      <Stack.Screen name="HouseDetail" component={HouseDetailScreen} options={{ headerShown: false, presentation: 'modal' }} />
      <Stack.Screen name="HouseCompare" component={HouseCompareScreen} options={{ title: t('housing.compareGuideHeading') }} />
      <Stack.Screen name="PaymentReview" component={PaymentReviewScreen} options={{ title: t('insights.paymentReview') }} />
      <Stack.Screen name="TrackedPrices" component={TrackedPricesScreen} options={{ title: t('insights.trackedPrices') }} />
      <Stack.Screen name="PayeeTrend" component={PayeeTrendScreen} options={{ title: t('insights.payeeTrend') }} />
      <Stack.Screen name="IncomeTrend" component={IncomeTrendScreen} options={{ title: t('insights.incomeTrend') }} />
    </Stack.Navigator>
  );
}
