import type { Feather } from '@expo/vector-icons';
import type { Expense } from '../state/types';

type IconName = keyof typeof Feather.glyphMap;

const ICONS: Record<string, IconName> = {
  Food: 'coffee', Rent: 'home', Transport: 'navigation', Health: 'heart', Shopping: 'shopping-bag', Entertainment: 'film',
  Family: 'users', Bills: 'zap', Housing: 'key', Education: 'book', Travel: 'map',
};

export const categoryIcon = (category: string): IconName => ICONS[category] ?? 'tag';

export const entryIcon = (entry: Pick<Expense, 'type' | 'category'>): IconName =>
  entry.type === 'INCOME' ? 'arrow-down-left' : entry.type === 'TRANSFER' ? 'repeat' : categoryIcon(entry.category);
