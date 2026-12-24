import { ThemeId } from '@/types/database';

export interface ReverieTheme {
  id: ThemeId;
  name: string;
  subtitle: string;
  mood: string;
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceHover: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  accentText: string;
  badgeBg: string;
  badgeText: string;
  textureClass?: string;
  swatch: [string, string, string];
}

export const REVERIE_THEMES: Record<ThemeId, ReverieTheme> = {
  'vanilla-dreams': {
    id: 'vanilla-dreams',
    name: 'Vanilla Dreams',
    subtitle: 'Warm cream, aged paper & espresso ink',
    mood: 'Quiet morning journal',
    isDark: false,
    bg: '#FAF6F0',
    surface: '#F4EDE3',
    surfaceHover: '#EFE5D8',
    text: '#2B211C',
    muted: '#78675D',
    border: '#E5D9CA',
    accent: '#85583A',
    accentText: '#FAF6F0',
    badgeBg: '#ECE1D2',
    badgeText: '#5C3D28',
    textureClass: 'theme-texture-paper',
    swatch: ['#FAF6F0', '#E5D9CA', '#85583A'],
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight',
    subtitle: 'Deep indigo sky, soft moonlight & subtle stars',
    mood: '2 AM constellations',
    isDark: true,
    bg: '#0B1120',
    surface: '#121B30',
    surfaceHover: '#192440',
    text: '#F1F5F9',
    muted: '#94A3B8',
    border: '#1E2D4A',
    accent: '#93C5FD',
    accentText: '#0B1120',
    badgeBg: '#182542',
    badgeText: '#BFDBFE',
    textureClass: 'theme-texture-stars',
    swatch: ['#0B1120', '#192440', '#93C5FD'],
  },
  'lavender-haze': {
    id: 'lavender-haze',
    name: 'Lavender Haze',
    subtitle: 'Soft violet mist, plum typography & serene edges',
    mood: 'Dreamy & unhurried',
    isDark: false,
    bg: '#F7F3FB',
    surface: '#EFE8F7',
    surfaceHover: '#E7DDF3',
    text: '#2A1F38',
    muted: '#6E5E85',
    border: '#DFD2EE',
    accent: '#6F4EB3',
    accentText: '#FFFFFF',
    badgeBg: '#E6DCF4',
    badgeText: '#4F3585',
    swatch: ['#F7F3FB', '#DFD2EE', '#6F4EB3'],
  },
  'forest-mind': {
    id: 'forest-mind',
    name: 'Forest Mind',
    subtitle: 'Botanical sage linen, pine ink & natural stillness',
    mood: 'Grounded & organic',
    isDark: false,
    bg: '#F2F5F0',
    surface: '#E8EFE6',
    surfaceHover: '#DFE8DC',
    text: '#1D2B22',
    muted: '#586C5F',
    border: '#D3E0D0',
    accent: '#396548',
    accentText: '#F5FAF6',
    badgeBg: '#DCE8DA',
    badgeText: '#274933',
    swatch: ['#F2F5F0', '#D3E0D0', '#396548'],
  },
  'rose-letters': {
    id: 'rose-letters',
    name: 'Rose Letters',
    subtitle: 'Blush stationery, burgundy ink & romantic poise',
    mood: 'Handwritten correspondence',
    isDark: false,
    bg: '#FDF5F6',
    surface: '#F7E9EC',
    surfaceHover: '#F2DFE3',
    text: '#361C24',
    muted: '#84606B',
    border: '#ECD3D9',
    accent: '#B04D67',
    accentText: '#FFF8F9',
    badgeBg: '#F3DDE2',
    badgeText: '#7D3045',
    swatch: ['#FDF5F6', '#ECD3D9', '#B04D67'],
  },
  'after-hours': {
    id: 'after-hours',
    name: 'After Hours',
    subtitle: 'Obsidian black, charcoal surfaces & monochrome editorial',
    mood: 'Gallery print in the dark',
    isDark: true,
    bg: '#09090B',
    surface: '#131316',
    surfaceHover: '#1C1C21',
    text: '#FAFAFA',
    muted: '#A1A1AA',
    border: '#27272A',
    accent: '#F4F4F5',
    accentText: '#09090B',
    badgeBg: '#1F1F24',
    badgeText: '#E4E4E7',
    swatch: ['#09090B', '#27272A', '#F4F4F5'],
  },
  'golden-hour': {
    id: 'golden-hour',
    name: 'Golden Hour',
    subtitle: 'Sunlit peach warmth, amber glow & roasted umber text',
    mood: 'Late afternoon light',
    isDark: false,
    bg: '#FDF6EE',
    surface: '#F7EADB',
    surfaceHover: '#F2E0CC',
    text: '#382214',
    muted: '#8A644B',
    border: '#EDD7BE',
    accent: '#C26425',
    accentText: '#FFFBF7',
    badgeBg: '#F4DFC8',
    badgeText: '#8A4113',
    swatch: ['#FDF6EE', '#EDD7BE', '#C26425'],
  },
};

export const THEME_LIST: ReverieTheme[] = Object.values(REVERIE_THEMES);

export function getTheme(themeId?: string | null): ReverieTheme {
  if (themeId && themeId in REVERIE_THEMES) {
    return REVERIE_THEMES[themeId as ThemeId];
  }
  return REVERIE_THEMES['vanilla-dreams'];
}
