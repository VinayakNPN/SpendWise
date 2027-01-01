import React, { useDeferredValue, useMemo, useState } from 'react';
import { ScrollView, SectionList, TextInput, useWindowDimensions, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { format, isToday, isYesterday, parseISO } from 'date-fns';
import { StatusBar } from 'expo-status-bar';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAccountsQuery, useDeleteExpenseMutation, useExpensesQuery, useUndeleteExpenseMutation } from '../../state/queries';
import { useTheme } from '../../state/ThemeContext';
import type { Expense } from '../../state/types';
import { Button, Chip, IconButton, Row, T, usePalette } from '../../ui';
import { entryIcon } from '../../ui/categoryIcon';
import { DURATION } from '../../ui/motion';
import { useSnackbar } from '../../ui/Snackbar';
import { ActivityFilter, groupByDay, searchEntries, totalSpent } from '../../utils/activity';
import { useFinance } from '../../utils/useFinance';

const FILTERS: { filter: ActivityFilter; label: string }[] = [{ filter: 'ALL', label: 'All' }, { filter: 'SPENT', label: 'Spent' }, { filter: 'RECEIVED', label: 'Received' }, { filter: 'MOVED', label: 'Moved' }];

const dayName = (day: string) => {
  const date = parseISO(day);
  return isToday(date) ? 'Today' : isYesterday(date) ? 'Yesterday' : format(date, 'EEE d MMM');
};

const DeleteBehind = () => {
  const palette = usePalette();
  return (
    <View style={{ width: 112, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: palette.soft, borderRadius: 16 }}>
      <Feather name="trash-2" size={20} color={palette.down} />
      <T weight={600} color={palette.down}>Delete</T>
    </View>
  );
};

/** Everything logged, by day. Tap to change, swipe left to delete. */
export const ActivityScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const { isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const gutter = width < 380 ? 16 : 24;
  const { formatMoney } = useFinance();
  const showMessage = useSnackbar();
  const { data: expenses = [] } = useExpensesQuery();
  const { data: accounts = [] } = useAccountsQuery();
  const { mutate: remove } = useDeleteExpenseMutation();
  const { mutate: restore } = useUndeleteExpenseMutation();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ActivityFilter>('ALL');
  const searched = useDeferredValue(query.trim()); // typing stays smooth with years of entries
  const found = useMemo(() => searchEntries(expenses, accounts, searched, filter), [expenses, accounts, searched, filter]);
  const sections = useMemo(() => groupByDay(found), [found]);
  const isNarrowed = searched !== '' || filter !== 'ALL';

  const removeEntry = (entry: Expense) => {
    remove(entry.id);
    showMessage({ text: `${entry.name} deleted`, onUndo: () => restore(entry.id) });
  };
  const clear = () => { setQuery(''); setFilter('ALL'); };

  const renderEntry = ({ item }: { item: Expense }) => {
    const account = accounts.find(({ id }) => id === item.account_id)?.name;
    const isIn = item.type === 'INCOME' || item.type === 'REFUND';
    return (
      <Animated.View exiting={FadeOut.duration(DURATION.change)}>
        <ReanimatedSwipeable friction={1.5} rightThreshold={80} overshootRight={false} renderRightActions={() => <DeleteBehind />} onSwipeableOpen={() => removeEntry(item)}>
          <View
            accessibilityActions={[{ name: 'delete', label: 'Delete' }]}
            onAccessibilityAction={() => removeEntry(item)}
            style={{ backgroundColor: palette.page }}
          >
            <Row
              icon={entryIcon(item)}
              title={item.name}
              detail={[item.type === 'TRANSFER' ? 'Moved' : item.category, account].filter((part) => part && part !== item.name).join(', ')}
              amount={`${isIn ? '+' : ''}${formatMoney(item.amount)}`}
              amountColor={isIn ? palette.up : item.type === 'TRANSFER' ? palette.muted : undefined}
              onPress={() => navigation.navigate('Add', { id: item.id })}
            />
          </View>
        </ReanimatedSwipeable>
      </Animated.View>
    );
  };

  const empty = isNarrowed ? (
    <View style={{ gap: 12, paddingTop: 20 }}>
      <T size={18} weight={700}>{searched ? `Nothing matches "${searched}"` : `Nothing under ${FILTERS.find((option) => option.filter === filter)?.label}`}</T>
      <T color={palette.muted}>Search looks at names, categories, notes, accounts and exact amounts.</T>
      <Button kind="outline" label="Show everything" onPress={clear} />
    </View>
  ) : (
    <View style={{ gap: 12, paddingTop: 20 }}>
      <T size={18} weight={700}>Nothing logged yet</T>
      <T color={palette.muted}>What you spend, receive and move shows here, day by day.</T>
      <Button kind="marigold" label="Add the first one" onPress={() => navigation.navigate('Add')} />
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: palette.page, paddingTop: insets.top + 8 }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={{ paddingHorizontal: gutter }}>
        <IconButton icon="arrow-left" label="Back" onPress={() => navigation.goBack()} />
        <T size={30} weight={700} accessibilityRole="header">Activity</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, marginTop: 12, paddingLeft: 16, borderRadius: 16, backgroundColor: palette.soft }}>
          <Feather name="search" size={20} color={palette.muted} />
          <TextInput
            accessibilityLabel="Search"
            value={query}
            onChangeText={setQuery}
            placeholder="Search a shop, note or amount"
            placeholderTextColor={palette.muted}
            returnKeyType="search"
            style={{ flex: 1, minHeight: 48, padding: 0, color: palette.text, fontFamily: 'AnekLatin_500Medium', fontSize: 16 }}
          />
          {query !== '' && <IconButton icon="x" label="Clear search" onPress={() => setQuery('')} />}
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 0, marginVertical: 12 }} contentContainerStyle={{ gap: 8, paddingHorizontal: gutter }}>
        {FILTERS.map((option) => <Chip key={option.filter} label={option.label} selected={filter === option.filter} onPress={() => setFilter(option.filter)} />)}
      </ScrollView>
      <SectionList
        sections={sections}
        keyExtractor={(entry) => entry.id}
        renderItem={renderEntry}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: gutter, paddingBottom: insets.bottom + 120 }}
        ListHeaderComponent={searched && found.length > 0 ? <T color={palette.muted}>{found.length} found, {formatMoney(totalSpent(found))} spent</T> : null}
        ListEmptyComponent={empty}
        renderSectionHeader={({ section }) => (
          <View>
            {section.monthSpent !== null && (
              <View accessible style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 12, paddingTop: 12 }}>
                <T size={22} weight={700}>{format(parseISO(section.day), 'MMMM')}</T>
                <T size={22} weight={700}>{formatMoney(section.monthSpent)}</T>
              </View>
            )}
            <View accessible accessibilityRole="header" style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingTop: 12, paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: palette.line }}>
              <T weight={600} color={palette.muted}>{dayName(section.day)}</T>
              {section.spent > 0 && <T weight={600} color={palette.muted}>{formatMoney(section.spent)}</T>}
            </View>
          </View>
        )}
      />
    </View>
  );
};
