import { createContext, useContext } from 'react';

const light = {
  dark: false,
  background: '#F2F3F7', card: '#FFFFFF', field: '#F2F3F7', line: '#E6E7EC',
  ink: '#121316', muted: '#62656E', faint: '#8A8D96',
  accent: '#0B65D8', onAccent: '#FFFFFF', accentSoft: '#E3EEFD',
  green: '#0B7A55', greenSoft: '#DFF4EB', red: '#C7303F', redSoft: '#FCE6E8',
  overlay: '#00000066',
};

const dark = {
  dark: true,
  background: '#000000', card: '#17181B', field: '#24262B', line: '#2B2D33',
  ink: '#F5F6F8', muted: '#A9ACB5', faint: '#858892',
  accent: '#6BAEFF', onAccent: '#001B3D', accentSoft: '#14294A',
  green: '#5AD3A4', greenSoft: '#10301F', red: '#FF8088', redSoft: '#3A1519',
  overlay: '#000000A6',
};

export const themeOptions = [['system', 'Device'], ['light', 'Light'], ['dark', 'Dark']];

export function resolveTheme(preference, deviceScheme) {
  const mode = preference === 'light' || preference === 'dark' ? preference : deviceScheme;
  return mode === 'dark' ? dark : light;
}

export const ThemeContext = createContext(light);
export const useTheme = () => useContext(ThemeContext);
