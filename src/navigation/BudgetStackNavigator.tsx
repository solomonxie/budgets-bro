import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BudgetScreen } from '../screens/budget/BudgetScreen';
import { TransactionsScreen } from '../screens/transactions/TransactionsScreen';
import { SettingsButton } from '../components/ui/SettingsButton';
import { useT } from '../i18n';
import type { BudgetStackParamList } from './types';

const Stack = createNativeStackNavigator<BudgetStackParamList>();

export function BudgetStackNavigator() {
  const t = useT();
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="BudgetHome"
        component={BudgetScreen}
        options={() => ({
          title: t('nav.budget'),
          headerLeft: () => <SettingsButton />,
        })}
      />
      <Stack.Screen name="Transactions" component={TransactionsScreen} options={{ title: t('nav.transactions') }} />
    </Stack.Navigator>
  );
}
