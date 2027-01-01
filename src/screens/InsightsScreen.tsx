import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PressableScale } from "../components/PressableScale";
import { useExpensesQuery } from "../state/queries";
import { useTheme } from "../state/ThemeContext";
import { localMonthKey } from "../utils/dates";
import { categorySpend, describeWeeklyChange, weeklyReport } from "../utils/finance";
import type { ThemeColors } from "../utils/theme";
import { FontSize, Radius, Spacing } from "../utils/theme";
import { useFinance } from "../utils/useFinance";

const createStyles = (c: ThemeColors) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: c.background },
    content: { padding: Spacing.lg + 2, paddingBottom: Spacing.xl },
    headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 10, marginBottom: 14 },
    section: { color: c.textSecondary, letterSpacing: 1.4, fontWeight: "700", fontSize: FontSize.small + 1 },
    title: { color: c.text, fontSize: 21, fontWeight: "800" },
    goalBtn: { backgroundColor: c.primaryMuted, borderRadius: Radius.lg + 2, paddingHorizontal: 13, paddingVertical: Spacing.sm },
    goalText: { color: c.primary, fontWeight: "700" },
    historyDrawer: {
      position: "absolute",
      right: 0,
      top: 0,
      bottom: 0,
      width: "80%",
      backgroundColor: c.surface,
      borderLeftWidth: 1,
      borderLeftColor: c.border,
      padding: Spacing.md,
    },
    
    // Insights styles
    
    card: { backgroundColor: c.cardBackground, borderRadius: Radius.xl, padding: Spacing.lg, marginBottom: Spacing.md, borderWidth: 1, borderColor: c.cardBorder },
    cardHeader: { color: c.textSecondary, fontSize: FontSize.body, fontWeight: "700", marginBottom: Spacing.md },
    barRow: { flexDirection: "row", alignItems: "center", marginBottom: Spacing.sm },
    barLabel: { flex: 1, color: c.text, fontSize: FontSize.small, fontWeight: "600" },
    barValue: { color: c.text, fontSize: FontSize.small, fontWeight: "700", marginLeft: 8 },
    barTrack: { height: 8, backgroundColor: c.borderLight, borderRadius: 4, overflow: "hidden", marginTop: 4 },
    barFill: { height: "100%", borderRadius: 4 },
    
    insightBox: { backgroundColor: c.primaryMuted, padding: Spacing.md, borderRadius: Radius.md, marginTop: Spacing.sm },
    insightText: { color: c.primary, fontWeight: "600", fontSize: FontSize.body },

    inputBar: {
      flexDirection: "row",
      alignItems: "flex-end",
      borderTopWidth: 1,
      borderTopColor: c.border,
      backgroundColor: c.surface,
      paddingHorizontal: 10,
      paddingVertical: 10,
    },
  });

export const InsightsScreen = () => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { data: expenses = [] } = useExpensesQuery();
  const { colors } = useTheme();
  const { formatMoney } = useFinance();
  const styles = React.useMemo(() => createStyles(colors), [colors]);

  const split = categorySpend(expenses);
  const weekly = weeklyReport(expenses);
  const thisMonthExpenses = expenses.filter((e) => localMonthKey(e.date) === localMonthKey() && (e.type === "EXPENSE" || !e.type));
  const largestExpense = [...thisMonthExpenses].sort((a, b) => b.amount - a.amount)[0];
  const totalSpendMonth = thisMonthExpenses.reduce((sum, e) => sum + e.amount, 0);
  const categoryKeys = Object.keys(split).sort((a, b) => split[b] - split[a]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top, 14) }]}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Insights</Text>
        <PressableScale style={styles.goalBtn} onPress={() => navigation.navigate("Goals")}>
          <Text style={styles.goalText}>Goals</Text>
        </PressableScale>
      </View>
      <View>
        <View style={styles.card}>
          <Text style={styles.cardHeader}>Spending by Category</Text>
          {categoryKeys.slice(0, 5).map((cat, idx) => {
            const amount = split[cat];
            const pct = totalSpendMonth > 0 ? (amount / totalSpendMonth) * 100 : 0;
            const barColors = [colors.primary, colors.healthy, colors.warning, colors.destructive, colors.text];
            return (
              <View key={cat} style={{ marginBottom: Spacing.md }}>
                <View style={styles.barRow}>
                  <Text style={styles.barLabel}>{cat}</Text>
                  <Text style={styles.barValue}>{formatMoney(amount)}</Text>
                </View>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${Math.min(100, Math.max(2, pct))}%`, backgroundColor: barColors[idx % barColors.length] }]} />
                </View>
              </View>
            );
          })}
          {categoryKeys.length === 0 && <Text style={{ color: colors.textSecondary }}>Not enough data.</Text>}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardHeader}>Week over Week</Text>
          <Text style={{ color: colors.text, fontSize: FontSize.body, marginBottom: 8 }}>
            This week: <Text style={{ fontWeight: "700" }}>{formatMoney(weekly.thisWeek)}</Text>
          </Text>
          <Text style={{ color: colors.text, fontSize: FontSize.body }}>
            Last week by now: <Text style={{ fontWeight: "700" }}>{formatMoney(weekly.lastWeek)}</Text>
          </Text>
          
          <View style={styles.insightBox}>
            <Text style={styles.insightText}>
              {describeWeeklyChange(weekly.diffPct)}
            </Text>
          </View>
        </View>

        {largestExpense && (
          <View style={styles.card}>
            <Text style={styles.cardHeader}>Largest Expense this Month</Text>
            <Text style={{ color: colors.text, fontSize: FontSize.subtitle, fontWeight: "700" }}>{largestExpense.name}</Text>
            <Text style={{ color: colors.primary, fontSize: FontSize.subtitle, fontWeight: "800", marginTop: 4 }}>{formatMoney(largestExpense.amount)}</Text>
            <Text style={{ color: colors.textTertiary, marginTop: 4 }}>{new Date(largestExpense.date).toLocaleDateString()}</Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
};
