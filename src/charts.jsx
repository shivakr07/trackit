import React from 'react';
import { View } from 'react-native';
import { useTheme } from './theme.js';
import { Txt, styles } from './ui.jsx';

// One accent, fading from the largest share to the smallest.
export const shade = index => Math.max(0.15, 1 - index * 0.2);

export function ShareBar({ shares, label }) {
  const theme = useTheme();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ height: 10, flexDirection: 'row', gap: 2, borderRadius: 2, overflow: 'hidden' }}>
      {shares.map(({ key, share }, index) => <View key={key} style={{ flexGrow: share, flexBasis: 0, minWidth: 2, backgroundColor: theme.accent, opacity: shade(index) }} />)}
    </View>
  );
}

export function DayBars({ days, today, label }) {
  const theme = useTheme();
  const highest = Math.max(...days);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      <View style={{ height: 96, flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
        {days.map((amount, index) => (
          <View key={index} style={{ flex: 1, height: amount ? Math.max(4, amount / highest * 96) : 2, borderRadius: 1, backgroundColor: amount ? theme.accent : theme.line, opacity: !amount || !today || index + 1 === today ? 1 : 0.55 }} />
        ))}
      </View>
      <View style={[styles.inline, { justifyContent: 'space-between', marginTop: 6 }]}>
        {[1, Math.ceil(days.length / 2), days.length].map(day => <Txt key={day} size="small" color={theme.muted}>{day}</Txt>)}
      </View>
    </View>
  );
}
