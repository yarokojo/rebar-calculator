import { createContext, useContext } from 'react';

export const makeTheme = (name, primary, secondary, bg, tint, tintBorder, soft, accents, extra) => ({
  name, primary, secondary, bg, tint, tintBorder, soft, accents,
  dark: false, surface: '#fff', text: '#111', muted: '#556',
  ink: primary, ink2: secondary, onPrimary: tint, swatch: primary,
  ...extra,
});

export const THEMES = {
  black: makeTheme('Black', '#2563EB', '#0F766E', '#000000', '#1F2937', '#374151', '#CCFBF1', ['#60A5FA', '#F472B6', '#A78BFA', '#2DD4BF'],
    { dark: true, surface: '#111827', text: '#F9FAFB', muted: '#CBD5E1', ink: '#93C5FD', ink2: '#5EEAD4', onPrimary: '#DBEAFE', swatch: '#000000' }),
  sunset: makeTheme('Sunset', '#C2410C', '#BE185D', '#FFF7ED', '#FFEDD5', '#FDBA74', '#FCE7F3', ['#C2410C', '#BE185D', '#7C3AED', '#0F766E']),
  ocean: makeTheme('Ocean', '#1D4ED8', '#0F766E', '#ECFEFF', '#CFFAFE', '#67E8F9', '#CCFBF1', ['#1D4ED8', '#0E7490', '#0F766E', '#7C3AED']),
  grape: makeTheme('Grape', '#6D28D9', '#BE185D', '#F5F3FF', '#EDE9FE', '#C4B5FD', '#FCE7F3', ['#6D28D9', '#BE185D', '#1D4ED8', '#C2410C']),
  forest: makeTheme('Forest', '#166534', '#92400E', '#F0FDF4', '#DCFCE7', '#86EFAC', '#FEF3C7', ['#166534', '#92400E', '#0E7490', '#4D7C0F']),
  classic: makeTheme('Classic', '#1E3A8A', '#0F766E', '#F4F5F7', '#E0E7FF', '#C7D2FE', '#CCFBF1', ['#1E3A8A', '#1E3A8A', '#1E3A8A', '#1E3A8A']),
};

export const THEME_KEY = 'rebar_theme';

export const ThemeContext = createContext(null);

export const useTheme = () => useContext(ThemeContext);
// END OF FILE
