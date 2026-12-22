export type ThemeMode = 'light' | 'dark';

export type VisualStyle =
  | 'neumorphism'
  | 'glassmorphism'
  | 'minimal'
  | 'soft-modern'
  | 'executive';

export type AccentPaletteId =
  | 'slate-amber-teal'
  | 'blue-indigo'
  | 'emerald-slate'
  | 'charcoal-gold';

export type FontFamilyId = 'manrope' | 'inter' | 'plus-jakarta';
export type ShadowIntensity = 'subtle' | 'standard' | 'elevated';
export type SidebarStyle = 'floating' | 'docked';
export type AnimationIntensity = 'elastic' | 'smooth' | 'reduced';
export type DensityMode = 'compact' | 'comfortable' | 'spacious';

export interface ThemeConfig {
  mode: ThemeMode;
  style: VisualStyle;
  palette: AccentPaletteId;
  font: FontFamilyId;
  fontSize: number;
  borderRadius: number;
  shadowIntensity: ShadowIntensity;
  sidebarStyle: SidebarStyle;
  animationIntensity: AnimationIntensity;
  density: DensityMode;
}

export const THEME_STORAGE_KEY = 'df_theme_config_v2';
export const LEGACY_THEME_KEY = 'df_theme';

/**
 * Default global theme: Neumorphism Light.
 * Never defaults to Dark mode based on OS preferences.
 */
export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  mode: 'light',
  style: 'neumorphism',
  palette: 'slate-amber-teal',
  font: 'manrope',
  fontSize: 14,
  borderRadius: 18,
  shadowIntensity: 'standard',
  sidebarStyle: 'floating',
  animationIntensity: 'elastic',
  density: 'comfortable',
};

/**
 * Exact supplied FunnelTrack360-inspired Neumorphism Dark CSS variables.
 */
export const DARK_NEUMORPHISM_VARS: Record<string, string> = {
  '--ft-primary': '#334155',
  '--ft-primary-soft': 'rgba(51, 65, 85, 0.22)',
  '--ft-primary-glow': 'rgba(51, 65, 85, 0.38)',
  '--ft-on-primary': '#FFFFFF',

  '--ft-secondary': '#D97706',
  '--ft-secondary-soft': 'rgba(217, 119, 6, 0.22)',

  '--ft-accent': '#0D9488',
  '--ft-accent-soft': 'rgba(13, 148, 136, 0.22)',

  '--ft-canvas': '#1B212E',
  '--ft-surface': '#1B212E',
  '--ft-surface-solid': '#1b212e',
  '--ft-surface-elevated': '#1B212E',
  '--ft-sidebar-bg': '#1B212E',

  '--ft-sidebar-text': '#F8FAFC',
  '--ft-sidebar-muted': '#94A3B8',

  '--ft-border-color': '#283242',
  '--ft-card-border': '1px solid transparent',

  '--ft-text': '#F8FAFC',
  '--ft-text-muted': '#94A3B8',

  '--ft-success': '#15803D',
  '--ft-success-soft': 'rgba(21, 128, 61, 0.2)',
  '--ft-warning': '#B45309',
  '--ft-warning-soft': 'rgba(180, 83, 9, 0.2)',
  '--ft-danger': '#DC2626',
  '--ft-danger-soft': 'rgba(220, 38, 38, 0.2)',
  '--ft-info': '#2563EB',
  '--ft-info-soft': 'rgba(37, 99, 235, 0.2)',

  '--ft-font-body': "var(--font-manrope), 'Manrope', system-ui, -apple-system, sans-serif",
  '--ft-font-heading': "var(--font-manrope), 'Manrope', system-ui, -apple-system, sans-serif",
  '--ft-font-mono': "var(--font-mono), 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",

  '--ft-font-size': '14px',
  '--ft-heading-weight': '700',
  '--ft-letter-spacing': '0em',

  '--ft-radius': '18px',
  '--ft-radius-sm': '11px',
  '--ft-radius-lg': '24px',

  '--ft-card-shadow':
    '-10px -10px 21px rgba(55, 61, 74, 0.252), 10px 10px 21px rgba(0, 0, 0, 0.646)',
  '--ft-card-shadow-hover':
    '-12px -12px 25px rgba(55, 61, 74, 0.252), 12px 12px 25px rgba(0, 0, 0, 0.646)',
  '--ft-inset-shadow':
    'inset 3px 3px 7px rgba(0, 0, 0, 0.646), inset -3px -3px 7px rgba(55, 61, 74, 0.252)',

  '--ft-backdrop': 'none',
  '--ft-input-bg': '#1B212E',

  '--ft-pad': '18px',
  '--ft-gap': '16px',
  '--ft-row-pad': '10px 14px',
  '--ft-header-h': '60px',

  '--ft-neu-light': 'rgba(55, 61, 74, 0.252)',
  '--ft-neu-dark': 'rgba(0, 0, 0, 0.646)',

  '--ft-anim-duration': '280ms',
  '--ft-anim-ease': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  '--ft-mesh-speed': '0s',
};

/**
 * Balanced enterprise Neumorphism Light CSS variables.
 */
export const LIGHT_NEUMORPHISM_VARS: Record<string, string> = {
  '--ft-primary': '#334155',
  '--ft-primary-soft': 'rgba(51, 65, 85, 0.12)',
  '--ft-primary-glow': 'rgba(51, 65, 85, 0.22)',
  '--ft-on-primary': '#FFFFFF',

  '--ft-secondary': '#D97706',
  '--ft-secondary-soft': 'rgba(217, 119, 6, 0.14)',

  '--ft-accent': '#0D9488',
  '--ft-accent-soft': 'rgba(13, 148, 136, 0.14)',

  '--ft-canvas': '#EAEFF5',
  '--ft-surface': '#EAEFF5',
  '--ft-surface-solid': '#eaeff5',
  '--ft-surface-elevated': '#F4F7FB',
  '--ft-sidebar-bg': '#EAEFF5',

  '--ft-sidebar-text': '#0F172A',
  '--ft-sidebar-muted': '#475569',

  '--ft-border-color': '#D4DCE7',
  '--ft-card-border': '1px solid rgba(255, 255, 255, 0.55)',

  '--ft-text': '#0F172A',
  '--ft-text-muted': '#475569',

  '--ft-success': '#15803D',
  '--ft-success-soft': 'rgba(21, 128, 61, 0.13)',
  '--ft-warning': '#B45309',
  '--ft-warning-soft': 'rgba(180, 83, 9, 0.13)',
  '--ft-danger': '#DC2626',
  '--ft-danger-soft': 'rgba(220, 38, 38, 0.12)',
  '--ft-info': '#2563EB',
  '--ft-info-soft': 'rgba(37, 99, 235, 0.12)',

  '--ft-font-body': "var(--font-manrope), 'Manrope', system-ui, -apple-system, sans-serif",
  '--ft-font-heading': "var(--font-manrope), 'Manrope', system-ui, -apple-system, sans-serif",
  '--ft-font-mono': "var(--font-mono), 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",

  '--ft-font-size': '14px',
  '--ft-heading-weight': '700',
  '--ft-letter-spacing': '0em',

  '--ft-radius': '18px',
  '--ft-radius-sm': '11px',
  '--ft-radius-lg': '24px',

  '--ft-card-shadow':
    '-8px -8px 18px rgba(255, 255, 255, 0.85), 8px 8px 18px rgba(163, 177, 198, 0.48)',
  '--ft-card-shadow-hover':
    '-10px -10px 22px rgba(255, 255, 255, 0.92), 10px 10px 22px rgba(163, 177, 198, 0.56)',
  '--ft-inset-shadow':
    'inset 3px 3px 6px rgba(163, 177, 198, 0.45), inset -3px -3px 6px rgba(255, 255, 255, 0.85)',

  '--ft-backdrop': 'none',
  '--ft-input-bg': '#EAEFF5',

  '--ft-pad': '18px',
  '--ft-gap': '16px',
  '--ft-row-pad': '10px 14px',
  '--ft-header-h': '60px',

  '--ft-neu-light': 'rgba(255, 255, 255, 0.85)',
  '--ft-neu-dark': 'rgba(163, 177, 198, 0.48)',

  '--ft-anim-duration': '280ms',
  '--ft-anim-ease': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  '--ft-mesh-speed': '0s',
};

export const ACCENT_PALETTES: Record<
  AccentPaletteId,
  {
    label: string;
    primary: string;
    secondary: string;
    accent: string;
  }
> = {
  'slate-amber-teal': {
    label: 'Slate + Amber + Teal',
    primary: '#334155',
    secondary: '#D97706',
    accent: '#0D9488',
  },
  'blue-indigo': {
    label: 'Blue + Indigo',
    primary: '#1D4ED8',
    secondary: '#6366F1',
    accent: '#0284C7',
  },
  'emerald-slate': {
    label: 'Emerald + Slate',
    primary: '#0F766E',
    secondary: '#334155',
    accent: '#10B981',
  },
  'charcoal-gold': {
    label: 'Charcoal + Gold',
    primary: '#1F2937',
    secondary: '#CA8A04',
    accent: '#0D9488',
  },
};

export const FONT_FAMILIES: Record<FontFamilyId, { label: string; stack: string }> = {
  manrope: {
    label: 'Manrope',
    stack: "var(--font-manrope), 'Manrope', system-ui, -apple-system, sans-serif",
  },
  inter: {
    label: 'Inter',
    stack: "var(--font-inter), 'Inter', system-ui, -apple-system, sans-serif",
  },
  'plus-jakarta': {
    label: 'Plus Jakarta Sans',
    stack: "var(--font-jakarta), 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
  },
};

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function resolveThemeCssVariables(config: ThemeConfig): Record<string, string> {
  const base =
    config.mode === 'dark' ? { ...DARK_NEUMORPHISM_VARS } : { ...LIGHT_NEUMORPHISM_VARS };

  // Palette
  const pal = ACCENT_PALETTES[config.palette] ?? ACCENT_PALETTES['slate-amber-teal'];
  const softAlpha = config.mode === 'dark' ? 0.22 : 0.13;
  base['--ft-primary'] = pal.primary;
  base['--ft-primary-soft'] = hexToRgba(pal.primary, softAlpha);
  base['--ft-primary-glow'] = hexToRgba(pal.primary, config.mode === 'dark' ? 0.38 : 0.24);
  base['--ft-secondary'] = pal.secondary;
  base['--ft-secondary-soft'] = hexToRgba(pal.secondary, softAlpha);
  base['--ft-accent'] = pal.accent;
  base['--ft-accent-soft'] = hexToRgba(pal.accent, softAlpha);

  // Typography
  const fontStack = FONT_FAMILIES[config.font]?.stack ?? FONT_FAMILIES.manrope.stack;
  base['--ft-font-body'] = fontStack;
  base['--ft-font-heading'] = fontStack;
  base['--ft-font-size'] = `${config.fontSize}px`;

  // Radius
  const r = config.borderRadius;
  base['--ft-radius'] = `${r}px`;
  base['--ft-radius-sm'] = `${Math.max(6, Math.round(r * 0.62))}px`;
  base['--ft-radius-lg'] = `${Math.min(32, Math.round(r * 1.33))}px`;

  // Density
  if (config.density === 'compact') {
    base['--ft-pad'] = '12px';
    base['--ft-gap'] = '10px';
    base['--ft-row-pad'] = '7px 10px';
  } else if (config.density === 'spacious') {
    base['--ft-pad'] = '24px';
    base['--ft-gap'] = '22px';
    base['--ft-row-pad'] = '13px 18px';
  } else {
    base['--ft-pad'] = '18px';
    base['--ft-gap'] = '16px';
    base['--ft-row-pad'] = '10px 14px';
  }

  // Animation
  if (config.animationIntensity === 'reduced') {
    base['--ft-anim-duration'] = '0ms';
    base['--ft-anim-ease'] = 'linear';
  } else if (config.animationIntensity === 'smooth') {
    base['--ft-anim-duration'] = '180ms';
    base['--ft-anim-ease'] = 'cubic-bezier(0.4, 0, 0.2, 1)';
  } else {
    base['--ft-anim-duration'] = '280ms';
    base['--ft-anim-ease'] = 'cubic-bezier(0.34, 1.56, 0.64, 1)';
  }

  // Visual style + shadow intensity
  const scale =
    config.shadowIntensity === 'subtle' ? 0.55 : config.shadowIntensity === 'elevated' ? 1.3 : 1;

  if (config.style === 'glassmorphism') {
    base['--ft-surface'] =
      config.mode === 'dark' ? 'rgba(30, 41, 59, 0.64)' : 'rgba(255, 255, 255, 0.68)';
    base['--ft-sidebar-bg'] =
      config.mode === 'dark' ? 'rgba(24, 33, 47, 0.78)' : 'rgba(255, 255, 255, 0.76)';
    base['--ft-backdrop'] = 'blur(14px) saturate(140%)';
    base['--ft-card-border'] =
      config.mode === 'dark'
        ? '1px solid rgba(148, 163, 184, 0.18)'
        : '1px solid rgba(255, 255, 255, 0.7)';
    base['--ft-card-shadow'] =
      config.mode === 'dark'
        ? `0 ${Math.round(12 * scale)}px ${Math.round(32 * scale)}px rgba(0, 0, 0, 0.42)`
        : `0 ${Math.round(10 * scale)}px ${Math.round(28 * scale)}px rgba(15, 23, 42, 0.08)`;
    base['--ft-inset-shadow'] = 'none';
  } else if (config.style === 'minimal') {
    base['--ft-canvas'] = config.mode === 'dark' ? '#0F172A' : '#F8FAFC';
    base['--ft-surface'] = config.mode === 'dark' ? '#1E293B' : '#FFFFFF';
    base['--ft-surface-solid'] = base['--ft-surface'];
    base['--ft-sidebar-bg'] = config.mode === 'dark' ? '#111827' : '#FFFFFF';
    base['--ft-input-bg'] = config.mode === 'dark' ? '#0F172A' : '#F8FAFC';
    base['--ft-card-border'] = `1px solid ${base['--ft-border-color']}`;
    base['--ft-card-shadow'] =
      config.mode === 'dark'
        ? '0 1px 3px rgba(0, 0, 0, 0.35)'
        : '0 1px 3px rgba(15, 23, 42, 0.06)';
    base['--ft-card-shadow-hover'] =
      config.mode === 'dark'
        ? '0 4px 12px rgba(0, 0, 0, 0.45)'
        : '0 4px 12px rgba(15, 23, 42, 0.08)';
    base['--ft-inset-shadow'] = 'none';
  } else if (config.style === 'soft-modern') {
    base['--ft-canvas'] = config.mode === 'dark' ? '#141923' : '#F1F5F9';
    base['--ft-surface'] = config.mode === 'dark' ? '#1C2331' : '#FFFFFF';
    base['--ft-surface-solid'] = base['--ft-surface'];
    base['--ft-sidebar-bg'] = config.mode === 'dark' ? '#171E2B' : '#F8FAFC';
    base['--ft-input-bg'] = config.mode === 'dark' ? '#141923' : '#F1F5F9';
    base['--ft-card-border'] = `1px solid ${base['--ft-border-color']}`;
    base['--ft-card-shadow'] =
      config.mode === 'dark'
        ? `0 ${Math.round(8 * scale)}px ${Math.round(24 * scale)}px rgba(0, 0, 0, 0.36)`
        : `0 ${Math.round(8 * scale)}px ${Math.round(24 * scale)}px rgba(15, 23, 42, 0.06)`;
    base['--ft-inset-shadow'] = 'inset 0 1px 2px rgba(15, 23, 42, 0.08)';
  } else if (config.style === 'executive') {
    base['--ft-canvas'] = config.mode === 'dark' ? '#111622' : '#EEF1F6';
    base['--ft-surface'] = config.mode === 'dark' ? '#192030' : '#F9FAFC';
    base['--ft-surface-solid'] = base['--ft-surface'];
    base['--ft-sidebar-bg'] = '#1E293B';
    base['--ft-sidebar-text'] = '#F8FAFC';
    base['--ft-sidebar-muted'] = '#94A3B8';
    base['--ft-card-border'] = `1px solid ${base['--ft-border-color']}`;
    base['--ft-card-shadow'] =
      config.mode === 'dark'
        ? `0 ${Math.round(10 * scale)}px ${Math.round(26 * scale)}px rgba(0, 0, 0, 0.45)`
        : `0 ${Math.round(6 * scale)}px ${Math.round(20 * scale)}px rgba(15, 23, 42, 0.08)`;
    base['--ft-inset-shadow'] = 'inset 0 1px 2px rgba(15, 23, 42, 0.1)';
  } else if (config.shadowIntensity !== 'standard') {
    // Neumorphism with subtle/elevated shadow scaling
    const dist = Math.round((config.mode === 'dark' ? 10 : 8) * scale);
    const blur = Math.round((config.mode === 'dark' ? 21 : 18) * scale);
    base['--ft-card-shadow'] =
      `${-dist}px ${-dist}px ${blur}px ${base['--ft-neu-light']}, ${dist}px ${dist}px ${blur}px ${base['--ft-neu-dark']}`;
  }

  return base;
}

export function formatCssVariablesExport(config: ThemeConfig): string {
  const vars = resolveThemeCssVariables(config);
  const lines = Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`);
  return `:root[data-theme="${config.mode}"] {\n${lines.join('\n')}\n}`;
}
