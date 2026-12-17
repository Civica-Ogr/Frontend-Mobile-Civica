export const COLORS = {
  // Identité institutionnelle CIVICA (bleu républicain harmonisé avec le Web)
  navy950: '#172554',
  navy900: '#1e3a8a',
  navy800: '#1e40af',
  blue950: '#172554',
  blue900: '#1e3a8a',
  blue800: '#1e40af',
  blue700: '#1d4ed8',
  blue600: '#2563eb',
  blue500: '#3b82f6',
  blue200: '#bfdbfe',
  blue100: '#dbeafe',
  blue50: '#eff6ff',
  surfaceBlue: '#f4f7fc',

  // Drapeau & accents
  emerald700: '#047857',
  emerald600: '#059669',
  emerald500: '#10b981',
  emerald100: '#d1fae5',
  emerald50: '#ecfdf5',
  cmGreen: '#007a3d',

  red600: '#dc2626',
  rose700: '#be123c',
  rose600: '#e11d48',
  rose100: '#ffe4e6',
  rose50: '#fff1f2',
  cmRed: '#ce1126',

  amber600: '#d97706',
  amber500: '#f59e0b',
  amber100: '#fef3c7',
  amber50: '#fffbeb',
  cmGold: '#fcd116',

  sky700: '#0369a1',
  sky100: '#e0f2fe',
  sky50: '#f0f9ff',

  // Neutres
  slate950: '#020617',
  slate900: '#0f172a',
  slate800: '#1e293b',
  slate700: '#334155',
  slate600: '#475569',
  slate500: '#64748b',
  slate400: '#94a3b8',
  slate300: '#cbd5e1',
  slate200: '#e2e8f0',
  slate100: '#f1f5f9',
  slate50: '#f8fafc',
  white: '#ffffff',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 999,
} as const;

export const SHADOWS = {
  card: {
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#07193b',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 5,
  },
} as const;

