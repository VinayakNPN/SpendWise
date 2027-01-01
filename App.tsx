import React, { useEffect, useMemo, useRef, useCallback, useState } from "react";
import { Button, Text, View } from "react-native";
import { DarkTheme, DefaultTheme, NavigationContainer, NavigationContainerRef } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { AnekLatin_500Medium } from "@expo-google-fonts/anek-latin/500Medium";
import { AnekLatin_600SemiBold } from "@expo-google-fonts/anek-latin/600SemiBold";
import { AnekLatin_700Bold } from "@expo-google-fonts/anek-latin/700Bold";
import { AnekLatin_800ExtraBold } from "@expo-google-fonts/anek-latin/800ExtraBold";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { AppLock } from "./src/components/AppLock";
import { ReminderSync } from "./src/components/ReminderSync";
import { ActivityScreen } from "./src/screens/daily/ActivityScreen";
import { AddScreen } from "./src/screens/daily/AddScreen";
import { MathsScreen } from "./src/screens/daily/MathsScreen";
import { StreakScreen } from "./src/screens/daily/StreakScreen";
import { TodayScreen } from "./src/screens/daily/TodayScreen";
import { InsightsScreen } from "./src/screens/insights/InsightsScreen";
import { RecapScreen } from "./src/screens/insights/RecapScreen";
import { AddInvestmentScreen } from "./src/screens/invest/AddInvestmentScreen";
import { HoldingScreen } from "./src/screens/invest/HoldingScreen";
import { InvestScreen } from "./src/screens/invest/InvestScreen";
import { UpdateValuesScreen } from "./src/screens/invest/UpdateValuesScreen";
import { BillScreen } from "./src/screens/plan/BillScreen";
import { BillsScreen } from "./src/screens/plan/BillsScreen";
import { CategoriesScreen } from "./src/screens/plan/CategoriesScreen";
import { CategoryScreen } from "./src/screens/plan/CategoryScreen";
import { GoalMoneyScreen } from "./src/screens/plan/GoalMoneyScreen";
import { GoalScreen } from "./src/screens/plan/GoalScreen";
import { LoanScreen } from "./src/screens/plan/LoanScreen";
import { LoansScreen } from "./src/screens/plan/LoansScreen";
import { PlanScreen } from "./src/screens/plan/PlanScreen";
import { SplitScreen } from "./src/screens/plan/SplitScreen";
import { ReceiptScreen } from "./src/screens/receipts/ReceiptScreen";
import { ReceiptsScreen } from "./src/screens/receipts/ReceiptsScreen";
import { AccountEditScreen } from "./src/screens/settings/AccountEditScreen";
import { AccountScreen } from "./src/screens/settings/AccountScreen";
import { AccountsScreen } from "./src/screens/settings/AccountsScreen";
import { IncomeScreen } from "./src/screens/settings/IncomeScreen";
import { NetWorthScreen } from "./src/screens/settings/NetWorthScreen";
import { PayScreen } from "./src/screens/settings/PayScreen";
import { ProfileScreen } from "./src/screens/settings/ProfileScreen";
import { ReconcileScreen } from "./src/screens/settings/ReconcileScreen";
import { SettingsScreen } from "./src/screens/settings/SettingsScreen";
import { SetupScreen } from "./src/screens/setup/SetupScreen";
import { getAllExpenses, initDatabase } from "./src/services/database";
import { handleSharedIntent } from "./src/services/shareIntentHandler";
import { AppStoreProvider, useAppStore } from "./src/state/AppStore";
import { loadEverything } from "./src/state/queries";
import { ThemeProvider, useTheme } from "./src/state/ThemeContext";
import { usePalette } from "./src/ui/palette";
import { SnackbarProvider } from "./src/ui/Snackbar";
import { TabBar } from "./src/ui/TabBar";
import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent';

// ─── Navigators ───────────────────────────────────────────────────────────────

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Everything is on the phone, so lists stay in memory instead of being dropped when no screen shows them
const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });

const Tabs = () => (
  <Tab.Navigator tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
    <Tab.Screen name="Today" component={TodayScreen} />
    <Tab.Screen name="Insights" component={InsightsScreen} />
    <Tab.Screen name="Plan" component={PlanScreen} />
    <Tab.Screen name="Invest" component={InvestScreen} />
  </Tab.Navigator>
);

/** Everything that is not a tab opens over the tabs, so Back always returns to where it was opened from. */
const RootStack = ({ needsSetup }: { needsSetup: boolean }) => (
  <Stack.Navigator initialRouteName={needsSetup ? "Setup" : "Tabs"} screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Setup" component={SetupScreen} />
    <Stack.Screen name="Tabs" component={Tabs} />
    {/* The sheet draws its own rise, so the screen below stays visible behind it */}
    <Stack.Screen name="Add" component={AddScreen} options={{ presentation: "transparentModal", animation: "none" }} />
    <Stack.Screen name="Maths" component={MathsScreen} />
    <Stack.Screen name="Activity" component={ActivityScreen} />
    <Stack.Screen name="Streak" component={StreakScreen} />
    <Stack.Screen name="Recap" component={RecapScreen} />
    <Stack.Screen name="Receipts" component={ReceiptsScreen} />
    <Stack.Screen name="Receipt" component={ReceiptScreen} />
    <Stack.Screen name="Split" component={SplitScreen} />
    <Stack.Screen name="Bills" component={BillsScreen} />
    <Stack.Screen name="Bill" component={BillScreen} />
    <Stack.Screen name="Loans" component={LoansScreen} />
    <Stack.Screen name="Loan" component={LoanScreen} />
    <Stack.Screen name="Goal" component={GoalScreen} />
    <Stack.Screen name="GoalMoney" component={GoalMoneyScreen} />
    <Stack.Screen name="Categories" component={CategoriesScreen} />
    <Stack.Screen name="Category" component={CategoryScreen} />
    <Stack.Screen name="AddInvestment" component={AddInvestmentScreen} />
    <Stack.Screen name="Holding" component={HoldingScreen} />
    <Stack.Screen name="UpdateValues" component={UpdateValuesScreen} />
    <Stack.Screen name="Settings" component={SettingsScreen} />
    <Stack.Screen name="Profile" component={ProfileScreen} />
    <Stack.Screen name="Pay" component={PayScreen} />
    <Stack.Screen name="Income" component={IncomeScreen} />
    <Stack.Screen name="Accounts" component={AccountsScreen} />
    <Stack.Screen name="Account" component={AccountScreen} />
    <Stack.Screen name="AccountEdit" component={AccountEditScreen} />
    <Stack.Screen name="Reconcile" component={ReconcileScreen} />
    <Stack.Screen name="NetWorth" component={NetWorthScreen} />
  </Stack.Navigator>
);

// ─── Share Intent Hook ────────────────────────────────────────────────────────

/**
 * Detects incoming Android share intents (ACTION_SEND with image data) and
 * opens the shared image for review, with the list of receipts behind it.
 *
 * Works for both cold-start (app was closed) and warm-start (app in background)
 * scenarios by listening to AppState changes as well as the initial intent.
 */
function useShareIntentHandler(navigationRef: React.RefObject<NavigationContainerRef<any> | null>) {
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  const lastHandledUri = useRef<string | null>(null);

  const processIntent = useCallback(
    async (imageUri: string | null | undefined) => {
      if (!imageUri) return;
      // Avoid processing the same URI twice within the same session
      if (lastHandledUri.current === imageUri) return;
      lastHandledUri.current = imageUri;

      const result = await handleSharedIntent(imageUri);
      if (!result) return;
      loadEverything(queryClient);

      const performNavigation = (queueItemId: string) => {
        let attempts = 0;
        const tryNav = () => {
          const nav = navigationRef.current;
          if (nav && nav.isReady()) {
            nav.navigate('Receipts');
            nav.navigate('Receipt', { id: queueItemId });
          } else if (attempts < 10) {
            attempts++;
            setTimeout(tryNav, 250);
          }
        };
        tryNav();
      };

      performNavigation(result.queueItemId);
    },
    [navigationRef],
  );

  useEffect(() => {
    if (hasShareIntent && shareIntent.files && shareIntent.files.length > 0) {
      const uri = shareIntent.files[0].path;
      processIntent(uri);
      resetShareIntent();
    } else if (hasShareIntent && shareIntent.text) {
      // If we ever want to handle text intents, we do it here. For now, just reset.
      resetShareIntent();
    }
  }, [hasShareIntent, shareIntent, processIntent, resetShareIntent]);
}

// ─── AppContent ───────────────────────────────────────────────────────────────

function AppContent() {
  const { isDark } = useTheme();
  const palette = usePalette();
  const { budget, preferences } = useAppStore();
  // Decided once: finishing setup moves on by itself, and people who already use the app never see it
  const [needsSetup] = useState(() => !preferences.isSetUp && !budget.monthlyIncome && getAllExpenses().length === 0);
  const navTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: palette.page, card: palette.page, text: palette.text, border: palette.line, primary: palette.leaf } };
  }, [isDark, palette]);
  const navigationRef = useRef<NavigationContainerRef<any> | null>(null);

  useShareIntentHandler(navigationRef);

  return (
    <SnackbarProvider>
      <StatusBar style={isDark ? "light" : "dark"} />
      <NavigationContainer theme={navTheme} ref={navigationRef}>
        <RootStack needsSetup={needsSetup} />
        <ReminderSync />
      </NavigationContainer>
    </SnackbarProvider>
  );
}

// ─── Root App ─────────────────────────────────────────────────────────────────

/** Runs before the first render, because screens start querying as soon as they mount. */
const prepareDatabase = (): boolean => {
  try {
    initDatabase();
    loadEverything(queryClient);
    return true;
  } catch (error) {
    console.error("Database setup failed:", error);
    return false;
  }
};

export default function App() {
  const [isReady, setIsReady] = useState(prepareDatabase);

  const [fontsLoaded, fontError] = useFonts({ AnekLatin_500Medium, AnekLatin_600SemiBold, AnekLatin_700Bold, AnekLatin_800ExtraBold });

  if (!isReady) {
    return (
      <View style={{ flex: 1, justifyContent: "center", padding: 24, backgroundColor: "#FFFFFF" }}>
        <Text style={{ fontSize: 20, fontWeight: "700", color: "#1E1B16" }}>The app could not open your data</Text>
        <Text style={{ fontSize: 16, marginTop: 8, color: "#1E1B16" }}>
          Your data has not been changed. Check that the phone has free storage, then try again.
        </Text>
        <Button title="Try again" onPress={() => setIsReady(prepareDatabase())} />
      </View>
    );
  }

  // If a font fails, the phone's own font is used instead of blocking the app
  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <ThemeProvider>
              <AppLock>
                <ShareIntentProvider options={{ debug: false, resetOnBackground: true }}>
                  <AppContent />
                </ShareIntentProvider>
              </AppLock>
            </ThemeProvider>
          </AppStoreProvider>
        </SafeAreaProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
