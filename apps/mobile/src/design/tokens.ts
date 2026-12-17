/**
 * MIND — Quiet Interface
 *
 * One monochrome system, used everywhere. Gold is reserved for coins and
 * rewards and never decorates a screen. Negative space is a component.
 */

export const colors = {
  black: '#000000',
  surface: '#090909',
  raised: '#111111',
  elevated: '#151515',
  line: '#1E1E1E',
  lineStrong: '#2A2A2A',
  text: '#FFFFFF',
  textSecondary: '#BDBDBD',
  textMuted: '#777777',
  gold: '#C6A46A',
  goldDim: '#8A7048',
  danger: '#C58B80',
  positive: '#9BB095',
  transparent: 'transparent',
  scrim: 'rgba(0,0,0,0.72)',
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
  giant: 64,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  pill: 999,
} as const;

export const type = {
  display: 34,
  title: 26,
  heading: 20,
  subheading: 17,
  body: 15,
  small: 13,
  caption: 12,
  micro: 10,
} as const;

export const fonts = {
  light: 'Inter_300Light',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
} as const;

export const layout = {
  screenPadding: 20,
  headerHeight: 56,
  tabBarHeight: 62,
  maxContentWidth: 560,
  hitSlop: 8,
} as const;

export const motion = {
  fast: 140,
  base: 220,
  slow: 360,
} as const;
