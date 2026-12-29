import React from 'react';
import { Image, Platform, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import appConfig from '../../app.json';
import icon from '../../assets/icon.png';
import { useTheme } from '../theme.js';
import { Card, Row, Section, Txt } from '../ui.jsx';

const place = Platform.OS === 'web' ? 'in this browser' : 'on your phone';
const safety = [
  ['phone-portrait-outline', `Stored only ${place}`, 'No account, no servers, no ads'],
  ['notifications-outline', 'Saves only payment alerts', 'Message text is deleted once it\'s read'],
  ['sparkles-outline', 'AI sees only what you paste', 'Your name is never included'],
  ['lock-closed-outline', 'Protected by your phone\'s lock', 'Trackit has no separate PIN'],
];
const tips = [
  ['Changing phones?', 'Export a backup in Settings first. Keep the file private, as it isn\'t encrypted.'],
  ['Uninstalling?', 'This deletes all your Trackit data.'],
  ['Payment access greyed out?', 'Open Trackit\'s App info, tap ⋮, then Allow restricted settings.'],
];

export default function About() {
  const theme = useTheme();
  return (
    <>
      <View style={{ alignItems: 'center', gap: 4, paddingBottom: 8 }}>
        <Image source={icon} accessibilityIgnoresInvertColors style={{ width: 84, height: 84, borderRadius: 24, marginBottom: 8 }} />
        <Txt size="heading">Trackit</Txt>
        <Txt size="small" color={theme.muted}>Version {appConfig.expo.version}</Txt>
      </View>
      <Section title="Your data is safe">
        <Card style={{ paddingVertical: 6 }}>
          {safety.map(([name, title, detail], index) => <Row key={title} last={index === safety.length - 1} leading={<Ionicons name={name} size={24} color={theme.green} />} title={title} detail={detail} />)}
        </Card>
      </Section>
      <Section title="Good to know">
        <Card style={{ paddingVertical: 6 }}>
          {tips.map(([title, detail], index) => <Row key={title} last={index === tips.length - 1} title={title} detail={detail} />)}
        </Card>
      </Section>
    </>
  );
}
