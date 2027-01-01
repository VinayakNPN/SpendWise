import React, { useState } from 'react';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAppStore } from '../../state/AppStore';
import { useAddCategoryMutation, useCategoriesQuery, useDeleteCategoryMutation, useUpdateCategoryMutation } from '../../state/queries';
import type { Category } from '../../state/types';
import { Field } from '../../ui';
import { confirmDelete, FormScreen, Gone } from '../../ui/forms';
import { haptics } from '../../ui/haptics';
import { MoneyField, ToggleRow } from '../../ui/inputs';
import { toNumber } from '../../utils/money';
import { useFinance } from '../../utils/useFinance';

const CategoryForm = ({ category }: { category?: Category }) => {
  const navigation = useNavigation();
  const { groupDigits } = useFinance();
  const { budget, setBudget } = useAppStore();
  const { data: categories = [] } = useCategoriesQuery();
  const { mutate: add, isPending } = useAddCategoryMutation();
  const { mutate: update } = useUpdateCategoryMutation();
  const { mutate: remove } = useDeleteCategoryMutation();

  const [name, setName] = useState(category?.name ?? '');
  const [limit, setLimit] = useState(category?.monthly_limit ? groupDigits(String(category.monthly_limit)) : '');
  const [isFixed, setIsFixed] = useState(category?.is_fixed ?? false);
  const [isTried, setIsTried] = useState(false);

  const own = budget.split?.own ?? [];
  const isOwnPart = own.some((part) => part.name === category?.name);
  const typed = name.trim();
  const isTaken = categories.some((other) => other.id !== category?.id && other.name.toLowerCase() === typed.toLowerCase());
  const problem = !typed ? 'Give it a name, like Pets' : isTaken ? `${typed} is already there. Pick another name.` : null;
  const setOwn = (next: typeof own) => { if (budget.split) setBudget({ ...budget, split: { ...budget.split, own: next } }); };

  const save = () => {
    if (problem) { setIsTried(true); haptics.problem(); return; }
    const details = { name: typed, monthly_limit: isFixed || isOwnPart ? 0 : toNumber(limit), is_fixed: isFixed };
    if (category) {
      update({ id: category.id, patch: details });
      if (isOwnPart && typed !== category.name) setOwn(own.map((part) => (part.name === category.name ? { ...part, name: typed } : part)));
    } else {
      add({ ...details, icon: 'tag', color: '#8DB79E' });
    }
    haptics.saved();
    navigation.goBack();
  };
  return (
    <FormScreen
      title={category ? category.name : 'Add a category'}
      detail={isOwnPart ? 'One of your own parts. Change its amount under Edit split.' : undefined}
      problem={isTried ? problem : null}
      action="Save"
      isBusy={isPending}
      onAction={save}
      deleteLabel={`Delete ${category?.name}`}
      onDelete={category && (() => confirmDelete(category.name, 'Spends already logged under it keep the name.', () => {
        remove(category.id);
        if (isOwnPart) setOwn(own.filter((part) => part.name !== category.name));
        navigation.goBack();
      }))}
    >
      <Field label="Name" placeholder="Pets" value={name} onChangeText={setName} maxLength={24} />
      {!isOwnPart && <ToggleRow title="This is a bill" detail="Set aside first, like rent. It never lowers today's number." value={isFixed} onChange={setIsFixed} />}
      {!isOwnPart && !isFixed && <MoneyField label="Limit each month" hint="Leave empty for no limit" value={limit} onChange={setLimit} />}
    </FormScreen>
  );
};

/** Adds a category, or changes the one given by id. A new name reaches past spends too. */
export const CategoryScreen = () => {
  const { id } = (useRoute().params ?? {}) as { id?: string };
  const { data: categories = [] } = useCategoriesQuery();
  const [category] = useState(() => categories.find((item) => item.id === id));
  return id && !category ? <Gone what="category" /> : <CategoryForm category={category} />;
};
