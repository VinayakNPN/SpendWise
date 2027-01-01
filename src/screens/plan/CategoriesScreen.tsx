import React from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAppStore } from '../../state/AppStore';
import { useCategoriesQuery, useUpdateCategoryMutation } from '../../state/queries';
import type { Category } from '../../state/types';
import { useToday } from '../../state/useToday';
import { Button, PageTitle, Row, Screen, SectionTitle, T, TextButton, usePalette } from '../../ui';
import { categoryIcon } from '../../ui/categoryIcon';
import { haptics } from '../../ui/haptics';
import { useSnackbar } from '../../ui/Snackbar';
import { fitLimits } from '../../utils/plan';
import { useFinance } from '../../utils/useFinance';

/** What spending is sorted into, and how much each may take in a month. */
export const CategoriesScreen = () => {
  const navigation = useNavigation<any>();
  const palette = usePalette();
  const showMessage = useSnackbar();
  const { formatMoney } = useFinance();
  const { budget } = useAppStore();
  const { data: categories = [] } = useCategoriesQuery();
  const { mutate: update } = useUpdateCategoryMutation();
  const { spend } = useToday();

  const own = new Set(budget.split?.own.map((part) => part.name));
  const daily = categories.filter((category) => !category.is_fixed && !own.has(category.name));
  const setAside = categories.filter((category) => category.is_fixed || own.has(category.name));
  const total = daily.reduce((sum, category) => sum + category.monthly_limit, 0);

  const fit = () => {
    const before = daily.map(({ id, monthly_limit }) => ({ id, monthly_limit }));
    fitLimits(daily, spend).forEach(({ id, limit }) => update({ id, patch: { monthly_limit: limit } }));
    haptics.saved();
    showMessage({ text: 'Limits changed to fit your plan', onUndo: () => before.forEach(({ id, monthly_limit }) => update({ id, patch: { monthly_limit } })) });
  };
  const rows = (items: Category[], amount: (category: Category) => string | undefined) => items.map((category, index) => (
    <Row key={category.id} icon={categoryIcon(category.name)} title={category.name} amount={amount(category)} onPress={() => navigation.navigate('Category', { id: category.id })} isLast={index === items.length - 1} />
  ));
  return (
    <Screen footer={<Button kind="marigold" label="Add a category" onPress={() => navigation.navigate('Category')} />}>
      <PageTitle title="Categories and limits" detail={spend > 0 ? `Limits use ${formatMoney(total)} of the ${formatMoney(spend)} you have to spend` : undefined} onBack={() => navigation.goBack()} />
      <View style={{ gap: 20 }}>
        {total > spend && spend > 0 && (
          <View>
            <T weight={600} color={palette.down}>That is {formatMoney(total - spend)} too much.</T>
            <TextButton label="Shrink them to fit" onPress={fit} />
          </View>
        )}
        <View>
          <SectionTitle title="Day to day" />
          {rows(daily, ({ monthly_limit: limit }) => (limit > 0 ? formatMoney(limit) : 'No limit'))}
        </View>
        {setAside.length > 0 && (
          <View>
            <SectionTitle title="Set aside first" />
            <T color={palette.muted}>Spends here are bills, so they never lower your number for the day.</T>
            {rows(setAside, () => undefined)}
          </View>
        )}
      </View>
    </Screen>
  );
};
