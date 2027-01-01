import { useAddCategoryMutation, useCategoriesQuery, useUpdateCategoryMutation } from './queries';
import { useAppStore } from './AppStore';
import type { BudgetState } from './types';

/** Saves the split, and gives each of the user's own parts a category so spends can be logged under it. */
export const useSaveSplit = () => {
  const { budget, setBudget } = useAppStore();
  const { data: categories = [] } = useCategoriesQuery();
  const { mutate: addCategory } = useAddCategoryMutation();
  const { mutate: updateCategory } = useUpdateCategoryMutation();
  return (split: NonNullable<BudgetState['split']>, changes: Partial<BudgetState> = {}) => {
    split.own.forEach(({ name }) => {
      const existing = categories.find((category) => category.name === name);
      if (!existing) addCategory({ name, icon: 'tag', color: '#8DB79E', monthly_limit: 0, is_fixed: false });
      // Its money is set aside as a part now, so it no longer needs a spending limit
      else if (existing.monthly_limit > 0) updateCategory({ id: existing.id, patch: { monthly_limit: 0 } });
    });
    setBudget({ ...budget, ...changes, split });
  };
};
