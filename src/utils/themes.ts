export type AppThemeId = 'sage' | 'blush' | 'lavender' | 'sandal' | 'night' | 'maroon' | 'ocean' | 'saffron' | 'midnight' | 'mocha' | 'black-white' | 'white-black';

export interface AppThemeOption {
  id: AppThemeId;
  label: string;
  swatchBg: string;
  swatchAccent: string;
  themeColor: string;
}

export const THEME_STORAGE_KEY = 'ammas_naap_theme_v1';

export const APP_THEMES: AppThemeOption[] = [
  { id: 'sage', label: 'Sage', swatchBg: '#F6F9F7', swatchAccent: '#2E6F65', themeColor: '#2E6F65' },
  { id: 'blush', label: 'Blush', swatchBg: '#FCF7F8', swatchAccent: '#9E4A60', themeColor: '#9E4A60' },
  { id: 'lavender', label: 'Lavender', swatchBg: '#F7F6FB', swatchAccent: '#5E4D8A', themeColor: '#5E4D8A' },
  { id: 'sandal', label: 'Sandal', swatchBg: '#FBF8F3', swatchAccent: '#8A5E36', themeColor: '#8A5E36' },
  { id: 'night', label: 'Night', swatchBg: '#121716', swatchAccent: '#63B3A5', themeColor: '#121716' },
  { id: 'maroon', label: 'Maroon', swatchBg: '#FAF9F6', swatchAccent: '#7B2438', themeColor: '#7B2438' },
  { id: 'ocean', label: 'Ocean', swatchBg: '#F1F8FF', swatchAccent: '#075A98', themeColor: '#075A98' },
  { id: 'saffron', label: 'Saffron', swatchBg: '#FFF9ED', swatchAccent: '#9B4100', themeColor: '#9B4100' },
  { id: 'midnight', label: 'Midnight', swatchBg: '#0D1427', swatchAccent: '#8FC7FF', themeColor: '#0D1427' },
  { id: 'mocha', label: 'Mocha', swatchBg: '#1D1613', swatchAccent: '#F3BB7D', themeColor: '#1D1613' },
  { id: 'black-white', label: 'Black & White', swatchBg: '#000000', swatchAccent: '#FFFFFF', themeColor: '#000000' },
  { id: 'white-black', label: 'White & Black', swatchBg: '#FFFFFF', swatchAccent: '#000000', themeColor: '#FFFFFF' },
];

export function loadSavedTheme(owner:string): AppThemeId {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY+':'+owner);
    if (APP_THEMES.some((t) => t.id === raw)) {
      return raw as AppThemeId;
    }
    return 'sage';
  } catch {
    return 'sage';
  }
}

export function applyTheme(themeId: AppThemeId,owner:string) {
  document.documentElement.setAttribute('data-theme', themeId);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY+':'+owner, themeId);
  } catch {
    // Ignore storage errors
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  const option = APP_THEMES.find((t) => t.id === themeId);
  if (meta && option) {
    meta.setAttribute('content', option.themeColor);
  }
}
