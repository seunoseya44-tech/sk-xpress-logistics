// SK Xpress design tokens. Brand colours sampled from the official logo.
// Change colours here only; every screen reads from this file.

export const colors = {
  primary: '#E84C05', // SK Xpress orange
  primaryPressed: '#C73F02',
  primarySoft: '#FDEEE6',
  navy: '#031A3A', // SK Xpress navy
  navySoft: '#E8EDF5',

  bg: '#F5F6F8',
  surface: '#FFFFFF',
  border: '#E3E6EB',
  text: '#0B1324',
  textMuted: '#5D6676',
  textFaint: '#8B93A1',
  white: '#FFFFFF',

  success: '#11835E',
  successSoft: '#E2F4EC',
  warning: '#A85A06',
  warningSoft: '#FFF3E2',
  danger: '#C2372C',
  dangerSoft: '#FCEBEA',
  info: '#1D5FB4',
  infoSoft: '#E6EFFB',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const type = {
  display: { fontSize: 28, fontWeight: '800' as const, lineHeight: 34 },
  title: { fontSize: 20, fontWeight: '700' as const, lineHeight: 26 },
  heading: { fontSize: 16, fontWeight: '700' as const, lineHeight: 22 },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 21 },
  label: { fontSize: 13, fontWeight: '600' as const, lineHeight: 18 },
  caption: { fontSize: 12, fontWeight: '400' as const, lineHeight: 16 },
} as const;

export const shadow = {
  shadowColor: '#0B1324',
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;

/** Max content width so the admin dashboard reads well on desktop browsers. */
export const MAX_WIDTH = 960;
