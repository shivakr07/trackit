import { createContext, useContext } from 'react';

const light = {
  dark: false,
  background: '#F7F7F9', card: '#FFFFFF', field: '#EDEEF1', line: '#E3E4E8', raised: '#FFFFFF',
  ink: '#111216', muted: '#5F626B', faint: '#8A8D96',
  action: '#17181D', onAction: '#FFFFFF', accent: '#4263D6', accentSoft: '#E8ECFA',
  green: '#17734F', red: '#BF3843', redSoft: '#FAEAEB', top: ['#A61E2B', '#D9606A', '#EFA3A9'],
  glass: '#FFFFFF8C', glassLine: '#FFFFFFE6', glow: ['#A9BEFF', '#DCC8FA'], glowOpacity: 0.6,
  overlay: '#00000066',
};

const dark = {
  dark: true,
  background: '#0B0C0F', card: '#15171B', field: '#1D2025', line: '#272A31', raised: '#33373F',
  ink: '#F2F3F5', muted: '#A3A7B0', faint: '#7F838D',
  action: '#F2F3F5', onAction: '#111216', accent: '#8FA8FF', accentSoft: '#1D2540',
  green: '#6CCBA3', red: '#F28A92', redSoft: '#33191C', top: ['#FF5C69', '#C24953', '#833940'],
  glass: '#FFFFFF0F', glassLine: '#FFFFFF1F', glow: ['#2F4BA8', '#573A8C'], glowOpacity: 0.5,
  overlay: '#000000A6',
};

export const themeOptions = [['system', 'Device'], ['light', 'Light'], ['dark', 'Dark']];

export function resolveTheme(preference, deviceScheme) {
  const mode = preference === 'light' || preference === 'dark' ? preference : deviceScheme;
  return mode === 'dark' ? dark : light;
}

export const ThemeContext = createContext(light);
export const useTheme = () => useContext(ThemeContext);
