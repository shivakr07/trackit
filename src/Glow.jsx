import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from './theme.js';

const spots = [['glow-one', '12%', '16%'], ['glow-two', '92%', '36%']];

export default function Glow() {
  const theme = useTheme();
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { bottom: undefined, height: 440 }]}>
      <Svg width="100%" height="100%">
        <Defs>
          {spots.map(([id, cx, cy], index) => (
            <RadialGradient key={id} id={id} cx={cx} cy={cy} r="62%">
              <Stop offset="0" stopColor={theme.glow[index]} stopOpacity={theme.glowOpacity} />
              <Stop offset="1" stopColor={theme.glow[index]} stopOpacity="0" />
            </RadialGradient>
          ))}
        </Defs>
        {spots.map(([id]) => <Rect key={id} width="100%" height="100%" fill={`url(#${id})`} />)}
      </Svg>
    </View>
  );
}
