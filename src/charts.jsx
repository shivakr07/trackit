import React from 'react';
import { View } from 'react-native';
import { useTheme } from './theme.js';
import { Txt } from './ui.jsx';

// The three largest are red, strongest first; the rest fade from the accent.
export const rankStyle = (theme, index) => index < 3 ? { backgroundColor: theme.top[index] } : { backgroundColor: theme.accent, opacity: Math.max(0.2, 0.8 - (index - 3) * 0.2) };

export function ShareBar({ shares, label }) {
  const theme = useTheme();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ height: 10, flexDirection: 'row', gap: 2, borderRadius: 2, overflow: 'hidden' }}>
      {shares.map(({ key, share }, index) => <View key={key} style={[{ flexGrow: share, flexBasis: 0, minWidth: 2 }, rankStyle(theme, index)]} />)}
    </View>
  );
}

export function Bars({ bars, now, label }) {
  const theme = useTheme();
  const highest = Math.max(...bars.map(bar => bar.amount));
  const byMonth = bars[0].end - bars[0].start > 2 * 86400000;
  const each = bars.length <= 14;
  const name = ({ start }) => byMonth ? start.toLocaleDateString('en-IN', { month: bars.length > 6 ? 'narrow' : 'short' }) : bars.length <= 7 ? start.toLocaleDateString('en-IN', { weekday: 'short' }) : String(start.getDate());
  const labelled = each ? bars : [bars[0], bars[Math.floor((bars.length - 1) / 2)], bars.at(-1)];
  const hasNow = bars.some(({ start, end }) => now >= start && now < end);
  const ranked = [...new Set(bars.map(bar => bar.amount).filter(Boolean))].sort((first, second) => second - first);
  const paint = ({ start, end, amount }) => {
    if (!amount) return { backgroundColor: theme.line };
    const rank = ranked.indexOf(amount);
    return rank < 3 ? { backgroundColor: theme.top[rank] } : { backgroundColor: theme.accent, opacity: !hasNow || (now >= start && now < end) ? 1 : 0.55 };
  };
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      <View style={{ height: 96, flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
        {bars.map(bar => (
          <View key={bar.start.getTime()} style={[{ flex: 1, height: bar.amount ? Math.max(4, bar.amount / highest * 96) : 2, borderRadius: 1 }, paint(bar)]} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: each ? 4 : 0, marginTop: 6 }}>
        {labelled.map(bar => <Txt key={bar.start.getTime()} size="small" color={theme.muted} numberOfLines={1} style={each && { flex: 1, textAlign: 'center', fontSize: 11 }}>{name(bar)}</Txt>)}
      </View>
    </View>
  );
}
