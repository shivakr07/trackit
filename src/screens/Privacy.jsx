import React from 'react';
import { View } from 'react-native';
import { privacyPolicy, privacyUpdated } from '../privacy.js';
import { useTheme } from '../theme.js';
import { Txt } from '../ui.jsx';

export default function Privacy() {
  const theme = useTheme();
  return (
    <View style={{ gap: 20 }}>
      <Txt size="small" color={theme.muted}>Updated {privacyUpdated}</Txt>
      {privacyPolicy.map(([title, text]) => (
        <View key={title} style={{ gap: 4 }}>
          <Txt size="strong" accessibilityRole="header">{title}</Txt>
          <Txt color={theme.muted} selectable>{text}</Txt>
        </View>
      ))}
    </View>
  );
}
