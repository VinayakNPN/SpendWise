import React, { useEffect, useRef, useCallback, useState } from "react";
import { Button, Text, View } from "react-native";
import { NavigationContainer, NavigationContainerRef } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useFonts } from "expo-font";
import { AnekLatin_500Medium } from "@expo-google-fonts/anek-latin/500Medium";
import { AnekLatin_600SemiBold } from "@expo-google-fonts/anek-latin/600SemiBold";
import { AnekLatin_700Bold } from "@expo-google-fonts/anek-latin/700Bold";
import { AnekLatin_800ExtraBold } from "@expo-google-fonts/anek-latin/800ExtraBold";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { DashboardScreen } from "./src/screens/DashboardScreen";
import { RecurringPaymentsScreen } from "./src/screens/RecurringPaymentsScreen";
import { DebtScreen } from "./src/screens/DebtScreen";
import { ActivityScreen } from "./src/screens/ActivityScreen";
import { PFScreen } from "./src/screens/PFScreen";
import { TransactionDetailScreen } from "./src/screens/TransactionDetailScreen";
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
import { AppPrivacyToggle } from "./src/components/AppPrivacyToggle";
import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent';

// ─── Navigators ───────────────────────────────────────────────────────────────

const Tab = createBottomTabNavigator();
const DashboardStack = createNativeStackNavigator();
const InsightsStack = createNativeStackNavigator();
const SettingsStack = createNativeStackNavigator();
const ActivityStack = createNativeStackNavigator();
const InvestStack = createNativeStackNavigator();
const QueueStack = createNativeStackNavigator();

const queryClient = new QueryClient();

// ─── Stack Navigators ─────────────────────────────────────────────────────────

function DashboardStackNavigator() {
  return (
    <DashboardStack.Navigator screenOptions={{ headerShown: false }}>
      <DashboardStack.Screen name="DashboardHome" component={DashboardScreen} />
      <DashboardStack.Screen name="RecurringPayments" component={RecurringPaymentsScreen} />
      <DashboardStack.Screen name="Reports" component={ReportsScreen} />
      <DashboardStack.Screen name="ReceiptReview" component={ReceiptReviewScreen} />
    </DashboardStack.Navigator>
  );
}

function InsightsStackNavigator() {
  return (
    <InsightsStack.Navigator screenOptions={{ headerShown: false }}>
      <InsightsStack.Screen name="InsightsHome" component={InsightsScreen} />
      <InsightsStack.Screen name="Goals" component={GoalPlannerScreen} />
    </InsightsStack.Navigator>
  );
}

function InvestStackNavigator() {
  return (
    <InvestStack.Navigator screenOptions={{ headerShown: false }}>
      <InvestStack.Screen name="InvestHome" component={InvestScreen} />
      <InvestStack.Screen name="AddInvestment" component={AddInvestmentScreen} />
      <InvestStack.Screen name="Holding" component={HoldingScreen} />
      <InvestStack.Screen name="UpdateValues" component={UpdateValuesScreen} />
      <InvestStack.Screen name="NetWorthBreakdown" component={NetWorthBreakdownScreen} />
    </InvestStack.Navigator>
  );
}

function ActivityStackNavigator() {
  return (
    <ActivityStack.Navigator screenOptions={{ headerShown: false }}>
      <ActivityStack.Screen name="ActivityHome" component={ActivityScreen} />
      <ActivityStack.Screen name="TransactionDetail" component={TransactionDetailScreen} />
      <ActivityStack.Screen name="ReceiptReview" component={ReceiptReviewScreen} />
    </ActivityStack.Navigator>
  );
}

function SettingsStackNavigator() {
  return (
    <SettingsStack.Navigator screenOptions={{ headerShown: false }}>
      <SettingsStack.Screen name="SettingsHome" component={SettingsScreen} />
      <SettingsStack.Screen name="Accounts" component={AccountsScreen} />
      <SettingsStack.Screen name="Reconcile" component={ReconcileScreen} />
      <SettingsStack.Screen name="Debt" component={DebtScreen} />
      <SettingsStack.Screen name="PF" component={PFScreen} />
    </SettingsStack.Navigator>
  );
}

/**
 * Payment Queue stack — the entry point for shared receipts.
 * When the app is opened via a share intent we navigate here directly.
 */
function QueueStackNavigator() {
  return (
    <QueueStack.Navigator screenOptions={{ headerShown: false }}>
      <QueueStack.Screen name="PaymentQueueHome" component={PaymentQueueScreen} />
      <QueueStack.Screen name="ReceiptQueueReview" component={ReceiptQueueReviewScreen} />
    </QueueStack.Navigator>
  );
}

// ─── Share Intent Hook ────────────────────────────────────────────────────────

/**
 * Detects incoming Android share intents (ACTION_SEND with image data) and
 * routes the app to the Payment Queue screen with the shared image pre-loaded.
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
            (nav as any).navigate('Queue');
            setTimeout(() => {
              (nav as any).navigate('Queue', {
                screen: 'ReceiptQueueReview',
                params: { queueItemId },
              });
            }, 200);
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
  const { colors, navTheme, isDark } = useTheme();
  const navigationRef = useRef<NavigationContainerRef<any> | null>(null);

  useShareIntentHandler(navigationRef);

  return (
    <NavigationContainer theme={navTheme} ref={navigationRef}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarHideOnKeyboard: true,
          tabBarStyle: {
            backgroundColor: colors.tabBarBackground,
            borderTopColor: colors.tabBarBorder,
            minHeight: 62,
          },
          tabBarActiveTintColor: colors.tabBarActive,
          tabBarInactiveTintColor: colors.tabBarInactive,
          tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        }}
      >
        <Tab.Screen
          name="Home"
          component={DashboardStackNavigator}
          options={{ tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={color} /> }}
        />
        <Tab.Screen
          name="Activity"
          component={ActivityStackNavigator}
          options={{ tabBarIcon: ({ color, size }) => <Feather name="list" size={size} color={color} /> }}
        />
        <Tab.Screen
          name="Queue"
          component={QueueStackNavigator}
          options={{
            tabBarLabel: "Receipts",
            tabBarIcon: ({ color, size }) => (
              <MaterialCommunityIcons name="receipt-text-outline" size={size} color={color} />
            ),
          }}
        />
        <Tab.Screen
          name="Insights"
          component={InsightsStackNavigator}
          options={{
            tabBarIcon: ({ color, size }) => <MaterialCommunityIcons name="chart-bar" size={size} color={color} />,
          }}
        />
        <Tab.Screen
          name="Invest"
          component={InvestStackNavigator}
          options={{ tabBarIcon: ({ color, size }) => <Feather name="trending-up" size={size} color={color} /> }}
        />
        <Tab.Screen
          name="Settings"
          component={SettingsStackNavigator}
          options={{ tabBarIcon: ({ color, size }) => <Ionicons name="settings-outline" size={size} color={color} /> }}
        />
      </Tab.Navigator>
      <AppPrivacyToggle />
      <ReminderSync />
    </NavigationContainer>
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
  );
}
