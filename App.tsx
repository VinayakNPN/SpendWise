import React, { useEffect, useRef, useCallback, useState } from "react";
import { Button, Text, View } from "react-native";
import { NavigationContainer, NavigationContainerRef } from "@react-navigation/native";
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

import { RecurringPaymentsScreen } from "./src/screens/RecurringPaymentsScreen";
import { DebtScreen } from "./src/screens/DebtScreen";
import { ActivityScreen } from "./src/screens/daily/ActivityScreen";
import { AddScreen } from "./src/screens/daily/AddScreen";
import { MathsScreen } from "./src/screens/daily/MathsScreen";
import { PlanScreen } from "./src/screens/daily/PlanScreen";
import { TodayScreen } from "./src/screens/daily/TodayScreen";
import { PFScreen } from "./src/screens/PFScreen";
import { InsightsScreen } from "./src/screens/InsightsScreen";
import { AddInvestmentScreen } from "./src/screens/invest/AddInvestmentScreen";
import { HoldingScreen } from "./src/screens/invest/HoldingScreen";
import { InvestScreen } from "./src/screens/invest/InvestScreen";
import { UpdateValuesScreen } from "./src/screens/invest/UpdateValuesScreen";
import { GoalPlannerScreen } from "./src/screens/GoalPlannerScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { NetWorthBreakdownScreen } from "./src/screens/NetWorthBreakdownScreen";
import { AccountsScreen } from "./src/screens/AccountsScreen";
import { ReconcileScreen } from "./src/screens/ReconcileScreen";
import { ReportsScreen } from "./src/screens/ReportsScreen";
import { ReceiptReviewScreen } from "./src/screens/ReceiptReviewScreen";
import { PaymentQueueScreen } from "./src/screens/PaymentQueueScreen";
import { ReceiptQueueReviewScreen } from "./src/screens/ReceiptQueueReviewScreen";
import { AppStoreProvider } from "./src/state/AppStore";
import { ThemeProvider, useTheme } from "./src/state/ThemeContext";
import { initDatabase } from "./src/services/database";
import { handleSharedIntent } from "./src/services/shareIntentHandler";
import { BiometricWrapper } from "./src/components/BiometricWrapper";
import { ReminderSync } from "./src/components/ReminderSync";
import { SnackbarProvider } from "./src/ui/Snackbar";
import { TabBar } from "./src/ui/TabBar";
import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent';

// ─── Navigators ───────────────────────────────────────────────────────────────

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const queryClient = new QueryClient();

const Tabs = () => (
  <Tab.Navigator tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
    <Tab.Screen name="Today" component={TodayScreen} />
    <Tab.Screen name="Insights" component={InsightsScreen} />
    <Tab.Screen name="Plan" component={PlanScreen} />
    <Tab.Screen name="Invest" component={InvestScreen} />
  </Tab.Navigator>
);

/** Everything that is not a tab opens over the tabs, so Back always returns to where it was opened from. */
const RootStack = () => (
  <Stack.Navigator screenOptions={{ headerShown: false }}>
    <Stack.Screen name="Tabs" component={Tabs} />
    {/* The sheet draws its own rise, so the screen below stays visible behind it */}
    <Stack.Screen name="Add" component={AddScreen} options={{ presentation: "transparentModal", animation: "none" }} />
    <Stack.Screen name="Maths" component={MathsScreen} />
    <Stack.Screen name="Activity" component={ActivityScreen} />
    <Stack.Screen name="Receipts" component={PaymentQueueScreen} />
    <Stack.Screen name="ReceiptQueueReview" component={ReceiptQueueReviewScreen} />
    <Stack.Screen name="ReceiptReview" component={ReceiptReviewScreen} />
    <Stack.Screen name="RecurringPayments" component={RecurringPaymentsScreen} />
    <Stack.Screen name="Reports" component={ReportsScreen} />
    <Stack.Screen name="Goals" component={GoalPlannerScreen} />
    <Stack.Screen name="AddInvestment" component={AddInvestmentScreen} />
    <Stack.Screen name="Holding" component={HoldingScreen} />
    <Stack.Screen name="UpdateValues" component={UpdateValuesScreen} />
    <Stack.Screen name="NetWorthBreakdown" component={NetWorthBreakdownScreen} />
    <Stack.Screen name="Settings" component={SettingsScreen} />
    <Stack.Screen name="Accounts" component={AccountsScreen} />
    <Stack.Screen name="Reconcile" component={ReconcileScreen} />
    <Stack.Screen name="Debt" component={DebtScreen} />
    <Stack.Screen name="PF" component={PFScreen} />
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

      const performNavigation = (queueItemId: string) => {
        let attempts = 0;
        const tryNav = () => {
          const nav = navigationRef.current;
          if (nav && nav.isReady()) {
            nav.navigate('Receipts');
            nav.navigate('ReceiptQueueReview', { queueItemId });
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
  const { navTheme, isDark } = useTheme();
  const navigationRef = useRef<NavigationContainerRef<any> | null>(null);

  useShareIntentHandler(navigationRef);

  return (
    <SnackbarProvider>
      <StatusBar style={isDark ? "light" : "dark"} />
      <NavigationContainer theme={navTheme} ref={navigationRef}>
        <RootStack />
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
              <BiometricWrapper>
                <ShareIntentProvider options={{ debug: false, resetOnBackground: true }}>
                  <AppContent />
                </ShareIntentProvider>
              </BiometricWrapper>
            </ThemeProvider>
          </AppStoreProvider>
        </SafeAreaProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
