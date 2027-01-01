import { format, parse } from 'date-fns';
import { Alert } from 'react-native';
import type { Investment } from '../../state/types';
import { InvestmentKind, Valuation } from '../../utils/investments';

export const KIND_COLOR: Record<InvestmentKind | 'PF', string> = {
  PF: '#FFB300', FUND: '#C9C3B7', FD: '#8DB79E', SHARES: '#E56A00', RD: '#CFE3D6',
};

/** Digits only, grouped the Indian way while typing. */
export const groupDigits = (text: string) => {
  const digits = text.replace(/[^0-9]/g, '').slice(0, 10);
  return digits ? Number(digits).toLocaleString('en-IN') : '';
};
export const toNumber = (text: string) => Number(text.replace(/[^0-9.]/g, '')) || 0;

export const DATE_FORMAT = 'dd/MM/yyyy';
export const parseDate = (text: string): Date | null => {
  const date = parse(text, DATE_FORMAT, new Date());
  return Number.isNaN(date.getTime()) || date.getFullYear() < 1990 ? null : date;
};

export const ordinal = (day: number) => {
  const suffix = day > 3 && day < 21 ? 'th' : ['th', 'st', 'nd', 'rd'][day % 10] ?? 'th';
  return `${day}${suffix}`;
};
export const shortDate = (date: Date | string) => format(new Date(date), 'd MMM yyyy');
export const dayAndMonth = (date: Date | string) => format(new Date(date), 'd MMMM');

/** "+₹6,450 (9.0%)" or "−₹1,640 (6.3%)". */
export const gainText = ({ value, invested }: Pick<Valuation, 'value' | 'invested'>, money: (amount: number) => string) => {
  const gain = value - invested;
  const percent = invested > 0 ? ` (${Math.abs((gain / invested) * 100).toFixed(1)}%)` : '';
  return `${gain < 0 ? '−' : '+'}${money(Math.abs(gain))}${percent}`;
};

export const confirmRemove = (investment: Investment, onConfirm: () => void) =>
  Alert.alert(`Remove ${investment.name}?`, 'It leaves this app only. Your real investment is not affected.', [
    { text: 'Keep', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: onConfirm },
  ]);
