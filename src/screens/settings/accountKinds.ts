import type { Feather } from '@expo/vector-icons';
import type { AccountType } from '../../state/types';

export const ACCOUNT_KINDS: { id: AccountType; label: string; icon: keyof typeof Feather.glyphMap }[] = [
  { id: 'BANK', label: 'Bank', icon: 'credit-card' },
  { id: 'SAVINGS', label: 'Savings', icon: 'archive' },
  { id: 'WALLET', label: 'Wallet', icon: 'smartphone' },
  { id: 'UPI_LITE', label: 'UPI Lite', icon: 'zap' },
  { id: 'CASH', label: 'Cash', icon: 'dollar-sign' },
  { id: 'EMERGENCY_FUND', label: 'Emergency money', icon: 'shield' },
  { id: 'INVESTMENT', label: 'Investment', icon: 'trending-up' },
];
export const accountKind = (type: AccountType) => ACCOUNT_KINDS.find(({ id }) => id === type) ?? ACCOUNT_KINDS[0];
