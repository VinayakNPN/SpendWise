import { useTheme } from '../state/ThemeContext';

/** Every colour in the app, for light and dark. */
const light = {
  page: '#FFFFFF', text: '#1E1B16', muted: '#6A655C', line: '#E9E6E0', rule: '#1E1B16', soft: '#F1EDE5',
  marigold: '#FFB300', onMarigold: '#1E1B16', leaf: '#1F5A3C', onLeaf: '#FFFFFF',
  up: '#1F5A3C', down: '#B3261E', strong: '#1E1B16', onStrong: '#FFFFFF', scrim: 'rgba(30,27,22,0.4)',
  /** Today's header. In the dark it stays dark and only the number glows. */
  today: { background: '#FFB300', text: '#1E1B16', figure: '#1E1B16', track: '#FFD980', fill: '#1E1B16' },
  cord: '#1F5A3C', plus: '#1E1B16',
  split: { bills: '#1E1B16', invest: '#1F5A3C', goals: '#8DB79E', own: '#C9C3B7', spend: '#FFB300' },
};

const dark: typeof light = {
  page: '#17130F', text: '#FFF1D6', muted: '#B9AD9A', line: '#3A3128', rule: '#B9AD9A', soft: '#3A3128',
  marigold: '#FFB300', onMarigold: '#1E1B16', leaf: '#1F5A3C', onLeaf: '#FFFFFF',
  up: '#8DB79E', down: '#FF9A8F', strong: '#FFF1D6', onStrong: '#17130F', scrim: 'rgba(0,0,0,0.6)',
  today: { background: '#17130F', text: '#FFF1D6', figure: '#FFB300', track: '#3A3128', fill: '#FFB300' },
  cord: '#5E9B78', plus: '#3A3128',
  split: { bills: '#FFF1D6', invest: '#3F8A62', goals: '#8DB79E', own: '#8A7F70', spend: '#FFB300' },
};

/** The split drawn on a marigold header, where spending money can't be marigold too. */
export const SPLIT_ON_MARIGOLD = { bills: '#1E1B16', invest: '#1F5A3C', goals: '#8DB79E', own: '#FFD980', spend: '#FFFFFF' };

export type Palette = typeof light;

export const usePalette = (): Palette => (useTheme().isDark ? dark : light);
