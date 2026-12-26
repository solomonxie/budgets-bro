import { AccountSetupScreen } from '../screens/accounts/setup/AccountSetupScreen';
import { screenshotNav } from '../demo/screenshot';
import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { ToolsSheet } from '../screens/accounts/ToolsSheet';
import type { ToolTarget } from '../screens/accounts/toolsCatalog';
import {
  DarkTheme,
  NavigationContainer,
  useNavigation,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AccountsStackNavigator } from './AccountsStackNavigator';
import { BudgetStackNavigator } from './BudgetStackNavigator';
import { InsightsStackNavigator } from './InsightsStackNavigator';
import { AddTransactionScreen } from '../screens/transactions/AddTransactionScreen';
import { PayeesScreen } from '../screens/settings/PayeesScreen';
import { FlaggedTransactionsScreen } from '../screens/transactions/FlaggedTransactionsScreen';
import { FirstRunPrompt } from '../screens/onboarding/FirstRunPrompt';
import { PrivacySheet } from '../screens/onboarding/PrivacySheet';
import { useFirstLaunchPrivacy } from '../hooks/useFirstLaunchPrivacy';
import { AccountModal } from '../screens/accounts/AccountModal';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { TabBarIcon } from '../components/ui/TabBarIcon';
import { focusedAccountId } from './focusedAccount';
import type { TabNavState } from './focusedAccount';
import type { TabIconName } from '../components/ui/TabBarIcon';
import { useBootstrapActiveBoard } from '../hooks/useBoards';
import { useBootstrapLanguage } from '../hooks/useLanguage';
import { useAutoCloudSync } from '../hooks/useCloudSync';
import { useBrowserSync } from '../hooks/useBrowserSync';
import { useAutoSnapshot } from '../hooks/useAutoSnapshot';
import { useT } from '../i18n';
import { useAppStore } from '../state/useAppStore';
import { colors } from '../theme/colors';
import type { RootStackParamList, RootTabParamList } from './types';

const Tab = createBottomTabNavigator<RootTabParamList>();
const RootStack = createNativeStackNavigator<RootStackParamList>();

type RootNav = NativeStackNavigationProp<RootStackParamList>;

const navigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
  },
};

const TAB_ICONS: Record<string, TabIconName> = {
  Budget: 'budget',
  SpendTab: 'add',
  Accounts: 'accounts',
  Insights: 'insights',
  ToolsTab: 'tools',
};

// Never actually navigated to — the Spend tab's tabPress listener (below)
// intercepts the press and pushes the Add Transaction page instead, same as
// the floating button it replaces.
function NoopScreen() {
  return null;
}

function Tabs() {
  const t = useT();
  // Tabs is itself a screen of the root stack, so this is that stack's
  // navigation — what the Spend tab needs to push Add Transaction over the
  // whole tab bar.
  const rootNavigation = useNavigation<RootNav>();
  const demoMode = useAppStore((s) => s.demoMode);
  const [toolsOpen, setToolsOpen] = useState(false);
  const tabNav = useRef<{ navigate: (...args: unknown[]) => void } | null>(null);
  const openTool = (target: ToolTarget) => {
    setToolsOpen(false);
    const params = target.screen === 'FinanceTool' ? { tool: target.tool } : undefined;
    tabNav.current?.navigate('Accounts', { screen: target.screen, params });
  };
  return (
    <>
      <Tab.Navigator
        key={demoMode ? 'demo' : 'real'}
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarIcon: ({ color }) =>
            TAB_ICONS[route.name] ? (
              <TabBarIcon name={TAB_ICONS[route.name]} color={color} />
            ) : null,
          tabBarLabelStyle: { fontSize: 13, fontWeight: '600' },
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textMuted,
          // Without an explicit background, iOS renders its own default
          // translucent-blur tab bar — against this app's near-black
          // (but not pure black) theme that blur reads as a stray dark
          // seam right above the tab bar on every screen.
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopWidth: StyleSheet.hairlineWidth,
          },
        })}
      >
        <Tab.Screen
          name="Accounts"
          component={AccountsStackNavigator}
          options={{ tabBarLabel: t('nav.accounts') }}
        />
        <Tab.Screen
          name="Insights"
          component={InsightsStackNavigator}
          options={{ tabBarLabel: t('nav.insights'), tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }}
        />
        <Tab.Screen
          name="Budget"
          component={BudgetStackNavigator}
          options={{ tabBarLabel: t('nav.budget') }}
        />
        <Tab.Screen
          name="SpendTab"
          component={NoopScreen}
          options={{ tabBarLabel: t('nav.spend') }}
          listeners={({ navigation }) => ({
            tabPress: (e) => {
              e.preventDefault();
              const presetAccountId = focusedAccountId(
                navigation.getState() as unknown as TabNavState,
              );
              rootNavigation.navigate(
                'AddTransaction',
                presetAccountId != null ? { presetAccountId } : undefined,
              );
            },
          })}
        />
        <Tab.Screen
          name="ToolsTab"
          component={NoopScreen}
          options={{ tabBarLabel: t('tools.title') }}
          listeners={({ navigation }) => ({
            tabPress: (e) => {
              e.preventDefault();
              tabNav.current = navigation as unknown as typeof tabNav.current;
              setToolsOpen(true);
            },
          })}
        />
      </Tab.Navigator>
      {toolsOpen ? (
        <ToolsSheet onClose={() => setToolsOpen(false)} onOpen={openTool} />
      ) : null}
    </>
  );
}

function DatabaseHooks() {
  useBootstrapActiveBoard();
  useBootstrapLanguage();
  useAutoCloudSync();
  useBrowserSync();
  useAutoSnapshot();
  return null;
}

// Demo mode swaps the database: whatever reads it is keyed and starts over,
// out of sight behind Settings, so the toggle is all the user sees.
export function RootNavigator({ screenshot }: { screenshot: boolean }) {
  const demoMode = useAppStore((s) => s.demoMode);
  const dbKey = demoMode ? 'demo' : 'real';
  const t = useT();
  const privacy = useFirstLaunchPrivacy(screenshot);
  return (
    <NavigationContainer
      ref={screenshotNav}
      theme={navigationTheme}
    >
      <RootStack.Navigator>
        <RootStack.Screen
          name="Tabs"
          component={Tabs}
          options={{ headerShown: false }}
        />
        <RootStack.Screen
          name="AddTransaction"
          component={AddTransactionScreen}
          // No fullScreenGestureEnabled: its native pan sits over the number
          // pad and cancelled fast taps that slid a point or two. Edge swipe only.
          options={({ route }) => ({
            title: t(
              route.params?.transactionId != null
                ? 'spend.editTitle'
                : 'spend.addTitle',
            ),
            // The plain word: 'common.back' carries its own ‹ for in-page
            // buttons, and the native header already draws one.
            headerBackTitle: t('common.backTitle'),
          })}
        />
        <RootStack.Screen
          name="Payees"
          component={PayeesScreen}
          options={{
            title: t('payees.title'),
            headerBackTitle: t('common.backTitle'),
            fullScreenGestureEnabled: true,
          }}
        />
        <RootStack.Screen
          name="FlaggedTransactions"
          component={FlaggedTransactionsScreen}
          options={{
            title: t('review.title'),
            headerBackTitle: t('common.backTitle'),
            fullScreenGestureEnabled: true,
          }}
        />
        <RootStack.Screen
          name="AccountSetup"
          component={AccountSetupScreen}
          options={{ headerShown: false, presentation: 'fullScreenModal' }}
        />
        <RootStack.Screen
          name="Settings"
          component={SettingsScreen}
          options={{
            title: t('settingsModal.title'),
            headerBackTitle: t('common.backTitle'),
            fullScreenGestureEnabled: true,
          }}
        />
      </RootStack.Navigator>
      <DatabaseHooks key={dbKey} />
      <AccountModal key={`account-${dbKey}`} />
      <FirstRunPrompt key={`first-run-${dbKey}`} hold={privacy.holding} />
      <PrivacySheet visible={privacy.visible} onClose={privacy.close} />
    </NavigationContainer>
  );
}
