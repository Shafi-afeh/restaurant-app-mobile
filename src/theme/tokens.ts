// Design tokens — Apple Human Interface Guidelines inspired.
// Light, airy surfaces; restrained color; generous radii; hairline separators.

export const colors = {
  // Surfaces (iOS systemGroupedBackground family)
  background: '#F5F5F7',
  surface: '#FFFFFF',
  surfaceSecondary: '#F2F2F7',
  fill: '#E9E9EB',
  fillSecondary: '#F2F2F7',

  // Labels
  label: '#1D1D1F',
  labelSecondary: '#6E6E73',
  labelTertiary: '#8E8E93',
  labelOnDark: '#FFFFFF',
  labelOnDarkSecondary: 'rgba(255,255,255,0.72)',

  // Brand + system accents
  accent: '#0E7A3D', // deep food-rescue green
  accentBright: '#34C759',
  accentSoft: '#E4F2E9',
  blue: '#0071E3',
  blueSoft: '#E8F1FB',
  orange: '#FF9F0A',
  orangeSoft: '#FFF3E0',
  red: '#FF3B30',
  redSoft: '#FDECEA',
  purple: '#AF52DE',
  purpleSoft: '#F5EAFB',
  teal: '#30B0C7',
  tealSoft: '#E2F4F7',

  // Structure
  separator: 'rgba(60,60,67,0.10)',
  hairline: 'rgba(60,60,67,0.16)',
  overlay: 'rgba(0,0,0,0.45)',
} as const;

export const radius = {
  xs: 8,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  xxl: 28,
  full: 999,
} as const;

export const space = (units: number) => units * 4;

export const shadow = {
  card: {
    shadowColor: '#000000',
    shadowOpacity: 0.05,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  raised: {
    shadowColor: '#000000',
    shadowOpacity: 0.10,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 5,
  },
  pill: {
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
} as const;

export const type = {
  largeTitle: { fontSize: 32, fontWeight: '800' as const, letterSpacing: -0.7, color: colors.label },
  title1: { fontSize: 26, fontWeight: '800' as const, letterSpacing: -0.5, color: colors.label },
  title2: { fontSize: 20, fontWeight: '700' as const, letterSpacing: -0.3, color: colors.label },
  title3: { fontSize: 16, fontWeight: '700' as const, color: colors.label },
  headline: { fontSize: 15, fontWeight: '700' as const, color: colors.label },
  body: { fontSize: 15, fontWeight: '400' as const, color: colors.label },
  callout: { fontSize: 14, fontWeight: '400' as const, color: colors.label },
  footnote: { fontSize: 12, fontWeight: '400' as const, color: colors.labelSecondary },
  caption: { fontSize: 11, fontWeight: '600' as const, color: colors.labelTertiary },
  eyebrow: { fontSize: 11, fontWeight: '800' as const, letterSpacing: 1.1, color: colors.accent },
} as const;

export const hitSlop = { top: 10, bottom: 10, left: 10, right: 10 };
