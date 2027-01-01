import { useTheme } from '../state/ThemeContext';

/** Colours of the approved marigold design. New screens use these; older ones still use utils/theme. */
const light = {
  page: '#FFFFFF', text: '#1E1B16', muted: '#6A655C', line: '#E9E6E0', rule: '#1E1B16', soft: '#F1EDE5',
  header: '#1F5A3C', onHeader: '#FFFFFF', marigold: '#FFB300', onMarigold: '#1E1B16', tint: '#FFF1CC',
  up: '#1F5A3C', down: '#B3261E', strong: '#1E1B16', onStrong: '#FFFFFF',
};

const dark: typeof light = {
  page: '#17130F', text: '#FFF1D6', muted: '#B9AD9A', line: '#3A3128', rule: '#B9AD9A', soft: '#3A3128',
  header: '#1F5A3C', onHeader: '#FFFFFF', marigold: '#FFB300', onMarigold: '#1E1B16', tint: '#3A3128',
  up: '#8DB79E', down: '#FF9A8F', strong: '#FFF1D6', onStrong: '#17130F',
};

export type Palette = typeof light;

export const usePalette = (): Palette => (useTheme().isDark ? dark : light);
